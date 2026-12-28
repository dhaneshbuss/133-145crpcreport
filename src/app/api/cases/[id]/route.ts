import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  canPerformAction,
  getAuthenticatedContext,
  isWithinJurisdiction,
  writeAuditLog,
} from '@/lib/auth/rbac';
import { fetchCaseByIdWithRelations } from '@/lib/services/case-service';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { casePayloadSchema } from '@/lib/validation/schemas';

const LOCKED_STATUSES = new Set(['forwarded_to_magistrate', 'final_record', 'rejected_closed']);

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

  return NextResponse.json({ case: caseData });
}

export async function PATCH(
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
    return NextResponse.json({ error: 'Forbidden: outside your jurisdiction' }, { status: 403 });
  }

  if (LOCKED_STATUSES.has(existing.status) && ctx.profile.role !== 'admin') {
    return NextResponse.json(
      { error: 'Case is locked in final/forwarded status. Reopen with authorization to edit.' },
      { status: 409 }
    );
  }

  if (
    !canPerformAction(ctx.profile.role, 'edit_basic_details') &&
    !canPerformAction(ctx.profile.role, 'edit_inquiry_findings')
  ) {
    return NextResponse.json({ error: 'Forbidden: read-only role for case data' }, { status: 403 });
  }

  const body = await request.json();
  const parsed = casePayloadSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 400 });
  }

  const payload = parsed.data;
  const supabase = await createServerSupabaseClient();

  // Only authorized inquiry roles can update inquiry findings if strictly enforcing separation
  const canEditFindings = canPerformAction(ctx.profile.role, 'edit_inquiry_findings');

  const updateFields: Record<string, unknown> = {};
  if (payload.gd_entry_number !== undefined) updateFields.gd_entry_number = payload.gd_entry_number;
  if (payload.gd_entry_date !== undefined) updateFields.gd_entry_date = payload.gd_entry_date || null;
  if (payload.complaint_number !== undefined) updateFields.complaint_number = payload.complaint_number;
  if (payload.complaint_date !== undefined) updateFields.complaint_date = payload.complaint_date;
  if (payload.inquiry_date !== undefined) updateFields.inquiry_date = payload.inquiry_date || null;
  if (payload.reporting_officer_name !== undefined) {
    updateFields.reporting_officer_name = payload.reporting_officer_name;
  }
  if (payload.reporting_officer_designation !== undefined) {
    updateFields.reporting_officer_designation = payload.reporting_officer_designation;
  }
  if (payload.magistrate_court_name !== undefined) {
    updateFields.magistrate_court_name = payload.magistrate_court_name;
  }
  if (payload.nuisance_categories !== undefined) updateFields.nuisance_categories = payload.nuisance_categories;
  if (payload.dispute_categories !== undefined) updateFields.dispute_categories = payload.dispute_categories;
  if (payload.dispute_history !== undefined) updateFields.dispute_history = payload.dispute_history;
  if (payload.actual_possession_details !== undefined) {
    updateFields.actual_possession_details = payload.actual_possession_details;
  }
  if (payload.breach_of_peace_assessment !== undefined) {
    updateFields.breach_of_peace_assessment = payload.breach_of_peace_assessment;
  }
  if (
    payload.applicable_provision !== undefined &&
    payload.applicable_provision !== existing.applicable_provision
  ) {
    updateFields.applicable_provision = payload.applicable_provision;
    updateFields.provision_rationale = payload.provision_rationale ?? existing.provision_rationale;
    updateFields.provision_verified = false;
    updateFields.provision_verified_by = null;
    updateFields.provision_verified_at = null;
  } else if (payload.provision_rationale !== undefined) {
    updateFields.provision_rationale = payload.provision_rationale;
  }

  if (Object.keys(updateFields).length > 0) {
    const { error: updateErr } = await supabase.from('cases').update(updateFields).eq('id', id);
    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }
  }

  if (payload.complainants) {
    const { error: delErr } = await supabase.from('complainants').delete().eq('case_id', id);
    if (delErr) return NextResponse.json({ error: delErr.message }, { status: 500 });
    if (payload.complainants.length > 0) {
      const { error: insErr } = await supabase.from('complainants').insert(
        payload.complainants.map((c, idx) => ({
          case_id: id,
          party_role: c.party_role,
          name: c.name,
          father_or_husband_name: c.father_or_husband_name ?? null,
          age: c.age ?? null,
          address: c.address,
          mobile: c.mobile ?? null,
          occupation: c.occupation ?? null,
          statement_summary: c.statement_summary ?? null,
          is_primary: idx === 0,
        }))
      );
      if (insErr) return NextResponse.json({ error: insErr.message }, { status: 500 });
    }
  }

  if (payload.opposite_parties) {
    const { error: delErr } = await supabase.from('opposite_parties').delete().eq('case_id', id);
    if (delErr) return NextResponse.json({ error: delErr.message }, { status: 500 });
    if (payload.opposite_parties.length > 0) {
      const { error: insErr } = await supabase.from('opposite_parties').insert(
        payload.opposite_parties.map((o, idx) => ({
          case_id: id,
          party_role: o.party_role,
          name: o.name,
          father_name: o.father_name ?? o.father_or_husband_name ?? null,
          age: o.age ?? null,
          address: o.address,
          mobile: o.mobile ?? null,
          occupation: o.occupation ?? null,
          nature_of_involvement: o.nature_of_involvement ?? null,
          statement_summary: o.statement_summary ?? null,
          is_primary: idx === 0,
        }))
      );
      if (insErr) return NextResponse.json({ error: insErr.message }, { status: 500 });
    }
  }

  if (payload.disputed_property) {
    const { error: propErr } = await supabase
      .from('disputed_properties')
      .upsert({ case_id: id, ...payload.disputed_property }, { onConflict: 'case_id' });
    if (propErr) return NextResponse.json({ error: propErr.message }, { status: 500 });
  }

  if (payload.spot_inspection) {
    const existingInsp = existing.spot_inspections?.[0];
    if (existingInsp) {
      const { error: inspErr } = await supabase
        .from('spot_inspections')
        .update({
          ...payload.spot_inspection,
          inspection_datetime: payload.spot_inspection.inspection_datetime || null,
        })
        .eq('id', existingInsp.id);
      if (inspErr) return NextResponse.json({ error: inspErr.message }, { status: 500 });
    } else {
      const { error: inspErr } = await supabase.from('spot_inspections').insert({
        case_id: id,
        ...payload.spot_inspection,
        inspection_datetime: payload.spot_inspection.inspection_datetime || null,
        created_by: ctx.userId,
      });
      if (inspErr) return NextResponse.json({ error: inspErr.message }, { status: 500 });
    }
  }

  if (payload.witnesses) {
    const { error: delErr } = await supabase.from('witness_details').delete().eq('case_id', id);
    if (delErr) return NextResponse.json({ error: delErr.message }, { status: 500 });
    if (payload.witnesses.length > 0) {
      const { error: insErr } = await supabase.from('witness_details').insert(
        payload.witnesses.map((w) => ({
          case_id: id,
          name: w.name,
          father_or_husband_name: w.father_or_husband_name ?? null,
          age: w.age ?? null,
          address: w.address ?? null,
          mobile: w.mobile ?? null,
          occupation: w.occupation ?? null,
          witness_type: w.witness_type,
          present_at_spot_inspection: w.present_at_spot_inspection,
        }))
      );
      if (insErr) return NextResponse.json({ error: insErr.message }, { status: 500 });
    }
  }

  if (payload.statements) {
    const { error: delErr } = await supabase.from('witness_statements').delete().eq('case_id', id);
    if (delErr) return NextResponse.json({ error: delErr.message }, { status: 500 });
    if (payload.statements.length > 0) {
      const { error: insErr } = await supabase.from('witness_statements').insert(
        payload.statements.map((s) => ({
          case_id: id,
          speaker_name: s.speaker_name,
          speaker_role: s.speaker_role,
          statement_date: s.statement_date || null,
          statement_text_hi: s.statement_text_hi,
          statement_text_raw: s.statement_text_raw ?? null,
          recorded_by: ctx.userId,
        }))
      );
      if (insErr) return NextResponse.json({ error: insErr.message }, { status: 500 });
    }
  }

  if (payload.police_findings) {
    if (!canEditFindings) {
      return NextResponse.json(
        { error: 'Forbidden: only IO/SI, SHO, or Admin can modify police inquiry findings.' },
        { status: 403 }
      );
    }
    const { error: findErr } = await supabase
      .from('police_findings')
      .upsert(
        { case_id: id, ...payload.police_findings, prepared_by: ctx.userId },
        { onConflict: 'case_id' }
      );
    if (findErr) return NextResponse.json({ error: findErr.message }, { status: 500 });
  }

  await writeAuditLog({
    actorId: ctx.userId,
    actorRole: ctx.profile.role,
    districtId: existing.district_id,
    policeStationId: existing.police_station_id,
    entityType: 'cases',
    entityId: id,
    action: 'CASE_UPDATED',
    oldData: { status: existing.status, applicable_provision: existing.applicable_provision },
    newData: updateFields,
  });

  const updated = await fetchCaseByIdWithRelations(id);
  return NextResponse.json({ case: updated });
}

const deleteSchema = z.object({
  reason: z.string().trim().min(5, 'Deletion reason is required').max(500),
});

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!canPerformAction(ctx.profile.role, 'soft_delete_case')) {
    return NextResponse.json({ error: 'Forbidden: only SHO or Admin can archive/delete cases' }, { status: 403 });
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

  const body = await request.json().catch(() => ({}));
  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Deletion reason (min 5 chars) is required' }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('cases')
    .update({
      is_deleted: true,
      deleted_at: new Date().toISOString(),
      deleted_by: ctx.userId,
      deletion_reason: parsed.data.reason,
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
    action: 'CASE_SOFT_DELETED',
    oldData: { case_number: existing.case_number, status: existing.status },
    newData: { deletion_reason: parsed.data.reason },
  });

  return NextResponse.json({ deleted: true });
}
