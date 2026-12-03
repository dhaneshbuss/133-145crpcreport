'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Clock, ShieldCheck, AlertTriangle, Trash2 } from 'lucide-react';
import { LEGAL_PROVISIONS } from '@/lib/constants/legal';
import { WORKFLOW_STATUSES, getAllowedTransitions } from '@/lib/constants/workflow';
import type { CaseRecord, LegalProvision, UserRole } from '@/types/database';

export function WorkflowPanel({
  caseData,
  userRole,
  onUpdated,
}: {
  caseData: CaseRecord;
  userRole: UserRole;
  onUpdated: () => void;
}) {
  const router = useRouter();
  const [remarks, setRemarks] = useState('');
  const [selectedProvision, setSelectedProvision] = useState<LegalProvision>(caseData.applicable_provision);
  const [rationale, setRationale] = useState(caseData.provision_rationale ?? '');
  const [deleteReason, setDeleteReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const canSoftDelete = ['sho', 'admin'].includes(userRole);

  const handleSoftDelete = async () => {
    if (deleteReason.trim().length < 5) {
      setError('प्रकरण हटाने (Soft Delete) के लिए कम से कम 5 अक्षरों का कारण दर्ज करें।');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/cases/${caseData.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: deleteReason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to archive case');
      } else {
        router.push('/cases');
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const transitions = getAllowedTransitions(caseData.status, userRole);
  const canVerifyProvision = ['io_si', 'sho', 'co', 'admin'].includes(userRole);
  const provisionOptions: LegalProvision[] =
    caseData.case_category === 'public_nuisance'
      ? ['crpc_133', 'bnss_152']
      : ['crpc_145', 'bnss_164'];

  const handleVerifyProvision = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setMsg(null);
    try {
      const res = await fetch(`/api/cases/${caseData.id}/verify-provision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applicable_provision: selectedProvision,
          provision_rationale: rationale,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Verification failed');
      } else {
        setMsg('प्रयोज्य विधिक धारा सफलतापूर्वक सत्यापित की गई।');
        onUpdated();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const triggerTransition = async (targetStatus: string, requiresRemarks: boolean) => {
    if (requiresRemarks && remarks.trim().length < 5) {
      setError('कृपया इस कार्यवाही के लिए कम से कम 5 अक्षरों की टिप्पणी/कारण दर्ज करें।');
      return;
    }
    setSubmitting(true);
    setError(null);
    setMsg(null);
    try {
      const res = await fetch(`/api/cases/${caseData.id}/workflow`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target_status: targetStatus, remarks }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Workflow update failed');
      } else {
        setMsg('कार्यप्रवाह स्थिति सफलतापूर्वक अद्यतन की गई।');
        setRemarks('');
        onUpdated();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const currentMeta = WORKFLOW_STATUSES[caseData.status];

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      )}
      {msg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {msg}
        </div>
      )}

      {/* Legal Provision Verification Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-[#0f2544] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" />
            विधिक धारा सत्यापन (CrPC vs BNSS Provision Verification)
          </h3>
          {caseData.provision_verified ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" /> सत्यापित (Verified)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
              <AlertTriangle className="w-3.5 h-3.5" /> सत्यापन आवश्यक (Unverified)
            </span>
          )}
        </div>

        <p className="text-xs text-slate-600">
          प्रत्येक पुराने CrPC प्रकरण को स्वतः BNSS में परिवर्तित नहीं किया जाता। अधिकृत अधिकारी केस की परिस्थितियों के अनुसार उपयुक्त धारा का चयन एवं सत्यापन करें।
        </p>

        {canVerifyProvision && (
          <form onSubmit={handleVerifyProvision} className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <select
              value={selectedProvision}
              onChange={(e) => setSelectedProvision(e.target.value as LegalProvision)}
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              {provisionOptions.map((p) => (
                <option key={p} value={p}>
                  {LEGAL_PROVISIONS[p].titleEn}
                </option>
              ))}
            </select>
            <input
              required
              minLength={5}
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              placeholder="विधिक आधार / कारण दर्ज करें (Mandatory)..."
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#0f2544] hover:bg-[#16345f] text-white text-xs font-semibold"
            >
              धारा सत्यापित करें / Verify Provision
            </button>
          </form>
        )}
      </div>

      {/* Workflow Transitions */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#0f2544]">
            अनुमोदन एवं अग्रेषण कार्यप्रवाह (Report Approval Workflow)
          </h3>
          <span className={`px-3 py-1 rounded-full border text-xs font-semibold ${currentMeta.badgeColor}`}>
            वर्तमान स्थिति: {currentMeta.labelHi} ({currentMeta.labelEn})
          </span>
        </div>

        <p className="text-[11px] text-slate-500">
          नोट: पुलिस आख्या स्वयं मजिस्ट्रेट का आदेश नहीं है; यह सक्षम कार्यपालक मजिस्ट्रेट (एस.डी.एम.) के समक्ष विचारण हेतु प्रेषित जांच प्रतिवेदन है।
        </p>

        {transitions.length === 0 ? (
          <div className="text-xs text-slate-500 p-3 rounded-lg bg-slate-50 border border-slate-200">
            आपकी भूमिका ({userRole}) के लिए वर्तमान स्थिति में कोई अनुवर्ती कार्यवाही उपलब्ध नहीं है।
          </div>
        ) : (
          <div className="space-y-3">
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="अधिकारी की टिप्पणी / संशोधन निर्देश / निस्तारण कारण (संशोधन वापसी, बंद करने या पुनः खोलने हेतु अनिवार्य)..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <div className="flex flex-wrap gap-2">
              {transitions.map((rule) => (
                <button
                  key={rule.actionType}
                  type="button"
                  disabled={submitting}
                  onClick={() => triggerTransition(rule.to, rule.requiresRemarks)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    rule.to === 'returned_for_correction' || rule.to === 'rejected_closed'
                      ? 'bg-rose-700 hover:bg-rose-800 text-white'
                      : rule.to === 'sho_verified' || rule.to === 'co_reviewed' || rule.to === 'forwarded_to_magistrate'
                      ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                      : 'bg-[#0f2544] hover:bg-[#16345f] text-white'
                  }`}
                >
                  {rule.labelHi} ({rule.labelEn})
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Workflow Audit Timeline */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <h3 className="text-sm font-bold text-[#0f2544] flex items-center gap-2 mb-3">
          <Clock className="w-4 h-4" /> चरणबद्ध कार्यप्रवाह इतिहास (Workflow History)
        </h3>
        <div className="space-y-2.5">
          {(caseData.workflow_history ?? []).map((item) => (
            <div key={item.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#0f2544]">
                  {item.from_status ?? 'START'} → {item.to_status}
                </span>
                <span className="text-[11px] text-slate-500">
                  {new Date(item.acted_at).toLocaleString()}
                </span>
              </div>
              <div className="text-slate-700 mt-1">
                अधिकारी: {item.actor?.full_name ?? item.acted_by} ({item.acted_by_role})
              </div>
              {item.remarks && (
                <div className="text-slate-600 mt-1 italic">टिप्पणी: {item.remarks}</div>
              )}
            </div>
          ))}
        </div>
      </div>

      {canSoftDelete && (
        <div className="bg-white rounded-xl border border-red-200 p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-red-800 flex items-center gap-2">
            <Trash2 className="w-4 h-4" /> अधिकृत सॉफ्ट-डिलीट / अभिलेख निरस्त (Authorized Soft Delete)
          </h3>
          <p className="text-[11px] text-slate-600">
            त्रुटिपूर्ण प्रविष्टि होने पर केवल प्रभारी निरीक्षक (SHO) या Admin कारण दर्ज कर प्रकरण को सक्रिय सूची से हटा सकते हैं (ऑडिट रिकॉर्ड सुरक्षित रहता है)।
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
              placeholder="हटाने का स्पष्ट कारण दर्ज करें (न्यूनतम 5 अक्षर)..."
              className="flex-1 px-3 py-2 text-xs border border-red-200 rounded-lg"
            />
            <button
              type="button"
              disabled={submitting}
              onClick={handleSoftDelete}
              className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold"
            >
              सॉफ्ट-डिलीट करें
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
