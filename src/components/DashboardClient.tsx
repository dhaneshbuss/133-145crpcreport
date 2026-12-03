'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  FilePlus2,
  FileText,
  Filter,
  FolderCheck,
  RotateCcw,
  Scale,
  Search,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { LEGAL_PROVISIONS } from '@/lib/constants/legal';
import { WORKFLOW_STATUSES } from '@/lib/constants/workflow';
import { UI_TEXT, t } from '@/lib/i18n/translations';
import type { DashboardMetrics } from '@/lib/services/case-service';
import type { District, PoliceStation, WorkflowStatus } from '@/types/database';
import { usePortal } from './PortalContext';

interface CaseSummaryRow {
  id: string;
  case_number: string;
  applicable_provision: 'crpc_133' | 'bnss_152' | 'crpc_145' | 'bnss_164';
  provision_verified: boolean;
  complaint_date: string;
  status: WorkflowStatus;
  reporting_officer_name: string;
  district?: { id: string; name_en: string; name_hi: string } | null;
  police_station?: { id: string; name_en: string; name_hi: string } | null;
  complainants?: Array<{ name: string }>;
  opposite_parties?: Array<{ name: string }>;
  disputed_property?: { village_mohalla: string | null } | null;
}

export function DashboardClient({
  initialCases,
  initialMetrics,
  districts,
  policeStations,
}: {
  initialCases: CaseSummaryRow[];
  initialMetrics: DashboardMetrics;
  districts: District[];
  policeStations: PoliceStation[];
}) {
  const { lang, profile } = usePortal();
  const [cases, setCases] = useState<CaseSummaryRow[]>(initialCases);
  const [metrics, setMetrics] = useState<DashboardMetrics>(initialMetrics);
  const [loading, setLoading] = useState(false);

  // Search & filters
  const [caseNumber, setCaseNumber] = useState('');
  const [section, setSection] = useState('');
  const [districtId, setDistrictId] = useState('');
  const [policeStationId, setPoliceStationId] = useState('');
  const [village, setVillage] = useState('');
  const [complainant, setComplainant] = useState('');
  const [oppositeParty, setOppositeParty] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [status, setStatus] = useState('');

  const filteredStations = policeStations.filter((ps) => !districtId || ps.district_id === districtId);

  const runSearch = async (overrides?: { status?: string; section?: string }) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (caseNumber) qs.set('case_number', caseNumber);
      const effSection = overrides?.section !== undefined ? overrides.section : section;
      const effStatus = overrides?.status !== undefined ? overrides.status : status;
      if (effSection) qs.set('section', effSection);
      if (districtId) qs.set('district_id', districtId);
      if (policeStationId) qs.set('police_station_id', policeStationId);
      if (village) qs.set('village', village);
      if (complainant) qs.set('complainant', complainant);
      if (oppositeParty) qs.set('opposite_party', oppositeParty);
      if (dateFrom) qs.set('date_from', dateFrom);
      if (dateTo) qs.set('date_to', dateTo);
      if (effStatus) qs.set('status', effStatus);

      const res = await fetch(`/api/cases?${qs.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as { cases: CaseSummaryRow[]; metrics: DashboardMetrics };
        setCases(data.cases);
        setMetrics(data.metrics);
      }
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await runSearch();
  };

  const resetFilters = async () => {
    setCaseNumber('');
    setSection('');
    setDistrictId('');
    setPoliceStationId('');
    setVillage('');
    setComplainant('');
    setOppositeParty('');
    setDateFrom('');
    setDateTo('');
    setStatus('');
    setLoading(true);
    try {
      const res = await fetch('/api/cases');
      if (res.ok) {
        const data = (await res.json()) as { cases: CaseSummaryRow[]; metrics: DashboardMetrics };
        setCases(data.cases);
        setMetrics(data.metrics);
      }
    } finally {
      setLoading(false);
    }
  };

  const canCreate = !profile || ['operator', 'io_si', 'sho', 'admin'].includes(profile.role);

  const cards = [
    { label: t(UI_TEXT.dashboard.totalCases, lang), value: metrics.totalCases, icon: FileText, tone: 'border-l-[#0f2544] text-[#0f2544]', quickStatus: '' },
    { label: t(UI_TEXT.dashboard.sec133Cases, lang), value: metrics.sec133Cases, icon: ShieldAlert, tone: 'border-l-blue-600 text-blue-700', quickSection: 'bnss_152' },
    { label: t(UI_TEXT.dashboard.sec145Cases, lang), value: metrics.sec145Cases, icon: Scale, tone: 'border-l-indigo-600 text-indigo-700', quickSection: 'bnss_164' },
    { label: t(UI_TEXT.dashboard.draftReports, lang), value: metrics.draftReports, icon: Clock, tone: 'border-l-slate-500 text-slate-700', quickStatus: 'draft' },
    { label: t(UI_TEXT.dashboard.pendingSho, lang), value: metrics.pendingSho, icon: Clock, tone: 'border-l-amber-600 text-amber-700', quickStatus: 'submitted_to_sho' },
    { label: t(UI_TEXT.dashboard.pendingCo, lang), value: metrics.pendingCo, icon: Clock, tone: 'border-l-cyan-600 text-cyan-700', quickStatus: 'sho_verified' },
    { label: t(UI_TEXT.dashboard.approvedReports, lang), value: metrics.approvedReports, icon: CheckCircle2, tone: 'border-l-teal-600 text-teal-700', quickStatus: 'co_reviewed' },
    { label: t(UI_TEXT.dashboard.sentToMagistrate, lang), value: metrics.sentToMagistrate, icon: Send, tone: 'border-l-emerald-600 text-emerald-700', quickStatus: 'forwarded_to_magistrate' },
    { label: t(UI_TEXT.dashboard.returnedCorrection, lang), value: metrics.returnedForCorrection, icon: RotateCcw, tone: 'border-l-rose-600 text-rose-700', quickStatus: 'returned_for_correction' },
  ];

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0f2544]">
            {lang === 'hi' ? 'प्रकरण एवं आख्या डैशबोर्ड' : 'Case & Report Management Dashboard'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'hi'
              ? 'दं०प्र०सं० धारा 133/145 एवं भा०ना०सु०सं० धारा 152/164 की वास्तविक स्थिति'
              : 'Live operational overview for CrPC 133/145 & BNSS 152/164 proceedings'}
          </p>
        </div>

        {canCreate && (
          <div className="flex flex-wrap gap-2">
            <Link
              href="/cases/new/133"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0f2544] hover:bg-[#16345f] text-white text-xs font-semibold shadow-sm"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>{t(UI_TEXT.nav.new133, lang)}</span>
            </Link>
            <Link
              href="/cases/new/145"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1e3a6d] hover:bg-[#16345f] text-white text-xs font-semibold shadow-sm"
            >
              <Scale className="w-4 h-4" />
              <span>{t(UI_TEXT.nav.new145, lang)}</span>
            </Link>
          </div>
        )}
      </div>

      {/* 9 Dashboard Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => {
                if (card.quickStatus !== undefined) {
                  setStatus(card.quickStatus);
                  setSection('');
                  runSearch({ status: card.quickStatus, section: '' });
                } else if (card.quickSection) {
                  setSection(card.quickSection);
                  setStatus('');
                  runSearch({ section: card.quickSection, status: '' });
                }
              }}
              className={`text-left bg-white rounded-xl border border-slate-200 border-l-4 ${card.tone} p-4 shadow-sm hover:shadow-md transition-shadow flex items-center justify-between`}
            >
              <div>
                <div className="text-xs font-medium text-slate-500">{card.label}</div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{card.value}</div>
              </div>
              <Icon className="w-6 h-6 opacity-75 shrink-0" />
            </button>
          );
        })}
      </div>

      {/* Month-wise & District-wise Statistics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-[#0f2544] mb-3">
            {lang === 'hi' ? 'माहवार सांख्यिकी (Month-wise)' : 'Month-wise Case Statistics'}
          </h3>
          {metrics.monthlyStats.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              {lang === 'hi' ? 'अभी कोई माहवार डेटा उपलब्ध नहीं है।' : 'No monthly data recorded yet.'}
            </p>
          ) : (
            <div className="space-y-2.5">
              {metrics.monthlyStats.map((m) => {
                const maxVal = Math.max(1, ...metrics.monthlyStats.map((x) => x.sec133 + x.sec145));
                const total = m.sec133 + m.sec145;
                const pct = Math.round((total / maxVal) * 100);
                return (
                  <div key={m.month} className="text-xs">
                    <div className="flex justify-between font-medium text-slate-700 mb-1">
                      <span>{m.month}</span>
                      <span>
                        दं०प्र०सं० 133 / भा०ना०सु०सं० 152: <strong>{m.sec133}</strong> | दं०प्र०सं० 145 / भा०ना०सु०सं० 164:{' '}
                        <strong>{m.sec145}</strong>
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-[#0f2544] rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-[#0f2544] mb-3">
            {lang === 'hi' ? 'जनपदवार सांख्यिकी (District-wise)' : 'District-wise Statistics'}
          </h3>
          {metrics.districtStats.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              {lang === 'hi' ? 'अभी कोई जनपद डेटा उपलब्ध नहीं है।' : 'No district statistics recorded yet.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2">{lang === 'hi' ? 'जनपद' : 'District'}</th>
                    <th className="py-2 text-right">{lang === 'hi' ? 'दं०प्र० 133 / भा०ना० 152' : 'CrPC 133 / BNSS 152'}</th>
                    <th className="py-2 text-right">{lang === 'hi' ? 'दं०प्र० 145 / भा०ना० 164' : 'CrPC 145 / BNSS 164'}</th>
                    <th className="py-2 text-right">{lang === 'hi' ? 'कुल' : 'Total'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {metrics.districtStats.map((d) => (
                    <tr key={d.districtName}>
                      <td className="py-2 font-medium text-slate-800">{d.districtName}</td>
                      <td className="py-2 text-right">{d.sec133}</td>
                      <td className="py-2 text-right">{d.sec145}</td>
                      <td className="py-2 text-right font-bold text-[#0f2544]">{d.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Search & Multi-Field Filter Bar */}
      <form
        onSubmit={applyFilters}
        className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3"
      >
        <div className="flex items-center gap-2 text-xs font-bold text-[#0f2544]">
          <Filter className="w-4 h-4" />
          <span>{lang === 'hi' ? 'प्रकरण खोज एवं फ़िल्टर' : 'Search & Filter Cases'}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            value={caseNumber}
            onChange={(e) => setCaseNumber(e.target.value)}
            placeholder={lang === 'hi' ? 'प्रकरण संख्या (Case No.)' : 'Case Number'}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <select
            value={section}
            onChange={(e) => setSection(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="">{lang === 'hi' ? 'सभी धाराएँ (CrPC / BNSS)' : 'All Sections (CrPC / BNSS)'}</option>
            <option value="crpc_133">दं०प्र०सं० धारा 133 (CrPC - लोक न्यूसेंस)</option>
            <option value="bnss_152">भा०ना०सु०सं० धारा 152 (BNSS - लोक न्यूसेंस)</option>
            <option value="crpc_145">दं०प्र०सं० धारा 145 (CrPC - भूमि/जल विवाद)</option>
            <option value="bnss_164">भा०ना०सु०सं० धारा 164 (BNSS - भूमि/जल विवाद)</option>
          </select>
          {districts.length > 1 && (
            <select
              value={districtId}
              onChange={(e) => {
                setDistrictId(e.target.value);
                setPoliceStationId('');
              }}
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="">{lang === 'hi' ? 'सभी जनपद (District)' : 'All Districts'}</option>
              {districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {lang === 'hi' ? d.name_hi : d.name_en}
                </option>
              ))}
            </select>
          )}
          <select
            value={policeStationId}
            onChange={(e) => setPoliceStationId(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="">{lang === 'hi' ? 'सभी थाने (Police Station)' : 'All Police Stations'}</option>
            {filteredStations.map((ps) => (
              <option key={ps.id} value={ps.id}>
                {lang === 'hi' ? ps.name_hi : ps.name_en}
              </option>
            ))}
          </select>
          <input
            value={village}
            onChange={(e) => setVillage(e.target.value)}
            placeholder={lang === 'hi' ? 'ग्राम / मोहल्ला (Village)' : 'Village / Mohalla'}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <input
            value={complainant}
            onChange={(e) => setComplainant(e.target.value)}
            placeholder={lang === 'hi' ? 'शिकायतकर्ता / प्रथम पक्ष' : 'Complainant Name'}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <input
            value={oppositeParty}
            onChange={(e) => setOppositeParty(e.target.value)}
            placeholder={lang === 'hi' ? 'विपक्षी / द्वितीय पक्ष' : 'Opposite Party Name'}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <input
            type="date"
            title={lang === 'hi' ? 'दिनांक से (From Date)' : 'From Date'}
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <input
            type="date"
            title={lang === 'hi' ? 'दिनांक तक (To Date)' : 'To Date'}
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="">{lang === 'hi' ? 'सभी स्थिति (Status)' : 'All Statuses'}</option>
            {Object.values(WORKFLOW_STATUSES).map((s) => (
              <option key={s.code} value={s.code}>
                {lang === 'hi' ? s.labelHi : s.labelEn}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 justify-end">
          <button
            type="button"
            onClick={resetFilters}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            {t(UI_TEXT.common.reset, lang)}
          </button>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#0f2544] text-white hover:bg-[#16345f]"
          >
            <Search className="w-3.5 h-3.5" />
            <span>{loading ? t(UI_TEXT.common.loading, lang) : t(UI_TEXT.common.search, lang)}</span>
          </button>
        </div>
      </form>

      {/* Cases Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#0f2544] flex items-center gap-2">
            <FolderCheck className="w-4 h-4" />
            <span>{lang === 'hi' ? 'पंजीकृत प्रकरण सूची' : 'Registered Cases Register'}</span>
          </h3>
          <span className="text-xs text-slate-500">
            {cases.length} {lang === 'hi' ? 'प्रकरण' : 'records'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">{lang === 'hi' ? 'प्रकरण संख्या' : 'Case No.'}</th>
                <th className="px-4 py-3">{lang === 'hi' ? 'धारा' : 'Provision'}</th>
                <th className="px-4 py-3">{lang === 'hi' ? 'थाना / जनपद' : 'Station / District'}</th>
                <th className="px-4 py-3">{lang === 'hi' ? 'पक्षकार' : 'Parties'}</th>
                <th className="px-4 py-3">{lang === 'hi' ? 'दिनांक' : 'Date'}</th>
                <th className="px-4 py-3">{lang === 'hi' ? 'स्थिति' : 'Status'}</th>
                <th className="px-4 py-3 text-right">{lang === 'hi' ? 'कार्यवाही' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cases.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    {lang === 'hi'
                      ? 'चयनित फ़िल्टर के अनुसार कोई प्रकरण नहीं मिला।'
                      : 'No cases found matching the current filters.'}
                  </td>
                </tr>
              ) : (
                cases.map((c) => {
                  const prov = LEGAL_PROVISIONS[c.applicable_provision];
                  const st = WORKFLOW_STATUSES[c.status];
                  const firstComp = c.complainants?.[0]?.name ?? '—';
                  const firstOpp = c.opposite_parties?.[0]?.name ?? '—';
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-semibold text-[#0f2544]">
                        <Link href={`/cases/${c.id}`} className="hover:underline">
                          {c.case_number}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-900 font-medium border border-blue-200">
                          {lang === 'hi' ? prov.badgeHi : prov.badgeEn}
                        </span>
                        {!c.provision_verified && (
                          <div className="text-[10px] text-amber-700 mt-0.5">
                            {lang === 'hi' ? 'सत्यापन लम्बित' : 'Unverified'}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <div>{lang === 'hi' ? c.police_station?.name_hi : c.police_station?.name_en}</div>
                        <div className="text-[11px] text-slate-500">
                          {lang === 'hi' ? c.district?.name_hi : c.district?.name_en}
                          {c.disputed_property?.village_mohalla ? ` • ${c.disputed_property.village_mohalla}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800">{firstComp}</div>
                        <div className="text-[11px] text-slate-500">vs {firstOpp}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{c.complaint_date}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-medium ${st.badgeColor}`}>
                          {lang === 'hi' ? st.labelHi : st.labelEn}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/cases/${c.id}`}
                          className="inline-flex items-center px-2.5 py-1 rounded-md bg-slate-100 hover:bg-[#0f2544] hover:text-white text-slate-700 font-medium transition-colors"
                        >
                          {lang === 'hi' ? 'खोलें' : 'Open'}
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
    </div>
  );
}
