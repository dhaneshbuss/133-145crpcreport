import type { CaseCategory, LegalProvision } from '@/types/database';

export const BNSS_EFFECTIVE_DATE = '2024-07-01';

export interface ProvisionMeta {
  code: LegalProvision;
  category: CaseCategory;
  actShortEn: string;
  actShortHi: string;
  badgeHi: string;
  badgeEn: string;
  sectionNumber: string;
  titleEn: string;
  titleHi: string;
  correspondingCode: LegalProvision;
  descriptionHi: string;
  descriptionEn: string;
}

export const LEGAL_PROVISIONS: Record<LegalProvision, ProvisionMeta> = {
  crpc_133: {
    code: 'crpc_133',
    category: 'public_nuisance',
    actShortEn: 'CrPC, 1973',
    actShortHi: 'दण्ड प्रक्रिया संहिता, 1973 (दं०प्र०सं०)',
    badgeHi: 'दं०प्र०सं० धारा 133',
    badgeEn: 'CrPC Sec. 133',
    sectionNumber: '133',
    titleEn: 'CrPC Section 133 – Conditional Order for Removal of Public Nuisance',
    titleHi: 'दं०प्र०सं० धारा 133 – लोक न्यूसेंस (सार्वजनिक बाधा) हटाने हेतु कार्यवाही',
    correspondingCode: 'bnss_152',
    descriptionHi:
      '01 जुलाई 2024 से पूर्व के प्रकरणों अथवा विधिक परिस्थितियों के अनुसार दं०प्र०सं० धारा 133 के अन्तर्गत लोक न्यूसेंस विषयक आख्या।',
    descriptionEn:
      'Applicable to public nuisance matters governed by CrPC (e.g. proceedings/causes prior to 01 July 2024 or specific legal saving clauses).',
  },
  bnss_152: {
    code: 'bnss_152',
    category: 'public_nuisance',
    actShortEn: 'BNSS, 2023',
    actShortHi: 'भारतीय नागरिक सुरक्षा संहिता, 2023 (भा०ना०सु०सं०)',
    badgeHi: 'भा०ना०सु०सं० धारा 152',
    badgeEn: 'BNSS Sec. 152',
    sectionNumber: '152',
    titleEn: 'BNSS Section 152 – Conditional Order for Removal of Public Nuisance',
    titleHi: 'भा०ना०सु०सं० धारा 152 – लोक न्यूसेंस (सार्वजनिक बाधा) हटाने हेतु कार्यवाही',
    correspondingCode: 'crpc_133',
    descriptionHi:
      '01 जुलाई 2024 से प्रभावी भारतीय नागरिक सुरक्षा संहिता, 2023 की धारा 152 (पूर्व दं०प्र०सं० धारा 133 के समतुल्य) के अन्तर्गत आख्या।',
    descriptionEn:
      'Current provision under BNSS, 2023 (effective 01 July 2024), corresponding to CrPC Section 133.',
  },
  crpc_145: {
    code: 'crpc_145',
    category: 'land_water_dispute',
    actShortEn: 'CrPC, 1973',
    actShortHi: 'दण्ड प्रक्रिया संहिता, 1973 (दं०प्र०सं०)',
    badgeHi: 'दं०प्र०सं० धारा 145',
    badgeEn: 'CrPC Sec. 145',
    sectionNumber: '145',
    titleEn: 'CrPC Section 145 – Dispute Concerning Land or Water Likely to Cause Breach of Peace',
    titleHi: 'दं०प्र०सं० धारा 145 – भूमि या जल से सम्बद्ध विवाद जिससे परिशांति भंग की आशंका हो',
    correspondingCode: 'bnss_164',
    descriptionHi:
      '01 जुलाई 2024 से पूर्व के प्रकरणों अथवा विधिक बचत उपबन्धों के अनुसार दं०प्र०सं० धारा 145 के अन्तर्गत वास्तविक कब्जा एवं शांति भंग विषयक आख्या।',
    descriptionEn:
      'Applicable to land/water possession & breach of peace disputes governed by CrPC (pre-BNSS or saved proceedings).',
  },
  bnss_164: {
    code: 'bnss_164',
    category: 'land_water_dispute',
    actShortEn: 'BNSS, 2023',
    actShortHi: 'भारतीय नागरिक सुरक्षा संहिता, 2023 (भा०ना०सु०सं०)',
    badgeHi: 'भा०ना०सु०सं० धारा 164',
    badgeEn: 'BNSS Sec. 164',
    sectionNumber: '164',
    titleEn: 'BNSS Section 164 – Dispute Concerning Land or Water Likely to Cause Breach of Peace',
    titleHi: 'भा०ना०सु०सं० धारा 164 – भूमि या जल से सम्बद्ध विवाद जिससे परिशांति भंग की आशंका हो',
    correspondingCode: 'crpc_145',
    descriptionHi:
      '01 जुलाई 2024 से प्रभावी भारतीय नागरिक सुरक्षा संहिता, 2023 की धारा 164 (पूर्व दं०प्र०सं० धारा 145 के समतुल्य) के अन्तर्गत वास्तविक कब्जा एवं शांति भंग विषयक आख्या।',
    descriptionEn:
      'Current provision under BNSS, 2023 (effective 01 July 2024), corresponding to CrPC Section 145.',
  },
};

/**
 * Advisory helper ONLY: suggests likely applicable law from complaint date,
 * while NEVER automatically converting an existing CrPC case into BNSS.
 */
export function getAdvisoryProvisionNote(
  selectedProvision: LegalProvision,
  complaintDate?: string
): { isAdvisoryMismatch: boolean; messageHi: string; messageEn: string } {
  if (!complaintDate) {
    return { isAdvisoryMismatch: false, messageHi: '', messageEn: '' };
  }
  const isPostBnss = complaintDate >= BNSS_EFFECTIVE_DATE;
  const isBnssProvision = selectedProvision === 'bnss_152' || selectedProvision === 'bnss_164';

  if (isPostBnss && !isBnssProvision) {
    return {
      isAdvisoryMismatch: true,
      messageHi:
        'सूचना: प्रार्थना पत्र दिनांक 01/07/2024 के पश्चात् का है। यदि यह पूर्व लम्बित वाद से सम्बन्धित है तो कृपया कारण अंकित कर अधिकृत अधिकारी से सत्यापित कराएँ।',
      messageEn:
        'Advisory: Complaint date is on/after 01-07-2024 (BNSS effective date). If CrPC is intentionally retained due to prior pending proceedings, record rationale and verify.',
    };
  }

  if (!isPostBnss && isBnssProvision) {
    return {
      isAdvisoryMismatch: true,
      messageHi:
        'सूचना: प्रार्थना पत्र दिनांक 01/07/2024 से पूर्व का है। पुराने प्रकरण को स्वतः BNSS में परिवर्तित न करें; विधिक औचित्य दर्ज कर अधिकारी द्वारा सत्यापित कराएँ।',
      messageEn:
        'Advisory: Complaint date is before 01-07-2024. Do not automatically convert old CrPC matters to BNSS unless legally justified and verified by an authorized officer.',
    };
  }

  return { isAdvisoryMismatch: false, messageHi: '', messageEn: '' };
}

export const NUISANCE_CATEGORIES = [
  { id: 'public_road_obstruction', labelEn: 'Public road obstruction', labelHi: 'सार्वजनिक सड़क / मार्ग अवरोध' },
  { id: 'illegal_encroachment_public_land', labelEn: 'Illegal encroachment on public land', labelHi: 'सार्वजनिक / ग्राम समाज की भूमि पर अवैध अतिक्रमण' },
  { id: 'public_pathway_obstruction', labelEn: 'Obstruction in public pathway', labelHi: 'आम रास्ते / चकरोड / पगडण्डी में अवरोध' },
  { id: 'drainage_water_obstruction', labelEn: 'Drainage / water flow obstruction', labelHi: 'नाली / जल निकासी / जल प्रवाह में अवरोध' },
  { id: 'public_health_hazard', labelEn: 'Public health hazard', labelHi: 'जन स्वास्थ्य के लिए संकट / गन्दगी / प्रदूषण' },
  { id: 'dangerous_building_structure', labelEn: 'Dangerous building / structure', labelHi: 'जर्जर / खतरनाक भवन अथवा संरचना' },
  { id: 'dangerous_tree', labelEn: 'Dangerous tree', labelHi: 'खतरनाक / गिरने की स्थिति वाला वृक्ष' },
  { id: 'dangerous_animal', labelEn: 'Dangerous animal', labelHi: 'खतरनाक / हिंसक पशु' },
  { id: 'public_water_source_obstruction', labelEn: 'Public water source obstruction', labelHi: 'सार्वजनिक जल स्रोत / तालाब / कुआँ अवरोध' },
  { id: 'other_public_nuisance', labelEn: 'Other public nuisance', labelHi: 'अन्य सार्वजनिक न्यूसेंस / बाधा' },
] as const;

export const DISPUTE_CATEGORIES = [
  { id: 'land_possession_dispute', labelEn: 'Land possession dispute', labelHi: 'भूमि के वास्तविक कब्जे का विवाद' },
  { id: 'boundary_dispute', labelEn: 'Boundary dispute', labelHi: 'मेड़ / सीमांकन सम्बन्धी विवाद' },
  { id: 'agricultural_land_dispute', labelEn: 'Agricultural land dispute', labelHi: 'कृषि भूमि सम्बन्धी विवाद' },
  { id: 'crop_dispute', labelEn: 'Dispute regarding crops', labelHi: 'फसल की बुवाई / कटाई सम्बन्धी विवाद' },
  { id: 'house_building_dispute', labelEn: 'Dispute regarding house / building', labelHi: 'मकान / भवन / सहन सम्बन्धी विवाद' },
  { id: 'pathway_dispute', labelEn: 'Dispute regarding pathway', labelHi: 'रास्ता / निकास सम्बन्धी विवाद' },
  { id: 'water_source_dispute', labelEn: 'Dispute regarding water source', labelHi: 'जल स्रोत / तालाब / कूप सम्बन्धी विवाद' },
  { id: 'irrigation_dispute', labelEn: 'Dispute regarding irrigation', labelHi: 'सिंचाई / नाली / बम्बा सम्बन्धी विवाद' },
  { id: 'other_land_dispute', labelEn: 'Other land-related dispute', labelHi: 'अन्य भूमि / जल सम्बन्धी विवाद' },
] as const;

export const EVIDENCE_CATEGORIES = [
  { id: 'site_photo', labelEn: 'Site Photographs', labelHi: 'घटनास्थल / मौका मुआयना छायाचित्र' },
  { id: 'video', labelEn: 'Video Recording', labelHi: 'वीडियो रिकॉर्डिंग' },
  { id: 'site_map', labelEn: 'Site Map (Nazri Naksha)', labelHi: 'नजरी नक्शा / स्थल मानचित्र' },
  { id: 'revenue_record', labelEn: 'Revenue Records (Khatauni / Khasra)', labelHi: 'राजस्व अभिलेख (खसरा / खतौनी / सजरा)' },
  { id: 'complaint_copy', labelEn: 'Complaint / Application Copy', labelHi: 'प्रार्थना पत्र की प्रति' },
  { id: 'court_order', labelEn: 'Previous Court / SDM Order', labelHi: 'पूर्व न्यायालय / एस.डी.एम. आदेश' },
  { id: 'other_document', labelEn: 'Other Relevant Document', labelHi: 'अन्य सुसंगत अभिलेख' },
] as const;
