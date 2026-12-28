import { NextResponse } from 'next/server';
import {
  canPerformAction,
  getAuthenticatedContext,
  isWithinJurisdiction,
  writeAuditLog,
} from '@/lib/auth/rbac';
import { LEGAL_PROVISIONS } from '@/lib/constants/legal';
import { computeDashboardMetrics, generateUniqueCaseNumber } from '@/lib/services/case-service';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { casePayloadSchema } from '@/lib/validation/schemas';
import type { WorkflowStatus } from '@/types/database';

export async function GET(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const caseNumber = searchParams.get('case_number')?.trim() ?? '';
  const section = searchParams.get('section')?.trim() ?? '';
  const districtId = searchParams.get('district_id')?.trim() ?? '';
  const policeStationId = searchParams.get('police_station_id')?.trim() ?? '';
  const village = searchParams.get('village')?.trim() ?? '';
  const complainantName = searchParams.get('complainant')?.trim() ?? '';
  const oppositePartyName = searchParams.get('opposite_party')?.trim() ?? '';
  const dateFrom = searchParams.get('date_from')?.trim() ?? '';
  const dateTo = searchParams.get('date_to')?.trim() ?? '';
  const status = searchParams.get('status')?.trim() ?? '';

  const supabase = await createServerSupabaseClient();
  let query = supabase
    .from('cases')
    .select(
      `
      *,
      district:districts(id, code, name_en, name_hi),
      police_station:police_stations(id, code, name_en, name_hi, circle_name),
      complainants(id, name, party_role),
      opposite_parties(id, name, party_role),
      disputed_property:disputed_properties(village_mohalla, tehsil, khasra_number)
    `
    )
    .eq('is_deleted', false)
    .order('created_at', { ascending: false });

  if (caseNumber) query = query.ilike('case_number', `%${caseNumber}%`);
  if (section) query = query.eq('applicable_provision', section);
  if (districtId) query = query.eq('district_id', districtId);
  if (policeStationId) query = query.eq('police_station_id', policeStationId);
  if (status) query = query.eq('status', status);
  if (dateFrom) query = query.gte('complaint_date', dateFrom);
  if (dateTo) query = query.lte('complaint_date', dateTo);

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  let filtered = data ?? [];

  if (village) {
    const vLower = village.toLowerCase();
    filtered = filtered.filter((row) =>
      String(row.disputed_property?.village_mohalla ?? '').toLowerCase().includes(vLower)
    );
  }
  if (complainantName) {
    const cLower = complainantName.toLowerCase();
    filtered = filtered.filter((row) =>
      (row.complainants ?? []).some((p: { name: string }) => p.name.toLowerCase().includes(cLower))
    );
  }
  if (oppositePartyName) {
    const oLower = oppositePartyName.toLowerCase();
    filtered = filtered.filter((row) =>
      (row.opposite_parties ?? []).some((p: { name: string }) => p.name.toLowerCase().includes(oLower))
    );
  }

  const metrics = computeDashboardMetrics(
    filtered as Array<{
      applicable_provision: string;
      status: WorkflowStatus;
      complaint_date: string;
      district?: { name_en: string; name_hi: string } | null;
    }>
  );

  return NextResponse.json({ cases: filtered, metrics });
}

export async function POST(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!canPerformAction(ctx.profile.role, 'create_case')) {
    return NextResponse.json({ error: 'Forbidden: role cannot register new cases' }, { status: 403 });
  }

  const body = await request.json();
  const parsed = casePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 400 });
  }

  const payload = parsed.data;
  const provMeta = LEGAL_PROVISIONS[payload.applicable_provision];
  if (provMeta.category !== payload.case_category) {
    return NextResponse.json(
      { error: 'Applicable provision does not match selected case category.' },
      { status: 400 }
    );
  }

  const supabase = await createServerSupabaseClient();
  const [{ data: district }, { data: ps }] = await Promise.all([
    supabase.from('districts').select('id, code').eq('id', payload.district_id).single(),
    supabase
      .from('police_stations')
      .select('id, code, district_id, circle_name')
      .eq('id', payload.police_station_id)
      .single(),
  ]);

  if (!district || !ps || ps.district_id !== district.id) {
    return NextResponse.json({ error: 'Invalid district or police station selection.' }, { status: 400 });
  }

  if (!isWithinJurisdiction(ctx.profile, district.id, ps.id, ps.circle_name)) {
    return NextResponse.json(
      { error: 'Forbidden: cannot create case outside your assigned district/police station.' },
      { status: 403 }
    );
  }

  const caseNumber = await generateUniqueCaseNumber({
    districtCode: district.code,
    psCode: ps.code,
    provision: payload.applicable_provision,
  });

  const initialStatus: WorkflowStatus =
    payload.police_findings || payload.spot_inspection ? 'inquiry_in_progress' : 'draft';

  const { data: createdCase, error: insertError } = await supabase
    .from('cases')
    .insert({
      case_number: caseNumber,
      district_id: payload.district_id,
      police_station_id: payload.police_station_id,
      case_category: payload.case_category,
      applicable_provision: payload.applicable_provision,
      provision_rationale: payload.provision_rationale ?? null,
      provision_verified: false,
      gd_entry_number: payload.gd_entry_number,
      gd_entry_date: payload.gd_entry_date || null,
      complaint_number: payload.complaint_number,
      complaint_date: payload.complaint_date,
      inquiry_date: payload.inquiry_date || null,
      reporting_officer_name: payload.reporting_officer_name,
      reporting_officer_designation: payload.reporting_officer_designation,
      magistrate_court_name:
        payload.magistrate_court_name || 'उप जिला मजिस्ट्रेट / सक्षम कार्यपालक मजिस्ट्रेट',
      status: initialStatus,
      nuisance_categories: payload.nuisance_categories ?? [],
      dispute_categories: payload.dispute_categories ?? [],
      dispute_history: payload.dispute_history ?? {},
      actual_possession_details: payload.actual_possession_details ?? {},
      breach_of_peace_assessment: payload.breach_of_peace_assessment ?? {},
      created_by: ctx.userId,
      assigned_io_id: ctx.profile.role === 'io_si' ? ctx.userId : null,
      current_handler_role: ctx.profile.role,
    })
    .select('*')
    .single();

  if (insertError || !createdCase) {
    return NextResponse.json({ error: insertError?.message ?? 'Failed to create case' }, { status: 500 });
  }

  const caseId = createdCase.id as string;

  const childResults = await Promise.all([
    supabase.from('complainants').insert(
      payload.complainants.map((c, idx) => ({
        case_id: caseId,
        party_role: c.party_role || (payload.case_category === 'public_nuisance' ? 'complainant' : 'first_party'),
        name: c.name,
        father_or_husband_name: c.father_or_husband_name ?? null,
        age: c.age ?? null,
        address: c.address,
        mobile: c.mobile ?? null,
        occupation: c.occupation ?? null,
        statement_summary: c.statement_summary ?? null,
        is_primary: idx === 0,
      }))
    ),
    payload.opposite_parties.length > 0
      ? supabase.from('opposite_parties').insert(
          payload.opposite_parties.map((o, idx) => ({
            case_id: caseId,
            party_role:
              o.party_role || (payload.case_category === 'public_nuisance' ? 'opposite_party' : 'second_party'),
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
        )
      : Promise.resolve({ error: null }),
    payload.disputed_property
      ? supabase.from('disputed_properties').insert({
          case_id: caseId,
          ...payload.disputed_property,
        })
      : Promise.resolve({ error: null }),
    payload.spot_inspection
      ? supabase.from('spot_inspections').insert({
          case_id: caseId,
          ...payload.spot_inspection,
          inspection_datetime: payload.spot_inspection.inspection_datetime || null,
          created_by: ctx.userId,
        })
      : Promise.resolve({ error: null }),
    payload.witnesses.length > 0
      ? supabase.from('witness_details').insert(
          payload.witnesses.map((w) => ({
            case_id: caseId,
            name: w.name,
            father_or_husband_name: w.father_or_husband_name ?? null,
            age: w.age ?? null,
            address: w.address ?? null,
            mobile: w.mobile ?? null,
            occupation: w.occupation ?? null,
            witness_type: w.witness_type,
            present_at_spot_inspection: w.present_at_spot_inspection,
          }))
        )
      : Promise.resolve({ error: null }),
    payload.statements.length > 0
      ? supabase.from('witness_statements').insert(
          payload.statements.map((s) => ({
            case_id: caseId,
            speaker_name: s.speaker_name,
            speaker_role: s.speaker_role,
            statement_date: s.statement_date || null,
            statement_text_hi: s.statement_text_hi,
            statement_text_raw: s.statement_text_raw ?? null,
            recorded_by: ctx.userId,
          }))
        )
      : Promise.resolve({ error: null }),
    payload.police_findings
      ? supabase.from('police_findings').insert({
          case_id: caseId,
          ...payload.police_findings,
          prepared_by: ctx.userId,
        })
      : Promise.resolve({ error: null }),
    supabase.from('workflow_history').insert({
      case_id: caseId,
      from_status: 'new_case',
      to_status: initialStatus,
      action_type: 'case_registered',
      remarks: `Case registered under ${payload.applicable_provision}`,
      acted_by: ctx.userId,
      acted_by_role: ctx.profile.role,
    }),
  ]);

  const childError = childResults.find((res) => res && 'error' in res && res.error)?.error;
  if (childError) {
    await supabase.from('cases').delete().eq('id', caseId);
    return NextResponse.json(
      { error: `Failed to save case details: ${childError.message}` },
      { status: 500 }
    );
  }

  await writeAuditLog({
    actorId: ctx.userId,
    actorRole: ctx.profile.role,
    districtId: payload.district_id,
    policeStationId: payload.police_station_id,
    entityType: 'cases',
    entityId: caseId,
    action: 'CASE_CREATED',
    newData: { case_number: caseNumber, applicable_provision: payload.applicable_provision },
  });

  return NextResponse.json({ case: createdCase, case_number: caseNumber }, { status: 201 });
}
