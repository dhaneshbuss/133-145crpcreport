import React from 'react';
import Link from 'next/link';
import { LEGAL_PROVISIONS } from '@/lib/constants/legal';
import { WORKFLOW_STATUSES } from '@/lib/constants/workflow';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { LegalProvision, WorkflowStatus } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function CasesListPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { view } = await searchParams;
  const supabase = await createServerSupabaseClient();

  let query = supabase
    .from('cases')
    .select(
      `
      id,
      case_number,
      applicable_provision,
      provision_verified,
      complaint_date,
      status,
      reporting_officer_name,
      district:districts(name_en, name_hi),
      police_station:police_stations(name_en, name_hi),
      complainants(name),
      opposite_parties(name)
    `
    )
    .eq('is_deleted', false)
    .order('created_at', { ascending: false });

  if (view === 'pending') {
    query = query.in('status', [
      'new_case',
      'draft',
      'inquiry_in_progress',
      'report_prepared',
      'submitted_to_sho',
      'sho_verified',
      'returned_for_correction',
    ]);
  } else if (view === 'approved') {
    query = query.in('status', [
      'sho_verified',
      'co_reviewed',
      'forwarded_to_magistrate',
      'final_record',
    ]);
  }

  const { data } = await query;
  const cases = (data ?? []) as unknown as Array<{
    id: string;
    case_number: string;
    applicable_provision: LegalProvision;
    provision_verified: boolean;
    complaint_date: string;
    status: WorkflowStatus;
    reporting_officer_name: string;
    district?: { name_en: string; name_hi: string } | null;
    police_station?: { name_en: string; name_hi: string } | null;
    complainants?: Array<{ name: string }>;
    opposite_parties?: Array<{ name: string }>;
  }>;

  const heading =
    view === 'pending'
      ? 'लम्बित प्रकरण एवं आख्याएँ / Pending Cases & Reports'
      : view === 'approved'
      ? 'अनुमोदित एवं प्रेषित आख्याएँ / Approved & Forwarded Reports'
      : 'समस्त पंजीकृत प्रकरण / All Registered Cases';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#0f2544]">{heading}</h2>
          <p className="text-xs text-slate-500 mt-0.5">कुल अभिलेख: {cases.length}</p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/cases/new/133"
            className="px-3.5 py-2 rounded-lg bg-[#0f2544] text-white text-xs font-semibold hover:bg-[#16345f]"
          >
            + धारा 133 / 152
          </Link>
          <Link
            href="/cases/new/145"
            className="px-3.5 py-2 rounded-lg bg-[#1e3a6d] text-white text-xs font-semibold hover:bg-[#16345f]"
          >
            + धारा 145 / 164
          </Link>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">प्रकरण संख्या / Case No.</th>
              <th className="px-4 py-3">विधिक धारा / Provision</th>
              <th className="px-4 py-3">थाना / जनपद</th>
              <th className="px-4 py-3">पक्षकार / Parties</th>
              <th className="px-4 py-3">दिनांक / Date</th>
              <th className="px-4 py-3">स्थिति / Status</th>
              <th className="px-4 py-3 text-right">कार्यवाही</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {cases.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                  कोई प्रकरण उपलब्ध नहीं है / No records found.
                </td>
              </tr>
            ) : (
              cases.map((c) => {
                const prov = LEGAL_PROVISIONS[c.applicable_provision];
                const st = WORKFLOW_STATUSES[c.status];
                return (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-[#0f2544]">
                      <Link href={`/cases/${c.id}`} className="hover:underline">
                        {c.case_number}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-900 border border-blue-200 font-medium">
                        {prov.actShortEn.split(',')[0]} {prov.sectionNumber}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {c.police_station?.name_hi ?? c.police_station?.name_en} (
                      {c.district?.name_hi ?? c.district?.name_en})
                    </td>
                    <td className="px-4 py-3">
                      {c.complainants?.[0]?.name ?? '—'} बनाम {c.opposite_parties?.[0]?.name ?? '—'}
                    </td>
                    <td className="px-4 py-3">{c.complaint_date}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-medium ${st.badgeColor}`}>
                        {st.labelHi}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/cases/${c.id}`}
                        className="px-3 py-1 rounded bg-slate-100 hover:bg-[#0f2544] hover:text-white font-medium"
                      >
                        विवरण / Open
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
