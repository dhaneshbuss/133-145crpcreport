import { DISPUTE_CATEGORIES, LEGAL_PROVISIONS, NUISANCE_CATEGORIES } from '@/lib/constants/legal';
import type { CaseRecord, ReportSectionBlock } from '@/types/database';

function clean(val?: string | null): string {
  return (val ?? '').trim();
}

function formatDateHi(dateStr?: string | null): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function mapNuisanceLabels(ids: string[]): string[] {
  return ids.map((id) => {
    const found = NUISANCE_CATEGORIES.find((c) => c.id === id);
    return found ? found.labelHi : id;
  });
}

function mapDisputeLabels(ids: string[]): string[] {
  return ids.map((id) => {
    const found = DISPUTE_CATEGORIES.find((c) => c.id === id);
    return found ? found.labelHi : id;
  });
}

function formatPartyListHi(
  parties: Array<{
    name: string;
    father_or_husband_name?: string | null;
    father_name?: string | null;
    age?: number | null;
    address: string;
    mobile?: string | null;
    occupation?: string | null;
    nature_of_involvement?: string | null;
  }>,
  roleLabel: string
): string {
  if (!parties.length) return `${roleLabel} का विवरण अभिलेख में अंकित नहीं है।`;
  return parties
    .map((p, idx) => {
      const parts: string[] = [`${idx + 1}. श्री/श्रीमती ${clean(p.name)}`];
      const guardian = clean(p.father_or_husband_name ?? p.father_name);
      if (guardian) parts.push(`पिता/पति का नाम: ${guardian}`);
      if (typeof p.age === 'number' && p.age > 0) parts.push(`उम्र लगभग ${p.age} वर्ष`);
      if (clean(p.occupation)) parts.push(`व्यवसाय: ${clean(p.occupation)}`);
      if (clean(p.address)) parts.push(`निवासी: ${clean(p.address)}`);
      if (clean(p.mobile)) parts.push(`मोबाइल: ${clean(p.mobile)}`);
      if (clean(p.nature_of_involvement)) parts.push(`भूमिका/विवरण: ${clean(p.nature_of_involvement)}`);
      return parts.join(', ');
    })
    .join('\n');
}

function formatEvidenceListHi(caseData: CaseRecord): string {
  const files = (caseData.evidence_files ?? []).filter((f) => !f.is_deleted);
  if (!files.length) {
    return 'प्रकरण में वर्तमान स्तर तक कोई पृथक डिजिटल संलग्नक अपलोड नहीं किया गया है।';
  }
  const catMap: Record<string, string> = {
    site_photo: 'घटनास्थल छायाचित्र',
    video: 'वीडियो साक्ष्य',
    site_map: 'नजरी नक्शा',
    revenue_record: 'राजस्व अभिलेख',
    complaint_copy: 'प्रार्थना पत्र की प्रति',
    court_order: 'न्यायालय/एस.डी.एम. आदेश',
    other_document: 'अन्य सुसंगत अभिलेख',
  };
  return files
    .map(
      (f, idx) =>
        `${idx + 1}. ${catMap[f.evidence_category] ?? 'अभिलेख'} — ${clean(f.original_file_name)}${
          clean(f.description) ? ` (${clean(f.description)})` : ''
        }`
    )
    .join('\n');
}

function formatStatementsHi(caseData: CaseRecord): string {
  const statements = caseData.witness_statements ?? [];
  const witnesses = caseData.witness_details ?? [];

  const roleMap: Record<string, string> = {
    complainant: 'शिकायतकर्ता',
    first_party: 'प्रथम पक्ष',
    opposite_party: 'विपक्षी',
    second_party: 'द्वितीय पक्ष',
    witness: 'गवाह',
    nearby_resident: 'निकटस्थ निवासी',
  };

  const blocks: string[] = [];
  if (witnesses.length) {
    blocks.push(
      'साक्षीगण विवरण:\n' +
        witnesses
          .map((w, i) => {
            const items = [`${i + 1}. ${clean(w.name)}`];
            if (clean(w.father_or_husband_name)) items.push(`पुत्र/पत्नी ${clean(w.father_or_husband_name)}`);
            if (clean(w.address)) items.push(`निवासी ${clean(w.address)}`);
            if (w.present_at_spot_inspection) items.push('(मौका मुआयना के समय उपस्थित)');
            return items.join(', ');
          })
          .join('\n')
    );
  }

  if (statements.length) {
    blocks.push(
      'अंकित बयान:\n' +
        statements
          .map((s, idx) => {
            const dt = s.statement_date ? ` (दिनांक ${formatDateHi(s.statement_date)})` : '';
            return `${idx + 1}. ${clean(s.speaker_name)} [${roleMap[s.speaker_role] ?? 'पक्षकार'}]${dt}: "${clean(
              s.statement_text_hi
            )}"`;
          })
          .join('\n\n')
    );
  }

  if (!blocks.length) {
    return 'जांच के क्रम में अभी तक कोई औपचारिक बयान अभिलेखबद्ध नहीं किया गया है।';
  }
  return blocks.join('\n\n');
}

export interface GeneratedHindiDraft {
  reportTitle: string;
  magistrateAddressedTo: string;
  subjectHi: string;
  referenceHi: string;
  sections: ReportSectionBlock[];
  contentHtml: string;
  contentMarkdown: string;
}

export function generateFormalHindiReport(caseData: CaseRecord): GeneratedHindiDraft {
  const provision = LEGAL_PROVISIONS[caseData.applicable_provision];
  const districtHi = clean(caseData.district?.name_hi) || clean(caseData.district?.name_en) || '________';
  const psHi = clean(caseData.police_station?.name_hi) || clean(caseData.police_station?.name_en) || '________';
  const magistrate =
    clean(caseData.magistrate_court_name) || 'उप जिला मजिस्ट्रेट / सक्षम कार्यपालक मजिस्ट्रेट महोदय';

  const complainants = caseData.complainants ?? [];
  const oppositeParties = caseData.opposite_parties ?? [];
  const property = caseData.disputed_property ?? null;
  const inspection = caseData.spot_inspections?.[0] ?? null;
  const findings = caseData.police_findings ?? null;

  const firstComplainant = complainants[0]?.name ? `श्री/श्रीमती ${clean(complainants[0].name)}` : 'शिकायतकर्ता';
  const firstOpposite = oppositeParties[0]?.name ? `श्री/श्रीमती ${clean(oppositeParties[0].name)}` : 'विपक्षीगण';

  const referenceHi = `प्रार्थना पत्र संख्या ${clean(caseData.complaint_number)} दिनांक ${formatDateHi(
    caseData.complaint_date
  )}, जी०डी० प्रविष्टि संख्या ${clean(caseData.gd_entry_number)}${
    caseData.gd_entry_date ? ` दिनांक ${formatDateHi(caseData.gd_entry_date)}` : ''
  }, प्रकरण संख्या ${clean(caseData.case_number)}`;

  let sections: ReportSectionBlock[] = [];
  let subjectHi = '';
  let reportTitle = '';

  if (caseData.case_category === 'public_nuisance') {
    reportTitle = `${provision.actShortHi} धारा ${provision.sectionNumber} – लोक न्यूसेंस जांच आख्या`;
    subjectHi = `${provision.actShortHi} की धारा ${provision.sectionNumber} के अन्तर्गत लोक न्यूसेंस / सार्वजनिक बाधा विषयक पुलिस जांच आख्या (${firstComplainant} बनाम ${firstOpposite})।`;

    const nuisanceList = mapNuisanceLabels(caseData.nuisance_categories ?? []);
    const locationParts = [
      clean(inspection?.exact_location),
      clean(inspection?.village_mohalla ?? property?.village_mohalla)
        ? `ग्राम/मोहल्ला ${clean(inspection?.village_mohalla ?? property?.village_mohalla)}`
        : '',
      clean(inspection?.gram_panchayat ?? property?.gram_panchayat)
        ? `ग्राम पंचायत ${clean(inspection?.gram_panchayat ?? property?.gram_panchayat)}`
        : '',
      clean(inspection?.tehsil ?? property?.tehsil)
        ? `तहसील ${clean(inspection?.tehsil ?? property?.tehsil)}`
        : '',
    ].filter(Boolean);

    const introPara = [
      `महोदय, सादर अवगत कराना है कि प्रार्थना पत्र संख्या ${clean(caseData.complaint_number)} दिनांक ${formatDateHi(
        caseData.complaint_date
      )} की जांच के क्रम में थाना ${psHi}, जनपद ${districtHi} पर जी०डी० संख्या ${clean(
        caseData.gd_entry_number
      )} अंकित कर जांच ${clean(caseData.reporting_officer_name)} (${clean(
        caseData.reporting_officer_designation
      )}) द्वारा सम्पादित की गई।`,
      caseData.inquiry_date
        ? `प्रकरण की स्थलीय एवं अभिलेखीय जांच दिनांक ${formatDateHi(caseData.inquiry_date)} को की गई।`
        : '',
      caseData.provision_rationale
        ? `प्रयोज्य विधिक उपबन्ध (${provision.actShortHi} धारा ${provision.sectionNumber}) का आधार: ${clean(
            caseData.provision_rationale
          )}।`
        : '',
    ]
      .filter(Boolean)
      .join(' ');

    const factsLines = [
      'शिकायतकर्ता पक्ष का विवरण:\n' + formatPartyListHi(complainants, 'शिकायतकर्ता'),
      'विपक्षी पक्ष का विवरण:\n' + formatPartyListHi(oppositeParties, 'विपक्षी'),
      clean(caseData.summary_hi) ? `प्रकरण का संक्षिप्त तथ्य: ${clean(caseData.summary_hi)}` : '',
    ].filter(Boolean);

    const nuisanceLines = [
      nuisanceList.length
        ? `चिह्नित लोक न्यूसेंस / बाधा की श्रेणियाँ: ${nuisanceList.join(', ')}।`
        : 'लोक न्यूसेंस श्रेणी का चयन फॉर्म में अंकित नहीं किया गया है।',
      clean(findings?.nature_and_extent_of_nuisance)
        ? `न्यूसेंस का स्वरूप एवं विस्तार: ${clean(findings?.nature_and_extent_of_nuisance)}`
        : '',
      clean(findings?.impact_on_public)
        ? `आम जनमानस पर प्रभाव: ${clean(findings?.impact_on_public)}`
        : '',
      findings
        ? `सार्वजनिक अधिकार / सार्वजनिक स्थल की संलिप्तता: ${
            findings.public_right_involved ? 'हाँ, सार्वजनिक स्थल/अधिकार प्रभावित होना पाया गया।' : 'जांच में स्पष्ट रूप से सार्वजनिक अधिकार प्रमाणित नहीं हुआ।'
          }`
        : '',
    ].filter(Boolean);

    const spotLines = [
      locationParts.length ? `स्थल का विवरण: ${locationParts.join(', ')}।` : '',
      inspection?.inspection_datetime
        ? `निरीक्षण तिथि एवं समय: ${formatDateHi(inspection.inspection_datetime)}।`
        : '',
      clean(inspection?.nature_of_land_or_place)
        ? `भूमि/स्थल का स्वरूप: ${clean(inspection?.nature_of_land_or_place)}।`
        : '',
      clean(inspection?.obstruction_or_nuisance_details)
        ? `मौके पर पाये गये अवरोध/न्यूसेंस का विवरण: ${clean(inspection?.obstruction_or_nuisance_details)}`
        : '',
      clean(inspection?.approximate_dimensions)
        ? `अनुमानित माप/क्षेत्रफल: ${clean(inspection?.approximate_dimensions)}।`
        : '',
      clean(inspection?.effect_on_general_public)
        ? `जनसाधारण के आवागमन/स्वास्थ्य पर प्रभाव: ${clean(inspection?.effect_on_general_public)}`
        : '',
      typeof inspection?.affected_persons_count === 'number'
        ? `प्रभावित व्यक्तियों की अनुमानित संख्या: लगभग ${inspection.affected_persons_count} व्यक्ति।`
        : '',
      inspection
        ? `क्या अवरोध/न्यूसेंस वर्तमान में निरन्तर जारी है: ${inspection.is_nuisance_continuing ? 'हाँ' : 'नहीं'}।`
        : '',
      inspection
        ? `क्या तत्काल निरोधात्मक कार्रवाई आवश्यक प्रतीत होती है: ${
            inspection.immediate_preventive_action_needed ? 'हाँ' : 'नहीं'
          }।`
        : '',
    ].filter(Boolean);

    const findingsLines = [
      clean(findings?.facts_verified)
        ? `जांच के दौरान सत्यापित तथ्य:\n${clean(findings?.facts_verified)}`
        : '',
      clean(findings?.statements_recorded_summary)
        ? `बयानों का सारांश:\n${clean(findings?.statements_recorded_summary)}`
        : '',
      findings
        ? `उपलब्ध साक्ष्यों से शिकायत की पुष्टि: ${
            findings.complaint_supported_by_evidence
              ? 'उपलब्ध मौखिक एवं अभिलेखीय साक्ष्यों से तथ्यों की पुष्टि होती है।'
              : 'उपलब्ध साक्ष्यों से आरोप की पूर्ण पुष्टि नहीं हो सकी।'
          }`
        : '',
      clean(findings?.preventive_action_taken)
        ? `पुलिस द्वारा की गई त्वरित/निरोधात्मक कार्रवाई: ${clean(findings?.preventive_action_taken)}`
        : '',
    ].filter(Boolean);

    const recommendationLines = [
      clean(findings?.recommendation_with_reasons)
        ? clean(findings?.recommendation_with_reasons)
        : `उपर्युक्त स्थलीय जांच, पक्षकारों व गवाहों के बयान तथा उपलब्ध साक्ष्यों के आधार पर प्रकरण की तथ्यात्मक आख्या ${provision.actShortHi} की धारा ${provision.sectionNumber} के अन्तर्गत अग्रिम विधिक विचारण एवं यथोचित आदेश पारित किये जाने हेतु सक्षम मजिस्ट्रेट महोदय की सेवा में सादर प्रेषित है।`,
      'नोट: यह पुलिस जांच आख्या मात्र तथ्यात्मक स्थिति को प्रस्तुत करती है; किसी भी पक्ष के विधिक दायित्व अथवा दोषसिद्धि का अंतिम निर्धारण माननीय सक्षम मजिस्ट्रेट के क्षेत्राधिकार में निहित है।',
    ];

    sections = [
      { key: 'intro', heading_hi: '1. संदर्भ एवं प्रारम्भिक विवरण', body_hi: introPara },
      { key: 'facts', heading_hi: '2. प्रकरण के तथ्य एवं पक्षकारों का विवरण', body_hi: factsLines.join('\n\n') },
      { key: 'nuisance', heading_hi: '3. लोक न्यूसेंस / सार्वजनिक बाधा का स्वरूप', body_hi: nuisanceLines.join('\n') },
      {
        key: 'spot_inspection',
        heading_hi: '4. मौका मुआयना / स्थलीय निरीक्षण का विवरण',
        body_hi: spotLines.length ? spotLines.join('\n') : 'मौका मुआयना का विवरण अभी अंकित नहीं किया गया है।',
      },
      { key: 'statements', heading_hi: '5. गवाहों एवं पक्षकारों के बयान', body_hi: formatStatementsHi(caseData) },
      { key: 'evidence', heading_hi: '6. संकलित साक्ष्य एवं संलग्न अभिलेख', body_hi: formatEvidenceListHi(caseData) },
      {
        key: 'findings',
        heading_hi: '7. जांच के निष्कर्ष',
        body_hi: findingsLines.length ? findingsLines.join('\n\n') : 'जांच निष्कर्ष का विवरण अभी अंकित नहीं किया गया है।',
      },
      {
        key: 'recommendation',
        heading_hi: '8. तर्कसंगत पुलिस अभिमत एवं मजिस्ट्रेट के समक्ष संस्तुति',
        body_hi: recommendationLines.join('\n\n'),
      },
    ];
  } else {
    // Section 145 / BNSS 164 - Exact 11 Required Hindi Headings
    reportTitle = `${provision.actShortHi} धारा ${provision.sectionNumber} – भूमि / जल विवाद एवं शांति भंग जांच आख्या`;
    subjectHi = `${provision.actShortHi} की धारा ${provision.sectionNumber} के अन्तर्गत अचल सम्पत्ति/भूमि/जल के वास्तविक भौतिक कब्जे एवं परिशांति भंग की आशंका विषयक पुलिस आख्या (${firstComplainant} बनाम ${firstOpposite})।`;

    const disputeList = mapDisputeLabels(caseData.dispute_categories ?? []);
    const history = caseData.dispute_history ?? {};
    const possession = caseData.actual_possession_details ?? {};
    const breach = caseData.breach_of_peace_assessment ?? {};

    const sec1 = [
      `महोदय, सादर अवगत कराना है कि प्रार्थना पत्र संख्या ${clean(caseData.complaint_number)} दिनांक ${formatDateHi(
        caseData.complaint_date
      )} की जांच के क्रम में थाना ${psHi}, जनपद ${districtHi} की जी०डी० प्रविष्टि संख्या ${clean(
        caseData.gd_entry_number
      )}${
        caseData.gd_entry_date ? ` दिनांक ${formatDateHi(caseData.gd_entry_date)}` : ''
      } के अनुसार मौके पर जाकर पक्षकारों एवं स्वतंत्र गवाहों से पूछताछ की गई तथा उपलब्ध अभिलेखों एवं भौतिक स्थिति का अवलोकन किया गया।`,
      caseData.inquiry_date ? `जांच दिनांक: ${formatDateHi(caseData.inquiry_date)}।` : '',
      `जांच अधिकारी: ${clean(caseData.reporting_officer_name)}, ${clean(caseData.reporting_officer_designation)}।`,
      caseData.provision_rationale
        ? `प्रयोज्य विधिक धारा (${provision.actShortHi} धारा ${provision.sectionNumber}) का आधार: ${clean(
            caseData.provision_rationale
          )}।`
        : '',
    ]
      .filter(Boolean)
      .join(' ');

    const sec2 = [
      'प्रथम पक्ष (शिकायतकर्ता पक्ष):\n' + formatPartyListHi(complainants, 'प्रथम पक्ष'),
      'द्वितीय पक्ष (विपक्षी / अन्य हितबद्ध पक्ष):\n' + formatPartyListHi(oppositeParties, 'द्वितीय पक्ष'),
    ].join('\n\n');

    const propLines = property
      ? [
          clean(property.village_mohalla) ? `ग्राम / मोहल्ला: ${clean(property.village_mohalla)}` : '',
          clean(property.gram_panchayat) ? `ग्राम पंचायत: ${clean(property.gram_panchayat)}` : '',
          clean(property.tehsil) ? `तहसील: ${clean(property.tehsil)}` : '',
          clean(property.khasra_number) ? `खसरा संख्या: ${clean(property.khasra_number)}` : '',
          clean(property.khata_number) ? `खाता संख्या: ${clean(property.khata_number)}` : '',
          clean(property.gata_number) ? `गाटा संख्या: ${clean(property.gata_number)}` : '',
          clean(property.total_area) ? `कुल रकबा / क्षेत्रफल: ${clean(property.total_area)}` : '',
          clean(property.nature_of_land) ? `भूमि का स्वरूप: ${clean(property.nature_of_land)}` : '',
          clean(property.land_classification) ? `भूमि वर्गीकरण: ${clean(property.land_classification)}` : '',
          [
            clean(property.boundary_north) ? `उत्तर: ${clean(property.boundary_north)}` : '',
            clean(property.boundary_south) ? `दक्षिण: ${clean(property.boundary_south)}` : '',
            clean(property.boundary_east) ? `पूर्व: ${clean(property.boundary_east)}` : '',
            clean(property.boundary_west) ? `पश्चिम: ${clean(property.boundary_west)}` : '',
          ]
            .filter(Boolean)
            .join(', ')
            ? `चौहद्दी: ${[
                clean(property.boundary_north) ? `उत्तर: ${clean(property.boundary_north)}` : '',
                clean(property.boundary_south) ? `दक्षिण: ${clean(property.boundary_south)}` : '',
                clean(property.boundary_east) ? `पूर्व: ${clean(property.boundary_east)}` : '',
                clean(property.boundary_west) ? `पश्चिम: ${clean(property.boundary_west)}` : '',
              ]
                .filter(Boolean)
                .join(', ')}`
            : '',
          clean(property.adjacent_property_details)
            ? `समीपवर्ती सम्पत्ति का विवरण: ${clean(property.adjacent_property_details)}`
            : '',
          `विवादित स्थल पर निर्माण की स्थिति: ${
            property.construction_exists
              ? `निर्माण मौजूद है${clean(property.construction_details) ? ` (${clean(property.construction_details)})` : ''}`
              : 'कोई स्थायी निर्माण अंकित नहीं'
          }`,
        ].filter(Boolean)
      : [];

    const sec4Lines = [
      disputeList.length ? `विवाद की श्रेणी: ${disputeList.join(', ')}।` : '',
      clean(history.when_began) ? `विवाद कब प्रारम्भ हुआ: ${clean(history.when_began)}` : '',
      clean(history.cause_of_dispute) ? `विवाद का मूल कारण: ${clean(history.cause_of_dispute)}` : '',
      clean(history.previous_complaints_or_litigation)
        ? `पूर्व प्रार्थना पत्र / वाद विवरण: ${clean(history.previous_complaints_or_litigation)}`
        : '',
      clean(history.civil_court_case) ? `दीवानी न्यायालय वाद की स्थिति: ${clean(history.civil_court_case)}` : '',
      clean(history.previous_police_action) ? `पूर्व पुलिस कार्यवाही: ${clean(history.previous_police_action)}` : '',
      clean(history.previous_sdm_proceedings)
        ? `पूर्व एस०डी०एम० / मजिस्ट्रेट कार्यवाही: ${clean(history.previous_sdm_proceedings)}`
        : '',
      clean(history.previous_disputes_details)
        ? `पक्षकारों के मध्य पूर्व विवादों का विवरण: ${clean(history.previous_disputes_details)}`
        : '',
    ].filter(Boolean);

    const sec5Lines = inspection
      ? [
          inspection.inspection_datetime
            ? `निरीक्षण दिनांक व समय: ${formatDateHi(inspection.inspection_datetime)}`
            : '',
          inspection.police_team_members?.length
            ? `निरीक्षण पुलिस टीम सदस्य: ${inspection.police_team_members.join(', ')}`
            : '',
          `दोनों पक्षों की उपस्थिति: ${inspection.both_parties_present ? 'हाँ, दोनों पक्ष उपस्थित रहे' : 'दोनों पक्ष एक साथ उपस्थित नहीं रहे'}`,
          `स्वतंत्र गवाहों की उपस्थिति: ${
            inspection.independent_witnesses_present ? 'हाँ, स्वतंत्र गवाह उपस्थित रहे' : 'अंकित नहीं'
          }`,
          clean(inspection.physical_condition_of_land)
            ? `विवादित भूमि की भौतिक स्थिति: ${clean(inspection.physical_condition_of_land)}`
            : '',
          clean(inspection.boundary_markings) ? `मेड़/सीमा चिह्न: ${clean(inspection.boundary_markings)}` : '',
          clean(inspection.crop_details) ? `फसल की स्थिति: ${clean(inspection.crop_details)}` : '',
          clean(inspection.construction_details) ? `निर्माण विवरण: ${clean(inspection.construction_details)}` : '',
          clean(inspection.nearby_persons_summary)
            ? `आस-पास के व्यक्तियों से पूछताछ: ${clean(inspection.nearby_persons_summary)}`
            : '',
        ].filter(Boolean)
      : [];

    const possPartyMap: Record<string, string> = {
      first_party: 'प्रथम पक्ष',
      second_party: 'द्वितीय पक्ष',
      joint: 'दोनों पक्ष संयुक्त रूप से',
      unclear: 'स्पष्ट नहीं हो सका / विवादित',
      vacant: 'स्थल रिक्त / किसी का अनन्य कब्जा नहीं',
    };

    const sec7Lines = [
      possession.party_in_actual_possession
        ? `मौके पर वास्तविक भौतिक कब्जा किस पक्ष का पाया गया: ${
            possPartyMap[possession.party_in_actual_possession] ?? possession.party_in_actual_possession
          }${clean(possession.party_in_possession_name) ? ` (${clean(possession.party_in_possession_name)})` : ''}।`
        : '',
      clean(possession.nature_of_possession)
        ? `कब्जे का स्वरूप: ${clean(possession.nature_of_possession)}`
        : '',
      clean(possession.claimed_since)
        ? `कब से कब्जा होना बताया गया: ${clean(possession.claimed_since)}`
        : '',
      clean(possession.cultivating_party) ? `जुताई/खेती करने वाला पक्ष: ${clean(possession.cultivating_party)}` : '',
      clean(possession.sown_crop_party) ? `फसल बोने वाला पक्ष: ${clean(possession.sown_crop_party)}` : '',
      clean(possession.harvested_crop_party) ? `फसल काटने वाला पक्ष: ${clean(possession.harvested_crop_party)}` : '',
      clean(possession.using_property_party)
        ? `सम्पत्ति का वास्तविक उपयोग करने वाला पक्ष: ${clean(possession.using_property_party)}`
        : '',
      possession.construction_or_fencing_exists !== undefined
        ? `निर्माण अथवा घेराबन्दी (फेंसिंग): ${
            possession.construction_or_fencing_exists
              ? `मौजूद है${
                  clean(possession.construction_or_fencing_details)
                    ? ` (${clean(possession.construction_or_fencing_details)})`
                    : ''
                }`
              : 'नहीं'
          }`
        : '',
      clean(possession.physical_indicators)
        ? `मौके पर पाये गये भौतिक कब्जे के संकेत: ${clean(possession.physical_indicators)}`
        : '',
      possession.disputed_by_both_parties !== undefined
        ? `क्या कब्जा दोनों पक्षों द्वारा विवादित है: ${possession.disputed_by_both_parties ? 'हाँ' : 'नहीं'}`
        : '',
      possession.alleged_forcible_dispossession
        ? `बलपूर्वक बेदखली का आरोप: हाँ${
            possession.alleged_dispossession_date
              ? ` (कथित तिथि: ${formatDateHi(possession.alleged_dispossession_date)})`
              : ''
          }`
        : '',
      'विधिक स्पष्टीकरण: यह विवरण केवल मौके पर पाये गये वास्तविक भौतिक कब्जे की स्थिति को दर्शाता है; किसी पक्ष के स्वत्व (मालिकाना हक) अथवा दीवानी अधिकार का निर्धारण पुलिस जांच का विषय नहीं है।',
    ].filter(Boolean);

    const sec8Lines = [
      clean(possession.supporting_evidence_notes)
        ? `कब्जे के समर्थन में प्रस्तुत तथ्यों/साक्ष्यों का विवरण: ${clean(possession.supporting_evidence_notes)}`
        : '',
      formatEvidenceListHi(caseData),
    ].filter(Boolean);

    const violenceLevelMap: Record<string, string> = {
      high: 'अत्यधिक / प्रबल आशंका',
      moderate: 'मध्यम आशंका',
      low: 'सामान्य / निम्न आशंका',
    };

    const sec9Lines = [
      breach.likelihood_of_breach_of_peace !== undefined
        ? `क्या परिशांति भंग होने की प्रबल आशंका है: ${
            breach.likelihood_of_breach_of_peace ? 'हाँ, परिशांति भंग होने की आशंका विद्यमान है।' : 'वर्तमान में तत्काल शांति भंग की आशंका अंकित नहीं की गई।'
          }`
        : '',
      breach.parties_threatening_each_other !== undefined
        ? `क्या दोनों पक्ष एक-दूसरे को धमकी दे रहे हैं: ${breach.parties_threatening_each_other ? 'हाँ' : 'नहीं'}`
        : '',
      breach.previous_physical_altercation
        ? `पूर्व में मारपीट/झगड़ा: हाँ${
            clean(breach.previous_physical_altercation_details)
              ? ` (${clean(breach.previous_physical_altercation_details)})`
              : ''
          }`
        : '',
      breach.previous_criminal_case
        ? `पूर्व आपराधिक अभियोग: हाँ${
            clean(breach.previous_criminal_case_details)
              ? ` (${clean(breach.previous_criminal_case_details)})`
              : ''
          }`
        : '',
      breach.recent_confrontation
        ? `हालिया विवाद/टकराव: हाँ${
            clean(breach.recent_confrontation_details) ? ` (${clean(breach.recent_confrontation_details)})` : ''
          }`
        : '',
      breach.possibility_of_violence
        ? `हिंसा/बलवा की सम्भावना का स्तर: ${
            violenceLevelMap[breach.possibility_of_violence] ?? breach.possibility_of_violence
          }`
        : '',
    ].filter(Boolean);

    const sec10Lines = [
      breach.preventive_action_taken !== undefined
        ? `निरोधात्मक कार्रवाई की स्थिति: ${
            breach.preventive_action_taken ? 'निरोधात्मक पुलिस कार्यवाही की गई है।' : 'पृथक निरोधात्मक कार्रवाई अंकित नहीं।'
          }`
        : '',
      clean(breach.preventive_action_details)
        ? `की गई कार्यवाही का विवरण: ${clean(breach.preventive_action_details)}`
        : '',
      clean(findings?.preventive_action_taken)
        ? `अन्य निरोधात्मक विवरण: ${clean(findings?.preventive_action_taken)}`
        : '',
      breach.additional_police_force_required
        ? `अतिरिक्त पुलिस बल की आवश्यकता: हाँ${
            clean(breach.additional_force_notes) ? ` (${clean(breach.additional_force_notes)})` : ''
          }`
        : '',
    ].filter(Boolean);

    const sec11Lines = [
      clean(findings?.facts_verified) ? `सत्यापित तथ्य: ${clean(findings?.facts_verified)}` : '',
      clean(findings?.recommendation_with_reasons)
        ? clean(findings?.recommendation_with_reasons)
        : `उपर्युक्त स्थलीय जांच, वास्तविक भौतिक कब्जे के अवलोकन, पक्षकारों व स्वतंत्र गवाहों के बयानों तथा परिशांति भंग की आशंका के दृष्टिगत प्रकरण की तथ्यात्मक आख्या ${provision.actShortHi} की धारा ${provision.sectionNumber} के अन्तर्गत सक्षम मजिस्ट्रेट महोदय के समक्ष यथोचित आदेशार्थ सादर प्रेषित है।`,
      'नोट: पुलिस द्वारा विवादित सम्पत्ति के मालिकाना हक या दीवानी स्वत्व का कोई निर्णय नहीं किया गया है; अंतिम विधिक आदेश सक्षम मजिस्ट्रेट के क्षेत्राधिकार में है।',
    ].filter(Boolean);

    sections = [
      { key: 'sec_1', heading_hi: '1. प्रारम्भिक विवरण', body_hi: sec1 },
      { key: 'sec_2', heading_hi: '2. शिकायतकर्ता एवं विपक्षीगण का विवरण', body_hi: sec2 },
      {
        key: 'sec_3',
        heading_hi: '3. विवादित भूमि / सम्पत्ति का विवरण',
        body_hi: propLines.length ? propLines.join('\n') : 'विवादित सम्पत्ति का विवरण अभिलेख में अंकित नहीं है।',
      },
      {
        key: 'sec_4',
        heading_hi: '4. विवाद का कारण एवं इतिहास',
        body_hi: sec4Lines.length ? sec4Lines.join('\n') : 'विवाद का पूर्व इतिहास अंकित नहीं किया गया है।',
      },
      {
        key: 'sec_5',
        heading_hi: '5. मौके की जांच का विवरण',
        body_hi: sec5Lines.length ? sec5Lines.join('\n') : 'मौके की जांच का विवरण अभी अंकित नहीं किया गया है।',
      },
      { key: 'sec_6', heading_hi: '6. पक्षकारों एवं गवाहों के बयान', body_hi: formatStatementsHi(caseData) },
      {
        key: 'sec_7',
        heading_hi: '7. वास्तविक भौतिक कब्जे की स्थिति',
        body_hi: sec7Lines.length ? sec7Lines.join('\n') : 'वास्तविक भौतिक कब्जे की स्थिति अंकित नहीं की गई है।',
      },
      { key: 'sec_8', heading_hi: '8. कब्जे के समर्थन में उपलब्ध साक्ष्य', body_hi: sec8Lines.join('\n\n') },
      {
        key: 'sec_9',
        heading_hi: '9. शांति भंग होने की आशंका का विवरण',
        body_hi: sec9Lines.length ? sec9Lines.join('\n') : 'शांति भंग की आशंका का आकलन अंकित नहीं किया गया है।',
      },
      {
        key: 'sec_10',
        heading_hi: '10. पुलिस द्वारा की गई निरोधात्मक कार्रवाई',
        body_hi: sec10Lines.length ? sec10Lines.join('\n') : 'निरोधात्मक कार्रवाई का विवरण अंकित नहीं है।',
      },
      { key: 'sec_11', heading_hi: '11. निष्कर्ष एवं सक्षम मजिस्ट्रेट के समक्ष संस्तुति', body_hi: sec11Lines.join('\n\n') },
    ];
  }

  const contentHtml = buildOfficialReportHtml({
    districtHi,
    psHi,
    caseNumber: clean(caseData.case_number),
    magistrateAddressedTo: magistrate,
    subjectHi,
    referenceHi,
    sections,
    officerName: clean(caseData.reporting_officer_name),
    officerDesignation: clean(caseData.reporting_officer_designation),
    reportDate: formatDateHi(new Date().toISOString()),
    attachments: (caseData.evidence_files ?? []).filter((f) => !f.is_deleted).map((f) => f.original_file_name),
  });

  const contentMarkdown = [
    `# ${reportTitle}`,
    `**सेवा में,** ${magistrate}`,
    `**विषय:** ${subjectHi}`,
    `**संदर्भ:** ${referenceHi}`,
    ...sections.map((s) => `## ${s.heading_hi}\n${s.body_hi}`),
  ].join('\n\n');

  return {
    reportTitle,
    magistrateAddressedTo: magistrate,
    subjectHi,
    referenceHi,
    sections,
    contentHtml,
    contentMarkdown,
  };
}

export function buildOfficialReportHtml(params: {
  districtHi: string;
  psHi: string;
  caseNumber: string;
  magistrateAddressedTo: string;
  subjectHi: string;
  referenceHi: string;
  sections: ReportSectionBlock[];
  officerName: string;
  officerDesignation: string;
  reportDate: string;
  attachments: string[];
}): string {
  const sectionsHtml = params.sections
    .map(
      (sec) => `
      <div style="margin-bottom: 14px; page-break-inside: avoid;">
        <h3 style="font-size: 13.5px; font-weight: 700; margin: 0 0 6px 0; border-bottom: 1px solid #cbd5e1; padding-bottom: 2px;">
          ${escapeHtml(sec.heading_hi)}
        </h3>
        <div style="font-size: 12.5px; line-height: 1.7; white-space: pre-line; text-align: justify;">
          ${escapeHtml(sec.body_hi)}
        </div>
      </div>`
    )
    .join('\n');

  const attachmentsHtml = params.attachments.length
    ? `<div style="margin-top: 14px; font-size: 12px;">
         <strong>संलग्नक सूची:</strong>
         <ol style="margin: 4px 0 0 18px; padding: 0;">
           ${params.attachments.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}
         </ol>
       </div>`
    : `<div style="margin-top: 14px; font-size: 12px;"><strong>संलग्नक सूची:</strong> यथोपरि वर्णित अभिलेख।</div>`;

  return `
  <div style="font-family: 'Noto Sans Devanagari', 'Mangal', serif; color: #000000; background: #ffffff;">
    <div style="text-align: center; border-bottom: 2px solid #000000; padding-bottom: 8px; margin-bottom: 14px;">
      <div style="font-size: 15px; font-weight: 700;">उत्तर प्रदेश पुलिस</div>
      <div style="font-size: 14px; font-weight: 700; margin-top: 2px;">
        कार्यालय थानाध्यक्ष, थाना ${escapeHtml(params.psHi)}, जनपद ${escapeHtml(params.districtHi)}
      </div>
      <div style="font-size: 11.5px; margin-top: 2px;">प्रकरण संख्या: ${escapeHtml(params.caseNumber)}</div>
    </div>

    <div style="font-size: 12.5px; line-height: 1.6; margin-bottom: 12px;">
      <div><strong>सेवा में,</strong></div>
      <div style="padding-left: 24px;">${escapeHtml(params.magistrateAddressedTo)}</div>
      <div style="padding-left: 24px;">जनपद ${escapeHtml(params.districtHi)} (उ०प्र०)</div>
    </div>

    <div style="font-size: 12.5px; line-height: 1.6; margin-bottom: 10px;">
      <strong>विषय:</strong> ${escapeHtml(params.subjectHi)}
    </div>

    <div style="font-size: 12.5px; line-height: 1.6; margin-bottom: 14px;">
      <strong>संदर्भ:</strong> ${escapeHtml(params.referenceHi)}
    </div>

    ${sectionsHtml}

    ${attachmentsHtml}

    <div style="margin-top: 28px; display: flex; justify-content: space-between; align-items: flex-end; font-size: 12.5px;">
      <div>
        <div>दिनांक: ${escapeHtml(params.reportDate)}</div>
        <div>स्थान: थाना ${escapeHtml(params.psHi)}, जनपद ${escapeHtml(params.districtHi)}</div>
      </div>
      <div style="text-align: center; min-width: 220px;">
        <div style="border-top: 1px solid #000000; padding-top: 4px; font-weight: 700;">
          ${escapeHtml(params.officerName)}
        </div>
        <div>${escapeHtml(params.officerDesignation)}</div>
        <div>थाना ${escapeHtml(params.psHi)}, जनपद ${escapeHtml(params.districtHi)}</div>
      </div>
    </div>
  </div>`;
}
