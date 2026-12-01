'use client';

import React, { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  Edit,
  FileText,
  FolderOpen,
  GitBranch,
  Info,
  Sparkles,
} from 'lucide-react';
import { LEGAL_PROVISIONS } from '@/lib/constants/legal';
import { WORKFLOW_STATUSES } from '@/lib/constants/workflow';
import type { CaseRecord, District, PoliceStation, ReportVersion } from '@/types/database';
import { AiAssistantPanel } from './AiAssistantPanel';
import { CaseFormWizard } from './CaseFormWizard';
import { EvidenceManager } from './EvidenceManager';
import { usePortal } from './PortalContext';
import { ReportStudio } from './ReportStudio';
import { WorkflowPanel } from './WorkflowPanel';

type TabId = 'overview' | 'edit' | 'evidence' | 'report' | 'ai' | 'workflow';

export function CaseWorkspaceClient({
  initialCase,
  initialVersions,
  districts,
  policeStations,
}: {
  initialCase: CaseRecord;
  initialVersions: ReportVersion[];
  districts: District[];
  policeStations: PoliceStation[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { profile } = usePortal();

  const initialTab = (searchParams.get('tab') as TabId) || 'overview';
  const [tab, setTab] = useState<TabId>(initialTab);
  const [caseData, setCaseData] = useState<CaseRecord>(initialCase);

  const refreshCase = async () => {
    const res = await fetch(`/api/cases/${caseData.id}`);
    if (res.ok) {
      const data = await res.json();
      if (data.case) setCaseData(data.case);
    }
    router.refresh();
  };

  const role = profile?.role ?? 'operator';
  const isLocked = ['forwarded_to_magistrate', 'final_record', 'rejected_closed'].includes(
    caseData.status
  );
  const canEdit =
    (!isLocked && ['operator', 'io_si', 'sho', 'admin'].includes(role)) || role === 'admin';

  const prov = LEGAL_PROVISIONS[caseData.applicable_provision];
  const st = WORKFLOW_STATUSES[caseData.status];

  const tabs: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'प्रकरण सार (Overview)', icon: Info },
    { id: 'edit', label: 'विवरण संपादित करें (Edit Data)', icon: Edit },
    { id: 'evidence', label: `साक्ष्य व अभिलेख (${caseData.evidence_files?.length ?? 0})`, icon: FolderOpen },
    { id: 'report', label: 'हिन्दी आख्या व PDF/DOCX', icon: FileText },
    { id: 'ai', label: 'AI ड्राफ्टिंग सहायक', icon: Sparkles },
    { id: 'workflow', label: 'अनुमोदन व कार्यप्रवाह', icon: GitBranch },
  ];

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold text-[#0f2544]">{caseData.case_number}</h2>
            <span className={`px-2.5 py-0.5 rounded-full border text-xs font-semibold ${st.badgeColor}`}>
              {st.labelHi}
            </span>
            {caseData.provision_verified ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" /> {prov.actShortEn.split(',')[0]} {prov.sectionNumber} Verified
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-medium">
                {prov.actShortEn.split(',')[0]} {prov.sectionNumber} (Unverified)
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600 mt-1">
            थाना: {caseData.police_station?.name_hi ?? caseData.police_station?.name_en} • जनपद:{' '}
            {caseData.district?.name_hi ?? caseData.district?.name_en} • जी०डी०: {caseData.gd_entry_number} •
            प्रार्थना पत्र: {caseData.complaint_number} ({caseData.complaint_date})
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('report')}
            className="px-3.5 py-2 rounded-lg bg-[#0f2544] hover:bg-[#16345f] text-white text-xs font-semibold"
          >
            आख्या जनरेट / प्रिंट करें
          </button>
          <button
            type="button"
            onClick={() => setTab('workflow')}
            className="px-3.5 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-[#0f2544]"
          >
            अनुमोदन / अग्रेषण
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 no-print">
        {tabs.map((tItem) => {
          const Icon = tItem.icon;
          const active = tab === tItem.id;
          return (
            <button
              key={tItem.id}
              type="button"
              onClick={() => setTab(tItem.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                active
                  ? 'bg-[#0f2544] text-white border-[#0f2544]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tItem.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3 text-xs">
            <h3 className="text-sm font-bold text-[#0f2544] border-b border-slate-200 pb-2">
              प्रयोज्य धारा एवं जांच अधिकारी विवरण
            </h3>
            <div>
              <strong>विधिक प्रावधान:</strong> {prov.titleHi}
            </div>
            <div>
              <strong>विधिक आधार:</strong> {caseData.provision_rationale || 'अंकित नहीं'}
            </div>
            <div>
              <strong>जांच अधिकारी:</strong> {caseData.reporting_officer_name} (
              {caseData.reporting_officer_designation})
            </div>
            <div>
              <strong>मजिस्ट्रेट न्यायालय:</strong> {caseData.magistrate_court_name}
            </div>
            <div>
              <strong>जांच दिनांक:</strong> {caseData.inquiry_date || 'अंकित नहीं'}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3 text-xs">
            <h3 className="text-sm font-bold text-[#0f2544] border-b border-slate-200 pb-2">
              पक्षकार विवरण (Parties)
            </h3>
            <div>
              <strong>{caseData.case_category === 'public_nuisance' ? 'शिकायतकर्ता:' : 'प्रथम पक्ष:'}</strong>
              <ul className="list-disc pl-5 mt-1 space-y-0.5">
                {(caseData.complainants ?? []).map((c) => (
                  <li key={c.id}>
                    {c.name} {c.father_or_husband_name ? `(पुत्र/पत्नी ${c.father_or_husband_name})` : ''} —{' '}
                    {c.address}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <strong>{caseData.case_category === 'public_nuisance' ? 'विपक्षीगण:' : 'द्वितीय एवं हितबद्ध पक्ष:'}</strong>
              <ul className="list-disc pl-5 mt-1 space-y-0.5">
                {(caseData.opposite_parties ?? []).map((o) => (
                  <li key={o.id}>
                    {o.name} {o.father_name ? `(पुत्र ${o.father_name})` : ''} — {o.address}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {caseData.disputed_property && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2 text-xs">
              <h3 className="text-sm font-bold text-[#0f2544] border-b border-slate-200 pb-2">
                स्थल / विवादित सम्पत्ति विवरण
              </h3>
              <div>
                ग्राम/मोहल्ला: {caseData.disputed_property.village_mohalla || '—'} | तहसील:{' '}
                {caseData.disputed_property.tehsil || '—'}
              </div>
              <div>
                खसरा: {caseData.disputed_property.khasra_number || '—'} | खाता:{' '}
                {caseData.disputed_property.khata_number || '—'} | गाटा:{' '}
                {caseData.disputed_property.gata_number || '—'} | क्षेत्रफल:{' '}
                {caseData.disputed_property.total_area || '—'}
              </div>
            </div>
          )}

          {caseData.police_findings && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2 text-xs">
              <h3 className="text-sm font-bold text-[#0f2544] border-b border-slate-200 pb-2">
                पुलिस निष्कर्ष एवं संस्तुति
              </h3>
              <p className="whitespace-pre-line">{caseData.police_findings.facts_verified || '—'}</p>
              <p className="whitespace-pre-line font-medium text-[#0f2544]">
                {caseData.police_findings.recommendation_with_reasons || '—'}
              </p>
            </div>
          )}
        </div>
      )}

      {tab === 'edit' && (
        <CaseFormWizard
          mode="edit"
          category={caseData.case_category}
          districts={districts}
          policeStations={policeStations}
          initialCase={caseData}
          onSaved={() => {
            refreshCase();
            setTab('overview');
          }}
        />
      )}

      {tab === 'evidence' && <EvidenceManager caseId={caseData.id} canUpload={canEdit} />}

      {tab === 'report' && (
        <ReportStudio
          caseData={caseData}
          initialVersions={initialVersions}
          canEdit={canEdit}
          onReportSaved={refreshCase}
        />
      )}

      {tab === 'ai' && <AiAssistantPanel caseId={caseData.id} />}

      {tab === 'workflow' && (
        <WorkflowPanel caseData={caseData} userRole={role} onUpdated={refreshCase} />
      )}
    </div>
  );
}
