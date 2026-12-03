import type { LanguageCode } from '@/types/database';

export const UI_TEXT = {
  portalTitle: {
    hi: 'उत्तर प्रदेश पुलिस – दं०प्र०सं० 133/145 एवं भा०ना०सु०सं० 152/164 आख्या पोर्टल',
    en: 'Uttar Pradesh Police – CrPC 133/145 & BNSS 152/164 Report Portal',
  },
  portalSubtitle: {
    hi: 'लोक न्यूसेंस (दं०प्र०सं० 133 / भा०ना०सु०सं० 152) एवं भूमि-जल विवाद (दं०प्र०सं० 145 / भा०ना०सु०सं० 164) प्रणाली',
    en: 'Public Nuisance (CrPC 133 / BNSS 152) & Land-Water Dispute (CrPC 145 / BNSS 164) System',
  },
  nav: {
    dashboard: { hi: 'डैशबोर्ड', en: 'Dashboard' },
    new133: { hi: 'नया प्रकरण: दं०प्र०सं० 133 / भा०ना०सु०सं० 152', en: 'New CrPC 133 / BNSS 152 (Nuisance)' },
    new145: { hi: 'नया प्रकरण: दं०प्र०सं० 145 / भा०ना०सु०सं० 164', en: 'New CrPC 145 / BNSS 164 (Dispute)' },
    allCases: { hi: 'समस्त प्रकरण', en: 'All Cases' },
    pendingReports: { hi: 'लम्बित आख्याएँ', en: 'Pending Reports' },
    approvedReports: { hi: 'अनुमोदित आख्याएँ', en: 'Approved Reports' },
    reportGenerator: { hi: 'हिन्दी आख्या जनरेटर', en: 'Report Generator' },
    documents: { hi: 'अभिलेख एवं साक्ष्य', en: 'Documents' },
    statistics: { hi: 'सांख्यिकी एवं विश्लेषण', en: 'Statistics' },
    userManagement: { hi: 'उपयोगकर्ता प्रबन्धन', en: 'User Management' },
    settings: { hi: 'प्रणाली सेटिंग्स', en: 'Settings' },
    signOut: { hi: 'लॉग आउट', en: 'Sign Out' },
  },
  dashboard: {
    totalCases: { hi: 'कुल पंजीकृत प्रकरण', en: 'Total Registered Cases' },
    sec133Cases: { hi: 'दं०प्र०सं० 133 / भा०ना०सु०सं० 152 (लोक न्यूसेंस)', en: 'CrPC 133 / BNSS 152 (Public Nuisance)' },
    sec145Cases: { hi: 'दं०प्र०सं० 145 / भा०ना०सु०सं० 164 (भूमि/जल विवाद)', en: 'CrPC 145 / BNSS 164 (Land/Water Dispute)' },
    draftReports: { hi: 'प्रारूप (ड्राफ्ट) आख्या', en: 'Draft Reports' },
    pendingSho: { hi: 'थानाध्यक्ष स्तर पर लम्बित', en: 'Pending SHO Approval' },
    pendingCo: { hi: 'क्षेत्राधिकारी स्तर पर लम्बित', en: 'Pending CO Review' },
    approvedReports: { hi: 'अनुमोदित आख्याएँ', en: 'Approved Reports' },
    sentToMagistrate: { hi: 'मजिस्ट्रेट को प्रेषित', en: 'Sent to Magistrate' },
    returnedCorrection: { hi: 'संशोधन हेतु वापस', en: 'Returned for Correction' },
  },
  common: {
    save: { hi: 'सहेजें', en: 'Save' },
    saveNext: { hi: 'सहेजें एवं आगे बढ़ें', en: 'Save & Continue' },
    previous: { hi: 'पिछला चरण', en: 'Previous' },
    next: { hi: 'अगला चरण', en: 'Next' },
    search: { hi: 'खोजें', en: 'Search' },
    filter: { hi: 'फ़िल्टर', en: 'Filter' },
    reset: { hi: 'रीसेट', en: 'Reset' },
    loading: { hi: 'लोड हो रहा है...', en: 'Loading...' },
    verifyProvision: { hi: 'विधिक धारा सत्यापित करें', en: 'Verify Legal Provision' },
    verified: { hi: 'सत्यापित', en: 'Verified' },
    unverified: { hi: 'असत्यापित', en: 'Unverified' },
  },
} as const;

export function t(
  entry: { hi: string; en: string },
  lang: LanguageCode
): string {
  return entry[lang];
}
