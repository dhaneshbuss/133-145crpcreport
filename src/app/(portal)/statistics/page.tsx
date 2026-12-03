import React from 'react';
import { computeDashboardMetrics } from '@/lib/services/case-service';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { WorkflowStatus } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function StatisticsPage() {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from('cases')
    .select('applicable_provision, status, complaint_date, provision_verified, district:districts(name_en, name_hi)')
    .eq('is_deleted', false);

  const cases = (data ?? []) as unknown as Array<{
    applicable_provision: string;
    status: WorkflowStatus;
    complaint_date: string;
    provision_verified: boolean;
    district?: { name_en: string; name_hi: string } | null;
  }>;

  const metrics = computeDashboardMetrics(cases);
  const crpc133 = cases.filter((c) => c.applicable_provision === 'crpc_133').length;
  const bnss152 = cases.filter((c) => c.applicable_provision === 'bnss_152').length;
  const crpc145 = cases.filter((c) => c.applicable_provision === 'crpc_145').length;
  const bnss164 = cases.filter((c) => c.applicable_provision === 'bnss_164').length;
  const verifiedCount = cases.filter((c) => c.provision_verified).length;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0f2544]">
          सांख्यिकी एवं अनुपालन विश्लेषण / Zone &amp; District Statistics
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          CrPC बनाम BNSS धारा वितरण, निस्तारण प्रगति एवं जनपदवार विश्लेषण
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs text-slate-500">दं०प्र०सं० धारा 133 (CrPC)</div>
          <div className="text-2xl font-bold text-[#0f2544] mt-1">{crpc133}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs text-slate-500">भा०ना०सु०सं० धारा 152 (BNSS)</div>
          <div className="text-2xl font-bold text-blue-700 mt-1">{bnss152}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs text-slate-500">दं०प्र०सं० धारा 145 (CrPC)</div>
          <div className="text-2xl font-bold text-indigo-700 mt-1">{crpc145}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs text-slate-500">भा०ना०सु०सं० धारा 164 (BNSS)</div>
          <div className="text-2xl font-bold text-teal-700 mt-1">{bnss164}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs text-slate-500">विधिक धारा सत्यापित (Verified)</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">
            {verifiedCount} / {metrics.totalCases}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-[#0f2544] mb-3">जनपदवार प्रकरण विवरण</h3>
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2">जनपद / District</th>
                <th className="py-2 text-right">दं०प्र० 133 / भा०ना० 152</th>
                <th className="py-2 text-right">दं०प्र० 145 / भा०ना० 164</th>
                <th className="py-2 text-right">कुल</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {metrics.districtStats.map((d) => (
                <tr key={d.districtName}>
                  <td className="py-2 font-medium">{d.districtName}</td>
                  <td className="py-2 text-right">{d.sec133}</td>
                  <td className="py-2 text-right">{d.sec145}</td>
                  <td className="py-2 text-right font-bold">{d.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-[#0f2544] mb-3">माहवार पंजीकरण प्रवृत्ति</h3>
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2">माह (YYYY-MM)</th>
                <th className="py-2 text-right">दं०प्र० 133 / भा०ना० 152</th>
                <th className="py-2 text-right">दं०प्र० 145 / भा०ना० 164</th>
                <th className="py-2 text-right">कुल</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {metrics.monthlyStats.map((m) => (
                <tr key={m.month}>
                  <td className="py-2 font-medium">{m.month}</td>
                  <td className="py-2 text-right">{m.sec133}</td>
                  <td className="py-2 text-right">{m.sec145}</td>
                  <td className="py-2 text-right font-bold">{m.sec133 + m.sec145}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
