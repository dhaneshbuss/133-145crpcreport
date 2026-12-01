import { NextResponse } from 'next/server';
import {
  canPerformAction,
  getAuthenticatedContext,
  isWithinJurisdiction,
  writeAuditLog,
} from '@/lib/auth/rbac';
import { fetchCaseByIdWithRelations } from '@/lib/services/case-service';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; fileId: string }> }
) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!canPerformAction(ctx.profile.role, 'upload_evidence')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id, fileId } = await context.params;
  const caseData = await fetchCaseByIdWithRelations(id);
  if (!caseData) {
    return NextResponse.json({ error: 'Case not found' }, { status: 404 });
  }

  if (
    !isWithinJurisdiction(
      ctx.profile,
      caseData.district_id,
      caseData.police_station_id,
      caseData.police_station?.circle_name
    )
  ) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('evidence_files')
    .update({ is_deleted: true, deleted_at: new Date().toISOString() })
    .eq('id', fileId)
    .eq('case_id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await writeAuditLog({
    actorId: ctx.userId,
    actorRole: ctx.profile.role,
    districtId: caseData.district_id,
    policeStationId: caseData.police_station_id,
    entityType: 'evidence_files',
    entityId: fileId,
    action: 'EVIDENCE_SOFT_DELETED',
  });

  return NextResponse.json({ deleted: true });
}
