import { NextResponse } from 'next/server';
import {
  canPerformAction,
  getAuthenticatedContext,
  isWithinJurisdiction,
  writeAuditLog,
} from '@/lib/auth/rbac';
import { generateFormalHindiReport } from '@/lib/reports/hindi-report-generator';
import { fetchCaseByIdWithRelations } from '@/lib/services/case-service';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { saveReportSchema } from '@/lib/validation/schemas';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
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
  const { data: versions } = await supabase
    .from('report_versions')
    .select('*')
    .eq('case_id', id)
    .order('version_number', { ascending: false });

  const generatedPreview = generateFormalHindiReport(caseData);

  return NextResponse.json({
    reports: caseData.generated_reports ?? [],
    versions: versions ?? [],
    generatedPreview,
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!canPerformAction(ctx.profile.role, 'generate_report')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await context.params;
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

  const body = await request.json();
  const parsed = saveReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const input = parsed.data;
  const supabase = await createServerSupabaseClient();

  const existingReport = caseData.generated_reports?.[0];
  let reportId: string;
  let versionNumber = 1;

  const aiReviewedFields = input.mark_ai_reviewed
    ? {
        is_ai_draft: false,
        ai_reviewed_by: ctx.userId,
        ai_reviewed_at: new Date().toISOString(),
      }
    : {
        is_ai_draft: input.is_ai_draft,
      };

  if (existingReport) {
    versionNumber = existingReport.current_version_number + 1;
    reportId = existingReport.id;

    const { error: updateErr } = await supabase
      .from('generated_reports')
      .update({
        report_title: input.report_title,
        applicable_provision: input.applicable_provision,
        magistrate_addressed_to: input.magistrate_addressed_to,
        subject_hi: input.subject_hi,
        reference_hi: input.reference_hi,
        current_version_number: versionNumber,
        content_sections: input.content_sections,
        content_html: input.content_html,
        content_markdown: input.content_markdown ?? null,
        ...aiReviewedFields,
        ...(input.finalize
          ? {
              finalized_at: new Date().toISOString(),
              finalized_by: ctx.userId,
            }
          : {}),
      })
      .eq('id', reportId);

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }
  } else {
    const { data: created, error: createErr } = await supabase
      .from('generated_reports')
      .insert({
        case_id: id,
        report_title: input.report_title,
        applicable_provision: input.applicable_provision,
        magistrate_addressed_to: input.magistrate_addressed_to,
        subject_hi: input.subject_hi,
        reference_hi: input.reference_hi,
        current_version_number: 1,
        content_sections: input.content_sections,
        content_html: input.content_html,
        content_markdown: input.content_markdown ?? null,
        ...aiReviewedFields,
        status: 'draft',
        created_by: ctx.userId,
      })
      .select('id')
      .single();

    if (createErr || !created) {
      return NextResponse.json({ error: createErr?.message ?? 'Failed to save report' }, { status: 500 });
    }
    reportId = created.id;
  }

  await supabase.from('report_versions').insert({
    report_id: reportId,
    case_id: id,
    version_number: versionNumber,
    content_sections: input.content_sections,
    content_html: input.content_html,
    change_summary: input.change_summary ?? `Version ${versionNumber} saved`,
    is_ai_draft: input.mark_ai_reviewed ? false : input.is_ai_draft,
    created_by: ctx.userId,
  });

  if (
    caseData.status === 'new_case' ||
    caseData.status === 'draft' ||
    caseData.status === 'inquiry_in_progress'
  ) {
    await supabase.from('cases').update({ status: 'report_prepared' }).eq('id', id);
    await supabase.from('workflow_history').insert({
      case_id: id,
      from_status: caseData.status,
      to_status: 'report_prepared',
      action_type: 'report_saved',
      remarks: `Report version ${versionNumber} generated`,
      acted_by: ctx.userId,
      acted_by_role: ctx.profile.role,
    });
  }

  await writeAuditLog({
    actorId: ctx.userId,
    actorRole: ctx.profile.role,
    districtId: caseData.district_id,
    policeStationId: caseData.police_station_id,
    entityType: 'generated_reports',
    entityId: reportId,
    action: existingReport ? 'REPORT_VERSION_SAVED' : 'REPORT_CREATED',
    newData: { version_number: versionNumber, is_ai_draft: input.is_ai_draft },
  });

  return NextResponse.json({ reportId, versionNumber }, { status: 201 });
}
