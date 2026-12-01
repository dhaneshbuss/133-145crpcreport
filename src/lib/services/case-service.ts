import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { CaseRecord, Profile, WorkflowStatus } from '@/types/database';

export async function generateUniqueCaseNumber(params: {
  districtCode: string;
  psCode: string;
  provision: string;
}): Promise<string> {
  const supabase = await createServerSupabaseClient();
  const year = new Date().getFullYear();
  const sectionNum = params.provision.split('_')[1] ?? '133';
  const prefix = `UP/${params.districtCode}/${params.psCode}/${year}/${sectionNum}`;

  const { count } = await supabase
    .from('cases')
    .select('id', { count: 'exact', head: true })
    .like('case_number', `${prefix}/%`);

  const seq = String((count ?? 0) + 1).padStart(4, '0');
  return `${prefix}/${seq}`;
}

export async function fetchCaseByIdWithRelations(caseId: string): Promise<CaseRecord | null> {
  const supabase = await createServerSupabaseClient();

  const { data: caseRow, error } = await supabase
    .from('cases')
    .select(
      `
      *,
      district:districts(*),
      police_station:police_stations(*)
    `
    )
    .eq('id', caseId)
    .eq('is_deleted', false)
    .single();

  if (error || !caseRow) return null;

  const [
    complainantsRes,
    oppositeRes,
    propertyRes,
    inspectionsRes,
    witnessesRes,
    statementsRes,
    evidenceRes,
    findingsRes,
    reportsRes,
    workflowRes,
  ] = await Promise.all([
    supabase.from('complainants').select('*').eq('case_id', caseId).order('created_at', { ascending: true }),
    supabase.from('opposite_parties').select('*').eq('case_id', caseId).order('created_at', { ascending: true }),
    supabase.from('disputed_properties').select('*').eq('case_id', caseId).maybeSingle(),
    supabase.from('spot_inspections').select('*').eq('case_id', caseId).order('created_at', { ascending: false }),
    supabase.from('witness_details').select('*').eq('case_id', caseId).order('created_at', { ascending: true }),
    supabase.from('witness_statements').select('*').eq('case_id', caseId).order('created_at', { ascending: true }),
    supabase
      .from('evidence_files')
      .select('*')
      .eq('case_id', caseId)
      .eq('is_deleted', false)
      .order('created_at', { ascending: false }),
    supabase.from('police_findings').select('*').eq('case_id', caseId).maybeSingle(),
    supabase.from('generated_reports').select('*').eq('case_id', caseId).order('updated_at', { ascending: false }),
    supabase
      .from('workflow_history')
      .select('*, actor:profiles(full_name, full_name_hi, designation)')
      .eq('case_id', caseId)
      .order('acted_at', { ascending: false }),
  ]);

  return {
    ...(caseRow as CaseRecord),
    complainants: complainantsRes.data ?? [],
    opposite_parties: oppositeRes.data ?? [],
    disputed_property: propertyRes.data ?? null,
    spot_inspections: inspectionsRes.data ?? [],
    witness_details: witnessesRes.data ?? [],
    witness_statements: statementsRes.data ?? [],
    evidence_files: evidenceRes.data ?? [],
    police_findings: findingsRes.data ?? null,
    generated_reports: reportsRes.data ?? [],
    workflow_history: workflowRes.data ?? [],
  };
}

export interface DashboardMetrics {
  totalCases: number;
  sec133Cases: number;
  sec145Cases: number;
  draftReports: number;
  pendingSho: number;
  pendingCo: number;
  approvedReports: number;
  sentToMagistrate: number;
  returnedForCorrection: number;
  monthlyStats: Array<{ month: string; sec133: number; sec145: number }>;
  districtStats: Array<{ districtName: string; total: number; sec133: number; sec145: number }>;
}

export function computeDashboardMetrics(
  cases: Array<{
    applicable_provision: string;
    status: WorkflowStatus;
    complaint_date: string;
    district?: { name_en: string; name_hi: string } | null;
  }>
): DashboardMetrics {
  let sec133Cases = 0;
  let sec145Cases = 0;
  let draftReports = 0;
  let pendingSho = 0;
  let pendingCo = 0;
  let approvedReports = 0;
  let sentToMagistrate = 0;
  let returnedForCorrection = 0;

  const monthlyMap = new Map<string, { sec133: number; sec145: number }>();
  const districtMap = new Map<string, { total: number; sec133: number; sec145: number }>();

  for (const c of cases) {
    const is133 = c.applicable_provision === 'crpc_133' || c.applicable_provision === 'bnss_152';
    if (is133) sec133Cases++;
    else sec145Cases++;

    if (c.status === 'new_case' || c.status === 'draft' || c.status === 'inquiry_in_progress') {
      draftReports++;
    } else if (c.status === 'submitted_to_sho') {
      pendingSho++;
    } else if (c.status === 'sho_verified') {
      pendingCo++;
      approvedReports++;
    } else if (c.status === 'co_reviewed') {
      approvedReports++;
    } else if (c.status === 'forwarded_to_magistrate' || c.status === 'final_record') {
      sentToMagistrate++;
      approvedReports++;
    } else if (c.status === 'returned_for_correction') {
      returnedForCorrection++;
    }

    const monthKey = (c.complaint_date || '').slice(0, 7) || 'Unknown';
    const mEntry = monthlyMap.get(monthKey) ?? { sec133: 0, sec145: 0 };
    if (is133) mEntry.sec133++;
    else mEntry.sec145++;
    monthlyMap.set(monthKey, mEntry);

    const dName = c.district?.name_en || 'Unknown District';
    const dEntry = districtMap.get(dName) ?? { total: 0, sec133: 0, sec145: 0 };
    dEntry.total++;
    if (is133) dEntry.sec133++;
    else dEntry.sec145++;
    districtMap.set(dName, dEntry);
  }

  const monthlyStats = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12)
    .map(([month, counts]) => ({ month, ...counts }));

  const districtStats = Array.from(districtMap.entries())
    .sort((a, b) => b[1].total - a[1].total)
    .map(([districtName, counts]) => ({ districtName, ...counts }));

  return {
    totalCases: cases.length,
    sec133Cases,
    sec145Cases,
    draftReports,
    pendingSho,
    pendingCo,
    approvedReports,
    sentToMagistrate,
    returnedForCorrection,
    monthlyStats,
    districtStats,
  };
}

export function getScopeDescription(profile: Profile): string {
  if (profile.role === 'admin') return 'Statewide / Admin Access';
  if (profile.role === 'sp') return `District: ${profile.district?.name_en ?? 'Assigned District'}`;
  if (profile.role === 'co') {
    return `Circle: ${profile.circle_name ?? 'District Circle'} (${profile.district?.name_en ?? ''})`;
  }
  return `PS: ${profile.police_station?.name_en ?? 'Assigned Station'} (${profile.district?.name_en ?? ''})`;
}
