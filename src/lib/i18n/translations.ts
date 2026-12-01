import type { LanguageCode } from '@/types/database';

export const UI_TEXT = {
  portalTitle: {
    hi: 'उत्तर प्रदेश पुलिस – धारा 133/152 एवं 145/164 आख्या प्रबन्धन पोर्टल',
    en: 'Uttar Pradesh Police – Section 133/152 & 145/164 Report Portal',
  },
  portalSubtitle: {
    hi: 'लोक न्यूसेंस एवं भूमि/जल विवाद जांच आख्या प्रणाली',
    en: 'Public Nuisance & Land/Water Dispute Inquiry Reporting System',
  },
  nav: {
    dashboard: { hi: 'डैशबोर्ड', en: 'Dashboard' },
    new133: { hi: 'नया धारा 133 / 152 प्रकरण', en: 'New Section 133 Report' },
    new145: { hi: 'नया धारा 145 / 164 प्रकरण', en: 'New Section 145 Report' },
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
    sec133Cases: { hi: 'धारा 133 / BNSS 152', en: 'Section 133 / BNSS 152' },
    sec145Cases: { hi: 'धारा 145 / BNSS 164', en: 'Section 145 / BNSS 164' },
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
