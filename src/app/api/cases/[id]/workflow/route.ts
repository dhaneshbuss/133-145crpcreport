import { NextResponse } from 'next/server';
import {
  getAuthenticatedContext,
  isWithinJurisdiction,
  notifyJurisdictionRole,
  writeAuditLog,
} from '@/lib/auth/rbac';
import { canTransitionStatus } from '@/lib/constants/workflow';
import { fetchCaseByIdWithRelations } from '@/lib/services/case-service';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { workflowTransitionSchema } from '@/lib/validation/schemas';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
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
  const parsed = workflowTransitionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const rule = canTransitionStatus(existing.status, parsed.data.target_status, ctx.profile.role);
  if (!rule) {
    return NextResponse.json(
      {
        error: `Transition from "${existing.status}" to "${parsed.data.target_status}" is not allowed for role "${ctx.profile.role}".`,
      },
      { status: 403 }
    );
  }

  if (rule.requiresRemarks && (!parsed.data.remarks || parsed.data.remarks.trim().length < 5)) {
    return NextResponse.json(
      { error: 'Detailed remarks (minimum 5 characters) are required for this action.' },
      { status: 400 }
    );
  }

  if (
    (parsed.data.target_status === 'sho_verified' ||
      parsed.data.target_status === 'forwarded_to_magistrate') &&
    !existing.provision_verified
  ) {
    return NextResponse.json(
      {
        error:
          'Applicable legal provision (CrPC vs BNSS) must be explicitly verified before SHO approval or Magistrate forwarding.',
      },
      { status: 400 }
    );
  }

  const supabase = await createServerSupabaseClient();
  const handlerRoleMap: Record<string, string> = {
    submitted_to_sho: 'sho',
    sho_verified: 'co',
    co_reviewed: 'co',
    forwarded_to_magistrate: 'sp',
    returned_for_correction: 'io_si',
    inquiry_in_progress: 'io_si',
  };

  const { error: updateErr } = await supabase
    .from('cases')
    .update({
      status: parsed.data.target_status,
      current_handler_role: handlerRoleMap[parsed.data.target_status] ?? ctx.profile.role,
    })
    .eq('id', id);

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 });
  }

  await supabase.from('workflow_history').insert({
    case_id: id,
    from_status: existing.status,
    to_status: parsed.data.target_status,
    action_type: rule.actionType,
    remarks: parsed.data.remarks ?? null,
    acted_by: ctx.userId,
    acted_by_role: ctx.profile.role,
  });

  // Sync generated report status if report exists
  const latestReport = existing.generated_reports?.[0];
  if (latestReport) {
    const reportStatusMap: Record<string, string> = {
      submitted_to_sho: 'under_review',
      sho_verified: 'approved',
      co_reviewed: 'approved',
      forwarded_to_magistrate: 'forwarded',
      returned_for_correction: 'returned',
    };
    const nextReportStatus = reportStatusMap[parsed.data.target_status];
    if (nextReportStatus) {
      await supabase
        .from('generated_reports')
        .update({ status: nextReportStatus })
        .eq('id', latestReport.id);
    }
  }

  await writeAuditLog({
    actorId: ctx.userId,
    actorRole: ctx.profile.role,
    districtId: existing.district_id,
    policeStationId: existing.police_station_id,
    entityType: 'cases',
    entityId: id,
    action: `WORKFLOW_${rule.actionType.toUpperCase()}`,
    oldData: { status: existing.status },
    newData: { status: parsed.data.target_status, remarks: parsed.data.remarks ?? null },
  });

  if (parsed.data.target_status === 'submitted_to_sho') {
    await notifyJurisdictionRole({
      districtId: existing.district_id,
      policeStationId: existing.police_station_id,
      targetRoles: ['sho'],
      caseId: id,
      title: `SHO Verification Required: ${existing.case_number}`,
      message: `Report prepared and submitted by ${ctx.profile.full_name} for SHO verification.`,
      type: 'action_required',
    });
  } else if (parsed.data.target_status === 'sho_verified') {
    await notifyJurisdictionRole({
      districtId: existing.district_id,
      targetRoles: ['co'],
      caseId: id,
      title: `CO Review Required: ${existing.case_number}`,
      message: `Case verified by SHO and forwarded for CO review.`,
      type: 'action_required',
    });
  } else if (parsed.data.target_status === 'returned_for_correction') {
    await notifyJurisdictionRole({
      districtId: existing.district_id,
      policeStationId: existing.police_station_id,
      targetRoles: ['operator', 'io_si'],
      caseId: id,
      title: `Returned for Correction: ${existing.case_number}`,
      message: `Remarks: ${parsed.data.remarks}`,
      type: 'returned',
    });
  }

  return NextResponse.json({
    status: parsed.data.target_status,
    action_type: rule.actionType,
  });
}
