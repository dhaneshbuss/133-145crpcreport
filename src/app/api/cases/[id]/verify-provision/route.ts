import { NextResponse } from 'next/server';
import {
  canPerformAction,
  getAuthenticatedContext,
  isWithinJurisdiction,
  writeAuditLog,
} from '@/lib/auth/rbac';
import { LEGAL_PROVISIONS } from '@/lib/constants/legal';
import { fetchCaseByIdWithRelations } from '@/lib/services/case-service';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { verifyProvisionSchema } from '@/lib/validation/schemas';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!canPerformAction(ctx.profile.role, 'verify_provision')) {
    return NextResponse.json(
      { error: 'Forbidden: only IO/SI, SHO, CO, or Admin can verify the legal provision.' },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const existing = await fetchCaseByIdWithRelations(id);
  if (!existing) {
    return NextResponse.json({ error: 'Case not found' }, { status: 404 });
  }

  if (
    !isWithinJurisdiction(
      ctx.profile,
      existing.district_id,
      existing.police_station_id,
      existing.police_station?.circle_name
    )
  ) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await request.json();
  const parsed = verifyProvisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const meta = LEGAL_PROVISIONS[parsed.data.applicable_provision];
  if (meta.category !== existing.case_category) {
    return NextResponse.json(
      { error: 'Selected provision does not belong to this case category.' },
      { status: 400 }
    );
  }

  const supabase = await createServerSupabaseClient();
  const verifiedAt = new Date().toISOString();

  const { error } = await supabase
    .from('cases')
    .update({
      applicable_provision: parsed.data.applicable_provision,
      provision_rationale: parsed.data.provision_rationale,
      provision_verified: true,
      provision_verified_by: ctx.userId,
      provision_verified_at: verifiedAt,
    })
    .eq('id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await writeAuditLog({
    actorId: ctx.userId,
    actorRole: ctx.profile.role,
    districtId: existing.district_id,
    policeStationId: existing.police_station_id,
    entityType: 'cases',
    entityId: id,
    action: 'LEGAL_PROVISION_VERIFIED',
    oldData: {
      applicable_provision: existing.applicable_provision,
      provision_verified: existing.provision_verified,
    },
    newData: {
      applicable_provision: parsed.data.applicable_provision,
      provision_rationale: parsed.data.provision_rationale,
      provision_verified: true,
    },
  });

  return NextResponse.json({
    verified: true,
    applicable_provision: parsed.data.applicable_provision,
    provision_verified_at: verifiedAt,
  });
}
