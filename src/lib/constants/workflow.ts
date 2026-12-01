import type { UserRole, WorkflowStatus } from '@/types/database';

export interface WorkflowStatusMeta {
  code: WorkflowStatus;
  labelEn: string;
  labelHi: string;
  badgeColor: string;
  order: number;
}

export const WORKFLOW_STATUSES: Record<WorkflowStatus, WorkflowStatusMeta> = {
  new_case: {
    code: 'new_case',
    labelEn: 'New Case',
    labelHi: 'नवीन प्रकरण',
    badgeColor: 'bg-slate-100 text-slate-800 border-slate-300',
    order: 1,
  },
  draft: {
    code: 'draft',
    labelEn: 'Draft',
    labelHi: 'प्रारूप (ड्राफ्ट)',
    badgeColor: 'bg-zinc-100 text-zinc-800 border-zinc-300',
    order: 2,
  },
  inquiry_in_progress: {
    code: 'inquiry_in_progress',
    labelEn: 'Inquiry in Progress',
    labelHi: 'जांच प्रचलित',
    badgeColor: 'bg-blue-50 text-blue-800 border-blue-200',
    order: 3,
  },
  report_prepared: {
    code: 'report_prepared',
    labelEn: 'Report Prepared',
    labelHi: 'आख्या तैयार',
    badgeColor: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    order: 4,
  },
  submitted_to_sho: {
    code: 'submitted_to_sho',
    labelEn: 'Submitted to SHO',
    labelHi: 'प्रभारी निरीक्षक के समक्ष प्रस्तुत',
    badgeColor: 'bg-amber-50 text-amber-800 border-amber-200',
    order: 5,
  },
  sho_verified: {
    code: 'sho_verified',
    labelEn: 'SHO Verified',
    labelHi: 'थानाध्यक्ष द्वारा सत्यापित',
    badgeColor: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    order: 6,
  },
  co_reviewed: {
    code: 'co_reviewed',
    labelEn: 'CO Reviewed',
    labelHi: 'क्षेत्राधिकारी द्वारा समीक्षित',
    badgeColor: 'bg-teal-50 text-teal-800 border-teal-200',
    order: 7,
  },
  forwarded_to_magistrate: {
    code: 'forwarded_to_magistrate',
    labelEn: 'Forwarded to Competent Magistrate',
    labelHi: 'सक्षम मजिस्ट्रेट को प्रेषित',
    badgeColor: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    order: 8,
  },
  final_record: {
    code: 'final_record',
    labelEn: 'Final Record',
    labelHi: 'अंतिम अभिलेख',
    badgeColor: 'bg-green-100 text-green-900 border-green-300',
    order: 9,
  },
  returned_for_correction: {
    code: 'returned_for_correction',
    labelEn: 'Returned for Correction',
    labelHi: 'संशोधन हेतु वापस',
    badgeColor: 'bg-rose-50 text-rose-800 border-rose-200',
    order: 99,
  },
  rejected_closed: {
    code: 'rejected_closed',
    labelEn: 'Closed / Rejected',
    labelHi: 'निस्तारित / अस्वीकृत',
    badgeColor: 'bg-neutral-200 text-neutral-800 border-neutral-300',
    order: 100,
  },
};

export interface WorkflowTransitionRule {
  from: WorkflowStatus[];
  to: WorkflowStatus;
  allowedRoles: UserRole[];
  actionType: string;
  labelEn: string;
  labelHi: string;
  requiresRemarks: boolean;
}

export const WORKFLOW_TRANSITIONS: WorkflowTransitionRule[] = [
  {
    from: ['new_case'],
    to: 'draft',
    allowedRoles: ['operator', 'io_si', 'sho', 'admin'],
    actionType: 'save_draft',
    labelEn: 'Move to Draft',
    labelHi: 'प्रारूप में सहेजें',
    requiresRemarks: false,
  },
  {
    from: ['new_case', 'draft', 'returned_for_correction'],
    to: 'inquiry_in_progress',
    allowedRoles: ['operator', 'io_si', 'sho', 'admin'],
    actionType: 'start_inquiry',
    labelEn: 'Mark Inquiry in Progress',
    labelHi: 'जांच प्रारम्भ अंकित करें',
    requiresRemarks: false,
  },
  {
    from: ['new_case', 'draft', 'inquiry_in_progress', 'returned_for_correction'],
    to: 'report_prepared',
    allowedRoles: ['operator', 'io_si', 'sho', 'admin'],
    actionType: 'prepare_report',
    labelEn: 'Mark Report Prepared',
    labelHi: 'आख्या तैयार अंकित करें',
    requiresRemarks: false,
  },
  {
    from: ['draft', 'inquiry_in_progress', 'report_prepared', 'returned_for_correction'],
    to: 'submitted_to_sho',
    allowedRoles: ['operator', 'io_si', 'sho', 'admin'],
    actionType: 'submit_to_sho',
    labelEn: 'Submit to SHO',
    labelHi: 'प्रभारी निरीक्षक को प्रस्तुत करें',
    requiresRemarks: false,
  },
  {
    from: ['submitted_to_sho', 'report_prepared', 'returned_for_correction'],
    to: 'sho_verified',
    allowedRoles: ['sho', 'admin'],
    actionType: 'sho_verify',
    labelEn: 'SHO Verify & Approve',
    labelHi: 'थानाध्यक्ष द्वारा सत्यापन व अनुमोदन',
    requiresRemarks: false,
  },
  {
    from: ['submitted_to_sho', 'sho_verified'],
    to: 'returned_for_correction',
    allowedRoles: ['sho', 'co', 'sp', 'admin'],
    actionType: 'return_for_correction',
    labelEn: 'Return for Correction',
    labelHi: 'संशोधन हेतु वापस भेजें',
    requiresRemarks: true,
  },
  {
    from: ['sho_verified'],
    to: 'co_reviewed',
    allowedRoles: ['co', 'admin'],
    actionType: 'co_review',
    labelEn: 'CO Review & Forward',
    labelHi: 'क्षेत्राधिकारी द्वारा समीक्षा एवं अग्रसारण',
    requiresRemarks: false,
  },
  {
    from: ['co_reviewed', 'sho_verified'],
    to: 'forwarded_to_magistrate',
    allowedRoles: ['co', 'sho', 'admin'],
    actionType: 'forward_to_magistrate',
    labelEn: 'Forward to Competent Magistrate',
    labelHi: 'सक्षम मजिस्ट्रेट (एस.डी.एम.) को प्रेषित करें',
    requiresRemarks: false,
  },
  {
    from: ['forwarded_to_magistrate'],
    to: 'final_record',
    allowedRoles: ['sho', 'co', 'sp', 'admin'],
    actionType: 'archive_final_record',
    labelEn: 'Lock as Final Record',
    labelHi: 'अंतिम अभिलेख के रूप में सुरक्षित करें',
    requiresRemarks: false,
  },
  {
    from: ['new_case', 'draft', 'inquiry_in_progress', 'report_prepared', 'submitted_to_sho', 'sho_verified', 'co_reviewed'],
    to: 'rejected_closed',
    allowedRoles: ['sho', 'co', 'sp', 'admin'],
    actionType: 'reject_or_close',
    labelEn: 'Record Closure / Rejection',
    labelHi: 'प्रकरण निस्तारण / अस्वीकृत दर्ज करें',
    requiresRemarks: true,
  },
  {
    from: ['forwarded_to_magistrate', 'final_record', 'rejected_closed'],
    to: 'inquiry_in_progress',
    allowedRoles: ['sho', 'co', 'sp', 'admin'],
    actionType: 'reopen_authorized',
    labelEn: 'Reopen with Authorization',
    labelHi: 'अधिकृत अनुमति से पुनः खोलें',
    requiresRemarks: true,
  },
];

export function getAllowedTransitions(currentStatus: WorkflowStatus, role: UserRole): WorkflowTransitionRule[] {
  return WORKFLOW_TRANSITIONS.filter(
    (rule) => rule.from.includes(currentStatus) && rule.allowedRoles.includes(role)
  );
}

export function canTransitionStatus(
  currentStatus: WorkflowStatus,
  targetStatus: WorkflowStatus,
  role: UserRole
): WorkflowTransitionRule | null {
  return (
    WORKFLOW_TRANSITIONS.find(
      (rule) =>
        rule.from.includes(currentStatus) &&
        rule.to === targetStatus &&
        rule.allowedRoles.includes(role)
    ) ?? null
  );
}

export const ROLE_LABELS: Record<UserRole, { en: string; hi: string }> = {
  operator: { en: 'Police Station Computer Operator', hi: 'थाना कम्प्यूटर ऑपरेटर' },
  io_si: { en: 'Investigating Officer / Sub Inspector', hi: 'जांच अधिकारी / उप निरीक्षक' },
  sho: { en: 'SHO / Station House Officer', hi: 'प्रभारी निरीक्षक / थानाध्यक्ष' },
  co: { en: 'CO / Circle Officer', hi: 'क्षेत्राधिकारी (सी.ओ.)' },
  sp: { en: 'SP / Superintendent of Police', hi: 'पुलिस अधीक्षक (एस.पी.)' },
  admin: { en: 'System Administrator', hi: 'प्रणाली प्रशासक' },
};
