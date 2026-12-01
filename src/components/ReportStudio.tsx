'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileDown,
  History,
  Printer,
  RefreshCw,
  Save,
} from 'lucide-react';
import {
  buildOfficialReportHtml,
  generateFormalHindiReport,
} from '@/lib/reports/hindi-report-generator';
import { downloadOfficialReportPdf } from '@/lib/reports/pdf-export';
import type { CaseRecord, ReportSectionBlock, ReportVersion } from '@/types/database';

export function ReportStudio({
  caseData,
  initialVersions,
  canEdit,
  onReportSaved,
}: {
  caseData: CaseRecord;
  initialVersions: ReportVersion[];
  canEdit: boolean;
  onReportSaved: () => void;
}) {
  const autoDraft = useMemo(() => generateFormalHindiReport(caseData), [caseData]);
  const savedReport = caseData.generated_reports?.[0];

  const [reportTitle, setReportTitle] = useState(savedReport?.report_title ?? autoDraft.reportTitle);
  const [magistrateTo, setMagistrateTo] = useState(
    savedReport?.magistrate_addressed_to ?? autoDraft.magistrateAddressedTo
  );
  const [subjectHi, setSubjectHi] = useState(savedReport?.subject_hi ?? autoDraft.subjectHi);
  const [referenceHi, setReferenceHi] = useState(savedReport?.reference_hi ?? autoDraft.referenceHi);
  const [sections, setSections] = useState<ReportSectionBlock[]>(
    savedReport?.content_sections?.length ? savedReport.content_sections : autoDraft.sections
  );
  const [changeSummary, setChangeSummary] = useState('');
  const [versions, setVersions] = useState<ReportVersion[]>(initialVersions);
  const [isAiDraft, setIsAiDraft] = useState(savedReport?.is_ai_draft ?? false);
  const [previewMode, setPreviewMode] = useState<'split' | 'preview' | 'edit'>('split');
  const [saving, setSaving] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const printRef = useRef<HTMLDivElement | null>(null);

  const now = new Date();
  const reportDateStr = `${String(now.getDate()).padStart(2, '0')}.${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}.${now.getFullYear()}`;

  const districtHi = caseData.district?.name_hi || caseData.district?.name_en || '';
  const psHi = caseData.police_station?.name_hi || caseData.police_station?.name_en || '';

  const liveHtml = useMemo(
    () =>
      buildOfficialReportHtml({
        districtHi,
        psHi,
        caseNumber: caseData.case_number,
        magistrateAddressedTo: magistrateTo,
        subjectHi,
        referenceHi,
        sections,
        officerName: caseData.reporting_officer_name,
        officerDesignation: caseData.reporting_officer_designation,
        reportDate: reportDateStr,
        attachments: (caseData.evidence_files ?? [])
          .filter((e) => !e.is_deleted)
          .map((e) => e.original_file_name),
      }),
    [
      districtHi,
      psHi,
      caseData.case_number,
      caseData.reporting_officer_name,
      caseData.reporting_officer_designation,
      caseData.evidence_files,
      magistrateTo,
      subjectHi,
      referenceHi,
      sections,
      reportDateStr,
    ]
  );

  const regenerateFromCaseData = () => {
    const fresh = generateFormalHindiReport(caseData);
    setReportTitle(fresh.reportTitle);
    setMagistrateTo(fresh.magistrateAddressedTo);
    setSubjectHi(fresh.subjectHi);
    setReferenceHi(fresh.referenceHi);
    setSections(fresh.sections);
    setIsAiDraft(false);
    setStatusMsg('प्रकरण के नवीनतम डेटा से औपचारिक हिन्दी आख्या पुनः जनरेट की गई।');
  };

  const handleSaveReport = async (markAiReviewed = false) => {
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/cases/${caseData.id}/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          report_title: reportTitle,
          applicable_provision: caseData.applicable_provision,
          magistrate_addressed_to: magistrateTo,
          subject_hi: subjectHi,
          reference_hi: referenceHi,
          content_sections: sections,
          content_html: liveHtml,
          content_markdown: sections.map((s) => `## ${s.heading_hi}\n${s.body_hi}`).join('\n\n'),
          change_summary: changeSummary || 'Updated formal Hindi report',
          is_ai_draft: isAiDraft,
          mark_ai_reviewed: markAiReviewed,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(typeof data.error === 'string' ? data.error : 'Failed to save report');
      } else {
        if (markAiReviewed) setIsAiDraft(false);
        setStatusMsg(`आख्या संस्करण v${data.versionNumber} सफलतापूर्वक सुरक्षित किया गया।`);
        setChangeSummary('');
        const versionsRes = await fetch(`/api/cases/${caseData.id}/reports`);
        if (versionsRes.ok) {
          const vData = await versionsRes.json();
          setVersions(vData.versions ?? []);
        }
        onReportSaved();
      }
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!printRef.current) return;
    setExportingPdf(true);
    try {
      const safeName = caseData.case_number.replace(/[^a-zA-Z0-9_-]/g, '_');
      await downloadOfficialReportPdf(printRef.current, `${safeName}_UP_Police_Report.pdf`);
    } finally {
      setExportingPdf(false);
    }
  };

  const loadVersion = (v: ReportVersion) => {
    if (Array.isArray(v.content_sections) && v.content_sections.length > 0) {
      setSections(v.content_sections);
      setIsAiDraft(v.is_ai_draft);
      setStatusMsg(`संस्करण v${v.version_number} संपादक में लोड किया गया।`);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewMode('split')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
              previewMode === 'split' ? 'bg-[#0f2544] text-white border-[#0f2544]' : 'border-slate-300'
            }`}
          >
            Split View
          </button>
          <button
            type="button"
            onClick={() => setPreviewMode('edit')}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
              previewMode === 'edit' ? 'bg-[#0f2544] text-white border-[#0f2544]' : 'border-slate-300'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" /> Edit
          </button>
          <button
            type="button"
            onClick={() => setPreviewMode('preview')}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
              previewMode === 'preview' ? 'bg-[#0f2544] text-white border-[#0f2544]' : 'border-slate-300'
            }`}
          >
            <Eye className="w-3.5 h-3.5" /> A4 Preview
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={regenerateFromCaseData}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              <RefreshCw className="w-3.5 h-3.5" /> प्रकरण डेटा से पुनः बनाएँ
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveReport(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0f2544] hover:bg-[#16345f] text-white text-xs font-semibold"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'संस्करण सहेजें (Save Version)'}</span>
            </button>
          )}

          {canEdit && isAiDraft && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveReport(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>सत्यापित कर AI DRAFT चिह्न हटाएँ</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={exportingPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exportingPdf ? 'Generating PDF...' : 'Download PDF'}</span>
          </button>

          <a
            href={`/api/cases/${caseData.id}/reports/docx`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Download DOCX</span>
          </a>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print A4</span>
          </button>
        </div>
      </div>

      {isAiDraft && (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-900 no-print">
          <strong>DRAFT चेतावनी:</strong> इस आख्या में AI सहायक द्वारा तैयार अंश सम्मिलित हैं। अंतिम अनुमोदन से पूर्व अधिकारी द्वारा तथ्य एवं भाषा का सत्यापन आवश्यक है।
        </div>
      )}

      {statusMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 no-print">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 no-print">
          {errorMsg}
        </div>
      )}

      <div className={`grid gap-6 ${previewMode === 'split' ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1'}`}>
        {/* Manual Editor Column */}
        {previewMode !== 'preview' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4 no-print">
            <h3 className="text-sm font-bold text-[#0f2544]">हिन्दी आख्या संपादक (Manual Editor)</h3>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">सेवा में (Magistrate Addressed To)</label>
                <input
                  disabled={!canEdit}
                  value={magistrateTo}
                  onChange={(e) => setMagistrateTo(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">विषय (Subject)</label>
                <textarea
                  rows={2}
                  disabled={!canEdit}
                  value={subjectHi}
                  onChange={(e) => setSubjectHi(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">संदर्भ (Reference)</label>
                <input
                  disabled={!canEdit}
                  value={referenceHi}
                  onChange={(e) => setReferenceHi(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              {sections.map((sec, idx) => (
                <div key={sec.key} className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                  <input
                    disabled={!canEdit}
                    value={sec.heading_hi}
                    onChange={(e) =>
                      setSections((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, heading_hi: e.target.value } : x))
                      )
                    }
                    className="w-full px-2.5 py-1.5 font-bold text-[#0f2544] bg-white border border-slate-300 rounded"
                  />
                  <textarea
                    rows={4}
                    disabled={!canEdit}
                    value={sec.body_hi}
                    onChange={(e) =>
                      setSections((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, body_hi: e.target.value } : x))
                      )
                    }
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded leading-relaxed"
                  />
                </div>
              ))}

              {canEdit && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    संशोधन टिप्पणी (Version Change Summary)
                  </label>
                  <input
                    value={changeSummary}
                    onChange={(e) => setChangeSummary(e.target.value)}
                    placeholder="इस संस्करण में किये गये सुधार का संक्षिप्त विवरण..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Official Traditional A4 Document Preview */}
        {previewMode !== 'edit' && (
          <div className="space-y-4">
            <div className="bg-slate-200/70 p-4 rounded-xl overflow-x-auto print-only-container">
              <div
                ref={printRef}
                id="official-a4-report"
                className="mx-auto bg-white shadow-md border border-slate-300 print-only-container"
                style={{
                  width: '210mm',
                  minHeight: '297mm',
                  padding: '18mm 16mm',
                  color: '#000000',
                  backgroundColor: '#ffffff',
                }}
                dangerouslySetInnerHTML={{ __html: liveHtml }}
              />
            </div>

            {/* Report Version History */}
            {versions.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm no-print">
                <h4 className="text-xs font-bold text-[#0f2544] flex items-center gap-1.5 mb-2">
                  <History className="w-4 h-4" /> आख्या संस्करण इतिहास (Report Versions)
                </h4>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {versions.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between text-xs p-2 rounded bg-slate-50 border border-slate-200"
                    >
                      <div>
                        <span className="font-bold text-[#0f2544]">v{v.version_number}</span>
                        <span className="text-slate-600 ml-2">{v.change_summary || 'Saved version'}</span>
                        <span className="text-[11px] text-slate-400 ml-2">
                          ({new Date(v.created_at).toLocaleString()})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => loadVersion(v)}
                        className="px-2 py-0.5 rounded border border-slate-300 hover:bg-white text-[11px] font-medium"
                      >
                        Load
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
