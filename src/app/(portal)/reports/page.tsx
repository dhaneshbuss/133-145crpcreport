import React from 'react';
import Link from 'next/link';
import { FileText, Printer } from 'lucide-react';
import { LEGAL_PROVISIONS } from '@/lib/constants/legal';
import { WORKFLOW_STATUSES } from '@/lib/constants/workflow';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { LegalProvision, WorkflowStatus } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function ReportsHubPage() {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from('cases')
    .select(
      `
      id,
      case_number,
      applicable_provision,
      status,
      complaint_date,
      police_station:police_stations(name_hi, name_en),
      generated_reports(id, report_title, current_version_number, is_ai_draft, status, updated_at)
    `
    )
    .eq('is_deleted', false)
    .order('updated_at', { ascending: false });

  const cases = (data ?? []) as unknown as Array<{
    id: string;
    case_number: string;
    applicable_provision: LegalProvision;
    status: WorkflowStatus;
    complaint_date: string;
    police_station?: { name_hi: string; name_en: string } | null;
    generated_reports?: Array<{
      id: string;
      report_title: string;
      current_version_number: number;
      is_ai_draft: boolean;
      status: string;
      updated_at: string;
    }>;
  }>;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#0f2544]">
          हिन्दी आख्या जनरेटर एवं प्रिंट केन्द्र / Hindi Report Generator Hub
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          प्रत्येक प्रकरण के लिए औपचारिक विभागीय हिन्दी आख्या तैयार करें, संपादित करें तथा PDF / DOCX प्रारूप में डाउनलोड करें।
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {cases.length === 0 ? (
          <div className="col-span-full bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
            आख्या जनरेट करने हेतु पहले कोई प्रकरण पंजीकृत करें।
          </div>
        ) : (
          cases.map((c) => {
            const prov = LEGAL_PROVISIONS[c.applicable_provision];
            const st = WORKFLOW_STATUSES[c.status];
            const latest = c.generated_reports?.[0];
            return (
              <div
                key={c.id}
                className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#0f2544]">{c.case_number}</span>
                    <span className={`px-2 py-0.5 rounded-full border text-[11px] font-medium ${st.badgeColor}`}>
                      {st.labelHi}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 mt-1">
                    {prov.titleHi} • थाना {c.police_station?.name_hi ?? c.police_station?.name_en}
                  </div>
                  {latest ? (
                    <div className="mt-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                      <div className="font-semibold text-slate-800">{latest.report_title}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        संस्करण v{latest.current_version_number}
                        {latest.is_ai_draft ? ' • AI DRAFT (Review Required)' : ''}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2 text-[11px] text-amber-700">
                      आख्या अभी सहेजी नहीं गई है — स्मार्ट जनरेटर द्वारा तैयार करें।
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  <Link
                    href={`/cases/${c.id}?tab=report`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0f2544] text-white text-xs font-semibold hover:bg-[#16345f]"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>{latest ? 'संपादित / प्रिंट करें' : 'हिन्दी आख्या जनरेट करें'}</span>
                  </Link>
                  <a
                    href={`/api/cases/${c.id}/reports/docx`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-xs font-medium hover:bg-slate-50"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>DOCX</span>
                  </a>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
