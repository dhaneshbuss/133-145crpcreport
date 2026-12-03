'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Plus, Save, Trash2 } from 'lucide-react';
import {
  DISPUTE_CATEGORIES,
  LEGAL_PROVISIONS,
  NUISANCE_CATEGORIES,
  getAdvisoryProvisionNote,
} from '@/lib/constants/legal';
import {
  isValidIndianMobile,
  isValidIsoDate,
  isValidPersonName,
  isValidReferenceNumber,
  sanitizeMobileInput,
} from '@/lib/validation/field-rules';
import type {
  ActualPossessionDetails,
  BreachOfPeaceAssessment,
  CaseCategory,
  CaseRecord,
  DisputeHistory,
  District,
  LegalProvision,
  PoliceStation,
} from '@/types/database';
import { usePortal } from './PortalContext';

interface PartyDraft {
  party_role: string;
  name: string;
  father_or_husband_name: string;
  age: string;
  address: string;
  mobile: string;
  occupation: string;
  nature_of_involvement: string;
}

interface WitnessDraft {
  name: string;
  father_or_husband_name: string;
  age: string;
  address: string;
  mobile: string;
  occupation: string;
  witness_type: 'independent' | 'complainant_side' | 'opposite_side' | 'official' | 'revenue';
  present_at_spot_inspection: boolean;
}

interface StatementDraft {
  speaker_name: string;
  speaker_role: 'complainant' | 'first_party' | 'opposite_party' | 'second_party' | 'witness' | 'nearby_resident';
  statement_date: string;
  statement_text_hi: string;
  statement_text_raw: string;
}

export function CaseFormWizard({
  mode,
  category,
  districts,
  policeStations,
  initialCase,
  onSaved,
}: {
  mode: 'create' | 'edit';
  category: CaseCategory;
  districts: District[];
  policeStations: PoliceStation[];
  initialCase?: CaseRecord;
  onSaved?: (caseId: string) => void;
}) {
  const router = useRouter();
  const { profile, lang } = usePortal();

  const is133 = category === 'public_nuisance';
  const totalSteps = is133 ? 4 : 5;
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Basic Details
  const [districtId, setDistrictId] = useState(
    initialCase?.district_id ?? profile?.district_id ?? districts[0]?.id ?? ''
  );
  const [psId, setPsId] = useState(
    initialCase?.police_station_id ?? profile?.police_station_id ?? ''
  );
  const [provision, setProvision] = useState<LegalProvision>(
    initialCase?.applicable_provision ?? (is133 ? 'bnss_152' : 'bnss_164')
  );
  const [provisionRationale, setProvisionRationale] = useState(initialCase?.provision_rationale ?? '');
  const [gdNumber, setGdNumber] = useState(initialCase?.gd_entry_number ?? '');
  const [gdDate, setGdDate] = useState(initialCase?.gd_entry_date ?? '');
  const [complaintNumber, setComplaintNumber] = useState(initialCase?.complaint_number ?? '');
  const [complaintDate, setComplaintDate] = useState(
    initialCase?.complaint_date ?? new Date().toISOString().slice(0, 10)
  );
  const [inquiryDate, setInquiryDate] = useState(initialCase?.inquiry_date ?? '');
  const [officerName, setOfficerName] = useState(
    initialCase?.reporting_officer_name ?? profile?.full_name ?? ''
  );
  const [officerDesignation, setOfficerDesignation] = useState(
    initialCase?.reporting_officer_designation ?? profile?.designation ?? 'उप निरीक्षक'
  );
  const [magistrateCourt, setMagistrateCourt] = useState(
    initialCase?.magistrate_court_name ?? 'उप जिला मजिस्ट्रेट (एस.डी.एम.)'
  );

  // Parties
  const [complainants, setComplainants] = useState<PartyDraft[]>(
    initialCase?.complainants?.length
      ? initialCase.complainants.map((c) => ({
          party_role: c.party_role,
          name: c.name,
          father_or_husband_name: c.father_or_husband_name ?? '',
          age: c.age ? String(c.age) : '',
          address: c.address,
          mobile: c.mobile ?? '',
          occupation: c.occupation ?? '',
          nature_of_involvement: '',
        }))
      : [
          {
            party_role: is133 ? 'complainant' : 'first_party',
            name: '',
            father_or_husband_name: '',
            age: '',
            address: '',
            mobile: '',
            occupation: '',
            nature_of_involvement: '',
          },
        ]
  );

  const [oppositeParties, setOppositeParties] = useState<PartyDraft[]>(
    initialCase?.opposite_parties?.length
      ? initialCase.opposite_parties.map((o) => ({
          party_role: o.party_role,
          name: o.name,
          father_or_husband_name: o.father_name ?? '',
          age: o.age ? String(o.age) : '',
          address: o.address,
          mobile: o.mobile ?? '',
          occupation: o.occupation ?? '',
          nature_of_involvement: o.nature_of_involvement ?? '',
        }))
      : [
          {
            party_role: is133 ? 'opposite_party' : 'second_party',
            name: '',
            father_or_husband_name: '',
            age: '',
            address: '',
            mobile: '',
            occupation: '',
            nature_of_involvement: '',
          },
        ]
  );

  // Nuisance / Dispute Categories
  const [nuisanceCategories, setNuisanceCategories] = useState<string[]>(
    initialCase?.nuisance_categories ?? []
  );
  const [disputeCategories, setDisputeCategories] = useState<string[]>(
    initialCase?.dispute_categories ?? []
  );

  // Disputed Property / Location
  const propInit = initialCase?.disputed_property;
  const [village, setVillage] = useState(propInit?.village_mohalla ?? initialCase?.spot_inspections?.[0]?.village_mohalla ?? '');
  const [gramPanchayat, setGramPanchayat] = useState(propInit?.gram_panchayat ?? '');
  const [tehsil, setTehsil] = useState(propInit?.tehsil ?? '');
  const [khasra, setKhasra] = useState(propInit?.khasra_number ?? '');
  const [khata, setKhata] = useState(propInit?.khata_number ?? '');
  const [gata, setGata] = useState(propInit?.gata_number ?? '');
  const [totalArea, setTotalArea] = useState(propInit?.total_area ?? '');
  const [natureOfLand, setNatureOfLand] = useState(propInit?.nature_of_land ?? '');
  const [landClassification, setLandClassification] = useState(propInit?.land_classification ?? '');
  const [landUseType, setLandUseType] = useState<
    'agricultural' | 'residential' | 'commercial' | 'public_land' | 'water_body' | 'mixed'
  >(propInit?.land_use_type ?? (is133 ? 'public_land' : 'agricultural'));
  const [boundaryNorth, setBoundaryNorth] = useState(propInit?.boundary_north ?? '');
  const [boundarySouth, setBoundarySouth] = useState(propInit?.boundary_south ?? '');
  const [boundaryEast, setBoundaryEast] = useState(propInit?.boundary_east ?? '');
  const [boundaryWest, setBoundaryWest] = useState(propInit?.boundary_west ?? '');
  const [adjacentProperty, setAdjacentProperty] = useState(propInit?.adjacent_property_details ?? '');
  const [propConstructionExists, setPropConstructionExists] = useState(propInit?.construction_exists ?? false);
  const [propConstructionDetails, setPropConstructionDetails] = useState(propInit?.construction_details ?? '');

  // History of Dispute (145)
  const histInit = (initialCase?.dispute_history ?? {}) as DisputeHistory;
  const [disputeHistory, setDisputeHistory] = useState<DisputeHistory>({
    when_began: histInit.when_began ?? '',
    cause_of_dispute: histInit.cause_of_dispute ?? '',
    previous_complaints_or_litigation: histInit.previous_complaints_or_litigation ?? '',
    civil_court_case: histInit.civil_court_case ?? '',
    previous_police_action: histInit.previous_police_action ?? '',
    previous_sdm_proceedings: histInit.previous_sdm_proceedings ?? '',
    previous_disputes_details: histInit.previous_disputes_details ?? '',
  });

  // Actual Possession Details (145)
  const possInit = (initialCase?.actual_possession_details ?? {}) as ActualPossessionDetails;
  const [possession, setPossession] = useState<ActualPossessionDetails>({
    party_in_actual_possession: possInit.party_in_actual_possession ?? '',
    party_in_possession_name: possInit.party_in_possession_name ?? '',
    nature_of_possession: possInit.nature_of_possession ?? '',
    claimed_since: possInit.claimed_since ?? '',
    cultivating_party: possInit.cultivating_party ?? '',
    sown_crop_party: possInit.sown_crop_party ?? '',
    harvested_crop_party: possInit.harvested_crop_party ?? '',
    using_property_party: possInit.using_property_party ?? '',
    construction_or_fencing_exists: possInit.construction_or_fencing_exists ?? false,
    construction_or_fencing_details: possInit.construction_or_fencing_details ?? '',
    physical_indicators: possInit.physical_indicators ?? '',
    disputed_by_both_parties: possInit.disputed_by_both_parties ?? true,
    alleged_forcible_dispossession: possInit.alleged_forcible_dispossession ?? false,
    alleged_dispossession_date: possInit.alleged_dispossession_date ?? '',
    supporting_evidence_notes: possInit.supporting_evidence_notes ?? '',
  });

  // Spot Inspection
  const inspInit = initialCase?.spot_inspections?.[0];
  const [inspectionDatetime, setInspectionDatetime] = useState(
    inspInit?.inspection_datetime ? inspInit.inspection_datetime.slice(0, 16) : ''
  );
  const [exactLocation, setExactLocation] = useState(inspInit?.exact_location ?? '');
  const [natureOfPlace, setNatureOfPlace] = useState(inspInit?.nature_of_land_or_place ?? '');
  const [obstructionDetails, setObstructionDetails] = useState(inspInit?.obstruction_or_nuisance_details ?? '');
  const [dimensions, setDimensions] = useState(inspInit?.approximate_dimensions ?? '');
  const [effectOnPublic, setEffectOnPublic] = useState(inspInit?.effect_on_general_public ?? '');
  const [affectedCount, setAffectedCount] = useState(
    inspInit?.affected_persons_count ? String(inspInit.affected_persons_count) : ''
  );
  const [nuisanceContinuing, setNuisanceContinuing] = useState(inspInit?.is_nuisance_continuing ?? true);
  const [immediateActionNeeded, setImmediateActionNeeded] = useState(
    inspInit?.immediate_preventive_action_needed ?? false
  );
  const [policeTeamText, setPoliceTeamText] = useState((inspInit?.police_team_members ?? []).join(', '));
  const [bothPartiesPresent, setBothPartiesPresent] = useState(inspInit?.both_parties_present ?? false);
  const [independentWitnessPresent, setIndependentWitnessPresent] = useState(
    inspInit?.independent_witnesses_present ?? false
  );
  const [physicalCondition, setPhysicalCondition] = useState(inspInit?.physical_condition_of_land ?? '');
  const [boundaryMarkings, setBoundaryMarkings] = useState(inspInit?.boundary_markings ?? '');
  const [cropDetails, setCropDetails] = useState(inspInit?.crop_details ?? '');
  const [inspConstructionDetails, setInspConstructionDetails] = useState(inspInit?.construction_details ?? '');
  const [nearbySummary, setNearbySummary] = useState(inspInit?.nearby_persons_summary ?? '');

  // Breach of Peace (145)
  const breachInit = (initialCase?.breach_of_peace_assessment ?? {}) as BreachOfPeaceAssessment;
  const [breach, setBreach] = useState<BreachOfPeaceAssessment>({
    likelihood_of_breach_of_peace: breachInit.likelihood_of_breach_of_peace ?? true,
    parties_threatening_each_other: breachInit.parties_threatening_each_other ?? false,
    previous_physical_altercation: breachInit.previous_physical_altercation ?? false,
    previous_physical_altercation_details: breachInit.previous_physical_altercation_details ?? '',
    previous_criminal_case: breachInit.previous_criminal_case ?? false,
    previous_criminal_case_details: breachInit.previous_criminal_case_details ?? '',
    recent_confrontation: breachInit.recent_confrontation ?? false,
    recent_confrontation_details: breachInit.recent_confrontation_details ?? '',
    possibility_of_violence: breachInit.possibility_of_violence ?? 'moderate',
    preventive_action_taken: breachInit.preventive_action_taken ?? false,
    preventive_action_details: breachInit.preventive_action_details ?? '',
    additional_police_force_required: breachInit.additional_police_force_required ?? false,
    additional_force_notes: breachInit.additional_force_notes ?? '',
  });

  // Witnesses & Statements
  const [witnesses, setWitnesses] = useState<WitnessDraft[]>(
    initialCase?.witness_details?.map((w) => ({
      name: w.name,
      father_or_husband_name: w.father_or_husband_name ?? '',
      age: w.age ? String(w.age) : '',
      address: w.address ?? '',
      mobile: w.mobile ?? '',
      occupation: w.occupation ?? '',
      witness_type: w.witness_type,
      present_at_spot_inspection: w.present_at_spot_inspection,
    })) ?? []
  );

  const [statements, setStatements] = useState<StatementDraft[]>(
    initialCase?.witness_statements?.map((s) => ({
      speaker_name: s.speaker_name,
      speaker_role: s.speaker_role,
      statement_date: s.statement_date ?? '',
      statement_text_hi: s.statement_text_hi,
      statement_text_raw: s.statement_text_raw ?? '',
    })) ?? []
  );

  // Police Findings
  const findInit = initialCase?.police_findings;
  const [factsVerified, setFactsVerified] = useState(findInit?.facts_verified ?? '');
  const [statementsSummary, setStatementsSummary] = useState(findInit?.statements_recorded_summary ?? '');
  const [nuisanceExtent, setNuisanceExtent] = useState(findInit?.nature_and_extent_of_nuisance ?? '');
  const [impactOnPublic, setImpactOnPublic] = useState(findInit?.impact_on_public ?? '');
  const [publicRightInvolved, setPublicRightInvolved] = useState(findInit?.public_right_involved ?? false);
  const [supportedByEvidence, setSupportedByEvidence] = useState(
    findInit?.complaint_supported_by_evidence ?? true
  );
  const [preventiveTaken, setPreventiveTaken] = useState(findInit?.preventive_action_taken ?? '');
  const [recommendation, setRecommendation] = useState(findInit?.recommendation_with_reasons ?? '');

  const filteredStations = useMemo(
    () => policeStations.filter((s) => !districtId || s.district_id === districtId),
    [policeStations, districtId]
  );

  const advisory = getAdvisoryProvisionNote(provision, complaintDate);
  const provisionOptions: LegalProvision[] = is133 ? ['crpc_133', 'bnss_152'] : ['crpc_145', 'bnss_164'];
  const todayStr = new Date().toISOString().slice(0, 10);

  const validateStep = (targetStep: number): string | null => {
    if (targetStep === 1) {
      if (!isValidReferenceNumber(gdNumber)) {
        return 'कृपया वैध जी०डी० / दैनिक रोजनामचा संख्या दर्ज करें (GD Entry Number required).';
      }
      if (gdDate && !isValidIsoDate(gdDate, { allowFuture: false })) {
        return 'जी०डी० दिनांक वैध नहीं है (भविष्य की तिथि मान्य नहीं)।';
      }
      if (!isValidReferenceNumber(complaintNumber)) {
        return 'कृपया वैध प्रार्थना पत्र / शिकायत संख्या दर्ज करें (Complaint Number required).';
      }
      if (!complaintDate || !isValidIsoDate(complaintDate, { allowFuture: false })) {
        return 'प्रार्थना पत्र दिनांक वैध नहीं है (भविष्य की तिथि मान्य नहीं)।';
      }
      if (inquiryDate && !isValidIsoDate(inquiryDate, { allowFuture: false })) {
        return 'जांच दिनांक वैध नहीं है (भविष्य की तिथि मान्य नहीं)।';
      }
      if (!isValidPersonName(officerName)) {
        return 'जांच अधिकारी का वैध नाम दर्ज करें (अंक या विशेष चिह्न मान्य नहीं)।';
      }
      if (officerDesignation.trim().length < 2) {
        return 'कृपया जांच अधिकारी का पदनाम दर्ज करें।';
      }
    }

    if (targetStep === 2) {
      const activeComplainants = complainants.filter((c) => c.name.trim() || c.address.trim() || c.mobile.trim());
      if (activeComplainants.length === 0) {
        return is133
          ? 'कृपया कम से कम एक शिकायतकर्ता का नाम व पूरा पता दर्ज करें।'
          : 'कृपया कम से कम एक प्रथम पक्ष का नाम व पूरा पता दर्ज करें।';
      }
      for (let i = 0; i < activeComplainants.length; i++) {
        const c = activeComplainants[i];
        if (!isValidPersonName(c.name)) {
          return `${is133 ? 'शिकायतकर्ता' : 'प्रथम पक्ष'} #${i + 1} का वैध नाम दर्ज करें (अंक मान्य नहीं)।`;
        }
        if (c.father_or_husband_name.trim() && !isValidPersonName(c.father_or_husband_name)) {
          return `${is133 ? 'शिकायतकर्ता' : 'प्रथम पक्ष'} #${i + 1} के पिता/पति का वैध नाम दर्ज करें।`;
        }
        if (c.age.trim()) {
          const ageNum = Number(c.age);
          if (!Number.isInteger(ageNum) || ageNum < 1 || ageNum > 120) {
            return `${is133 ? 'शिकायतकर्ता' : 'प्रथम पक्ष'} #${i + 1} की आयु 1 से 120 वर्ष के बीच होनी चाहिए।`;
          }
        }
        if (!isValidIndianMobile(c.mobile)) {
          return `${is133 ? 'शिकायतकर्ता' : 'प्रथम पक्ष'} #${i + 1} का मोबाइल नंबर ठीक 10 अंकों का (6-9 से प्रारम्भ) होना चाहिए।`;
        }
        if (c.address.trim().length < 3) {
          return `${is133 ? 'शिकायतकर्ता' : 'प्रथम पक्ष'} #${i + 1} का पूरा पता दर्ज करें (न्यूनतम 3 अक्षर)।`;
        }
      }

      const activeOpposite = oppositeParties.filter((o) => o.name.trim() || o.address.trim() || o.mobile.trim());
      for (let i = 0; i < activeOpposite.length; i++) {
        const o = activeOpposite[i];
        if (!isValidPersonName(o.name)) {
          return `${is133 ? 'विपक्षी' : 'द्वितीय पक्ष'} #${i + 1} का वैध नाम दर्ज करें (अंक मान्य नहीं)।`;
        }
        if (o.father_or_husband_name.trim() && !isValidPersonName(o.father_or_husband_name)) {
          return `${is133 ? 'विपक्षी' : 'द्वितीय पक्ष'} #${i + 1} के पिता का वैध नाम दर्ज करें।`;
        }
        if (o.age.trim()) {
          const ageNum = Number(o.age);
          if (!Number.isInteger(ageNum) || ageNum < 1 || ageNum > 120) {
            return `${is133 ? 'विपक्षी' : 'द्वितीय पक्ष'} #${i + 1} की आयु 1 से 120 वर्ष के बीच होनी चाहिए।`;
          }
        }
        if (!isValidIndianMobile(o.mobile)) {
          return `${is133 ? 'विपक्षी' : 'द्वितीय पक्ष'} #${i + 1} का मोबाइल नंबर ठीक 10 अंकों का (6-9 से प्रारम्भ) होना चाहिए।`;
        }
        if (o.address.trim().length < 3) {
          return `${is133 ? 'विपक्षी' : 'द्वितीय पक्ष'} #${i + 1} का पूरा पता दर्ज करें (न्यूनतम 3 अक्षर)।`;
        }
      }
    }

    return null;
  };

  const handleNextStep = () => {
    const err = validateStep(step);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setStep((s) => Math.min(totalSteps, s + 1));
  };

  const handleSubmit = async () => {
    setError(null);
    const step1Err = validateStep(1);
    if (step1Err) {
      setError(step1Err);
      setStep(1);
      return;
    }
    const step2Err = validateStep(2);
    if (step2Err) {
      setError(step2Err);
      setStep(2);
      return;
    }

    for (let i = 0; i < witnesses.length; i++) {
      const w = witnesses[i];
      if (!w.name.trim() && !w.mobile.trim() && !w.address.trim()) continue;
      if (!isValidPersonName(w.name)) {
        setError(`गवाह #${i + 1} का वैध नाम दर्ज करें (अंक मान्य नहीं)।`);
        setStep(totalSteps);
        return;
      }
      if (!isValidIndianMobile(w.mobile)) {
        setError(`गवाह #${i + 1} का मोबाइल नंबर ठीक 10 अंकों का (6-9 से प्रारम्भ) होना चाहिए।`);
        setStep(totalSteps);
        return;
      }
    }

    setSaving(true);
    try {
      const resolvedPsId = psId || filteredStations[0]?.id;
      if (!districtId || !resolvedPsId) {
        setError('Please select District and Police Station.');
        setSaving(false);
        return;
      }

      const payload = {
        district_id: districtId,
        police_station_id: resolvedPsId,
        case_category: category,
        applicable_provision: provision,
        provision_rationale: provisionRationale || null,
        gd_entry_number: gdNumber,
        gd_entry_date: gdDate || null,
        complaint_number: complaintNumber,
        complaint_date: complaintDate,
        inquiry_date: inquiryDate || null,
        reporting_officer_name: officerName,
        reporting_officer_designation: officerDesignation,
        magistrate_court_name: magistrateCourt,
        nuisance_categories: is133 ? nuisanceCategories : [],
        dispute_categories: !is133 ? disputeCategories : [],
        dispute_history: !is133 ? disputeHistory : {},
        actual_possession_details: !is133 ? possession : {},
        breach_of_peace_assessment: !is133 ? breach : {},
        complainants: complainants
          .filter((c) => c.name.trim())
          .map((c, idx) => ({
            party_role: c.party_role,
            name: c.name,
            father_or_husband_name: c.father_or_husband_name || null,
            age: c.age ? Number(c.age) : null,
            address: c.address.trim(),
            mobile: c.mobile.trim() || null,
            occupation: c.occupation || null,
            is_primary: idx === 0,
          })),
        opposite_parties: oppositeParties
          .filter((o) => o.name.trim())
          .map((o, idx) => ({
            party_role: o.party_role,
            name: o.name,
            father_name: o.father_or_husband_name || null,
            age: o.age ? Number(o.age) : null,
            address: o.address.trim(),
            mobile: o.mobile.trim() || null,
            occupation: o.occupation || null,
            nature_of_involvement: o.nature_of_involvement || null,
            is_primary: idx === 0,
          })),
        disputed_property: {
          village_mohalla: village || null,
          gram_panchayat: gramPanchayat || null,
          tehsil: tehsil || null,
          khasra_number: khasra || null,
          khata_number: khata || null,
          gata_number: gata || null,
          total_area: totalArea || null,
          nature_of_land: natureOfLand || null,
          land_classification: landClassification || null,
          land_use_type: landUseType,
          boundary_north: boundaryNorth || null,
          boundary_south: boundarySouth || null,
          boundary_east: boundaryEast || null,
          boundary_west: boundaryWest || null,
          adjacent_property_details: adjacentProperty || null,
          construction_exists: propConstructionExists,
          construction_details: propConstructionDetails || null,
        },
        spot_inspection: {
          inspection_datetime: inspectionDatetime ? new Date(inspectionDatetime).toISOString() : null,
          exact_location: exactLocation || null,
          village_mohalla: village || null,
          gram_panchayat: gramPanchayat || null,
          tehsil: tehsil || null,
          nature_of_land_or_place: natureOfPlace || null,
          obstruction_or_nuisance_details: obstructionDetails || null,
          approximate_dimensions: dimensions || null,
          effect_on_general_public: effectOnPublic || null,
          affected_persons_count: affectedCount ? Number(affectedCount) : null,
          is_nuisance_continuing: nuisanceContinuing,
          immediate_preventive_action_needed: immediateActionNeeded,
          police_team_members: policeTeamText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          both_parties_present: bothPartiesPresent,
          independent_witnesses_present: independentWitnessPresent,
          physical_condition_of_land: physicalCondition || null,
          boundary_markings: boundaryMarkings || null,
          crop_details: cropDetails || null,
          construction_details: inspConstructionDetails || null,
          nearby_persons_summary: nearbySummary || null,
        },
        witnesses: witnesses
          .filter((w) => w.name.trim())
          .map((w) => ({
            ...w,
            age: w.age ? Number(w.age) : null,
            mobile: w.mobile.trim() || null,
          })),
        statements: statements.filter((s) => s.speaker_name.trim() && s.statement_text_hi.trim()),
        police_findings: {
          facts_verified: factsVerified || null,
          statements_recorded_summary: statementsSummary || null,
          nature_and_extent_of_nuisance: nuisanceExtent || null,
          impact_on_public: impactOnPublic || null,
          public_right_involved: publicRightInvolved,
          complaint_supported_by_evidence: supportedByEvidence,
          preventive_action_taken: preventiveTaken || null,
          recommendation_with_reasons: recommendation || null,
        },
      };

      const url = mode === 'create' ? '/api/cases' : `/api/cases/${initialCase?.id}`;
      const method = mode === 'create' ? 'POST' : 'PATCH';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        const fieldErrors = data?.details?.fieldErrors as Record<string, string[]> | undefined;
        const firstFieldMsg = fieldErrors
          ? Object.entries(fieldErrors)
              .filter(([, msgs]) => Array.isArray(msgs) && msgs.length > 0)
              .map(([k, msgs]) => `${k}: ${msgs.join(', ')}`)
              .join(' | ')
          : '';
        setError(firstFieldMsg ? `${data.error}: ${firstFieldMsg}` : data.error || 'Failed to save case');
        setSaving(false);
        return;
      }

      const savedId = (data.case?.id ?? initialCase?.id) as string;
      if (onSaved) {
        onSaved(savedId);
      } else {
        router.push(`/cases/${savedId}`);
        router.refresh();
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const stepLabels = is133
    ? [
        '1. मूल विवरण एवं धारा (Basic & Provision)',
        '2. पक्षकार विवरण (Complainant & Opposite)',
        '3. न्यूसेंस श्रेणी व मौका मुआयना (Spot Inspection)',
        '4. गवाह, बयान एवं पुलिस निष्कर्ष (Findings)',
      ]
    : [
        '1. मूल विवरण एवं धारा (Basic & Provision)',
        '2. प्रथम व द्वितीय पक्ष (Party Details)',
        '3. विवादित सम्पत्ति व इतिहास (Property & History)',
        '4. वास्तविक कब्जा व मौका मुआयना (Possession & Spot)',
        '5. शांति भंग आकलन, बयान व निष्कर्ष (Peace & Findings)',
      ];

  return (
    <div className="space-y-5">
      {/* Stepper Indicator */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-2">
          {stepLabels.map((lbl, idx) => {
            const num = idx + 1;
            const active = step === num;
            const done = step > num;
            return (
              <button
                key={lbl}
                type="button"
                onClick={() => setStep(num)}
                className={`text-left px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#0f2544] text-white border-[#0f2544]'
                    : done
                    ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {lbl}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      )}

      {/* Form Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-6">
        {/* STEP 1: BASIC DETAILS & LEGAL PROVISION */}
        {step === 1 && (
          <div className="space-y-5">
            <h3 className="text-base font-bold text-[#0f2544] border-b border-slate-200 pb-2">
              {is133
                ? 'भाग अ: मूल विवरण एवं प्रयोज्य धारा — दं०प्र०सं० (CrPC) धारा 133 / भा०ना०सु०सं० (BNSS) धारा 152'
                : 'भाग अ: मूल विवरण एवं प्रयोज्य धारा — दं०प्र०सं० (CrPC) धारा 145 / भा०ना०सु०सं० (BNSS) धारा 164'}
            </h3>

            {/* Configurable CrPC vs BNSS Selector */}
            <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-3">
              <div className="text-xs font-bold text-[#0f2544]">
                प्रयोज्य विधिक धारा चयन (दं०प्र०सं० 1973 बनाम भा०ना०सु०सं० 2023)
              </div>
              <p className="text-[11px] text-slate-700">
                {is133
                  ? 'दण्ड प्रक्रिया संहिता (दं०प्र०सं० / CrPC) की धारा 133 लोक न्यूसेंस से सम्बन्धित है। 01 जुलाई 2024 से लागू भारतीय नागरिक सुरक्षा संहिता (भा०ना०सु०सं० / BNSS) में इसके समतुल्य धारा 152 है। पुराने प्रकरणों को स्वतः परिवर्तित न करें।'
                  : 'दण्ड प्रक्रिया संहिता (दं०प्र०सं० / CrPC) की धारा 145 भूमि/जल विवाद से सम्बन्धित है। 01 जुलाई 2024 से लागू भारतीय नागरिक सुरक्षा संहिता (भा०ना०सु०सं० / BNSS) में इसके समतुल्य धारा 164 है। पुराने प्रकरणों को स्वतः परिवर्तित न करें।'}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {provisionOptions.map((code) => {
                  const meta = LEGAL_PROVISIONS[code];
                  const selected = provision === code;
                  return (
                    <label
                      key={code}
                      className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                        selected
                          ? 'bg-white border-[#0f2544] ring-2 ring-[#0f2544]/20'
                          : 'bg-white/60 border-slate-200 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <input
                          type="radio"
                          name="applicable_provision"
                          checked={selected}
                          onChange={() => setProvision(code)}
                          className="mt-0.5"
                        />
                        <div>
                          <div className="text-xs font-bold text-[#0f2544]">{meta.titleHi}</div>
                          <div className="text-[11px] font-medium text-slate-600">{meta.titleEn}</div>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-1 pl-5">{meta.descriptionHi}</p>
                    </label>
                  );
                })}
              </div>

              {advisory.isAdvisoryMismatch && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-900">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>{lang === 'hi' ? advisory.messageHi : advisory.messageEn}</div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  प्रयोज्य धारा चयन का विधिक आधार / Rationale (विशेषकर पुराने CrPC प्रकरणों हेतु)
                </label>
                <input
                  value={provisionRationale}
                  onChange={(e) => setProvisionRationale(e.target.value)}
                  placeholder="उदा. प्रार्थना पत्र दिनांक एवं घटना के परिप्रेक्ष्य में लागू विधि का विवरण..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">जनपद / District *</label>
                <select
                  value={districtId}
                  onChange={(e) => {
                    setDistrictId(e.target.value);
                    setPsId('');
                  }}
                  disabled={mode === 'edit' || Boolean(profile?.district_id && profile.role !== 'admin')}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {districts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name_hi} ({d.name_en})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">थाना / Police Station *</label>
                <select
                  value={psId || filteredStations[0]?.id || ''}
                  onChange={(e) => setPsId(e.target.value)}
                  disabled={mode === 'edit' || Boolean(profile?.police_station_id && profile.role !== 'admin')}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {filteredStations.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name_hi} ({s.name_en})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  जी०डी० / दैनिक रोजनामचा संख्या *
                </label>
                <input
                  required
                  value={gdNumber}
                  onChange={(e) => setGdNumber(e.target.value)}
                  placeholder="GD Entry No."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">जी०डी० दिनांक</label>
                <input
                  type="date"
                  max={todayStr}
                  value={gdDate}
                  onChange={(e) => setGdDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  प्रार्थना पत्र / शिकायत संख्या *
                </label>
                <input
                  required
                  value={complaintNumber}
                  onChange={(e) => setComplaintNumber(e.target.value)}
                  placeholder="Complaint / Application No."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  प्रार्थना पत्र दिनांक *
                </label>
                <input
                  type="date"
                  max={todayStr}
                  required
                  value={complaintDate}
                  onChange={(e) => setComplaintDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">जांच दिनांक</label>
                <input
                  type="date"
                  max={todayStr}
                  value={inquiryDate}
                  onChange={(e) => setInquiryDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  जांच / आख्या अधिकारी का नाम *
                </label>
                <input
                  required
                  value={officerName}
                  onChange={(e) => setOfficerName(e.target.value)}
                  placeholder="Reporting Officer Name"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">पदनाम / Designation *</label>
                <input
                  required
                  value={officerDesignation}
                  onChange={(e) => setOfficerDesignation(e.target.value)}
                  placeholder="उदा. उप निरीक्षक / प्रभारी निरीक्षक"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  सक्षम मजिस्ट्रेट न्यायालय (जिसको आख्या प्रेषित की जानी है)
                </label>
                <input
                  value={magistrateCourt}
                  onChange={(e) => setMagistrateCourt(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: PARTY DETAILS */}
        {step === 2 && (
          <div className="space-y-6">
            <div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-3">
                <h3 className="text-base font-bold text-[#0f2544]">
                  {is133 ? 'भाग ब: शिकायतकर्ता का विवरण' : 'भाग ब (1): प्रथम पक्ष (First Party) का विवरण'}
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setComplainants((p) => [
                      ...p,
                      {
                        party_role: is133 ? 'complainant' : 'interested_first_party',
                        name: '',
                        father_or_husband_name: '',
                        age: '',
                        address: '',
                        mobile: '',
                        occupation: '',
                        nature_of_involvement: '',
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Party
                </button>
              </div>

              <div className="space-y-3">
                {complainants.map((c, idx) => (
                  <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                    <div className="flex justify-between items-center text-xs font-bold text-slate-700">
                      <span>#{idx + 1} {is133 ? 'शिकायतकर्ता' : 'प्रथम पक्ष'}</span>
                      {complainants.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setComplainants((p) => p.filter((_, i) => i !== idx))}
                          className="text-red-600 hover:underline inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Remove
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <input
                        value={c.name}
                        onChange={(e) =>
                          setComplainants((p) =>
                            p.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row))
                          )
                        }
                        placeholder="नाम *"
                        className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                      <input
                        value={c.father_or_husband_name}
                        onChange={(e) =>
                          setComplainants((p) =>
                            p.map((row, i) =>
                              i === idx ? { ...row, father_or_husband_name: e.target.value } : row
                            )
                          )
                        }
                        placeholder="पिता / पति का नाम"
                        className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                      <input
                        type="number"
                        min={1}
                        max={120}
                        value={c.age}
                        onChange={(e) =>
                          setComplainants((p) =>
                            p.map((row, i) => (i === idx ? { ...row, age: e.target.value } : row))
                          )
                        }
                        placeholder="आयु (1-120 वर्ष)"
                        className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={c.mobile}
                        onChange={(e) =>
                          setComplainants((p) =>
                            p.map((row, i) =>
                              i === idx ? { ...row, mobile: sanitizeMobileInput(e.target.value) } : row
                            )
                          )
                        }
                        placeholder="मोबाइल संख्या (10 अंक)"
                        className={`px-3 py-2 text-xs border rounded-lg bg-white ${
                          c.mobile && !isValidIndianMobile(c.mobile)
                            ? 'border-red-500 bg-red-50'
                            : 'border-slate-300'
                        }`}
                      />
                      <input
                        value={c.occupation}
                        onChange={(e) =>
                          setComplainants((p) =>
                            p.map((row, i) => (i === idx ? { ...row, occupation: e.target.value } : row))
                          )
                        }
                        placeholder="व्यवसाय (Occupation)"
                        className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                      <input
                        value={c.address}
                        onChange={(e) =>
                          setComplainants((p) =>
                            p.map((row, i) => (i === idx ? { ...row, address: e.target.value } : row))
                          )
                        }
                        placeholder="पूरा पता *"
                        className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-3">
                <h3 className="text-base font-bold text-[#0f2544]">
                  {is133
                    ? 'भाग स: विपक्षीगण का विवरण'
                    : 'भाग ब (2): द्वितीय पक्ष एवं अतिरिक्त हितबद्ध पक्षकार'}
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setOppositeParties((p) => [
                      ...p,
                      {
                        party_role: is133 ? 'opposite_party' : 'additional_interested_party',
                        name: '',
                        father_or_husband_name: '',
                        age: '',
                        address: '',
                        mobile: '',
                        occupation: '',
                        nature_of_involvement: '',
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Interested / Opposite Party
                </button>
              </div>

              <div className="space-y-3">
                {oppositeParties.map((o, idx) => (
                  <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                    <div className="flex justify-between items-center text-xs font-bold text-slate-700">
                      <span>
                        #{idx + 1}{' '}
                        {o.party_role === 'additional_interested_party'
                          ? 'अतिरिक्त हितबद्ध पक्ष (Interested Party)'
                          : is133
                          ? 'विपक्षी'
                          : 'द्वितीय पक्ष'}
                      </span>
                      {oppositeParties.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setOppositeParties((p) => p.filter((_, i) => i !== idx))}
                          className="text-red-600 hover:underline inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Remove
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <input
                        value={o.name}
                        onChange={(e) =>
                          setOppositeParties((p) =>
                            p.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row))
                          )
                        }
                        placeholder="नाम *"
                        className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                      <input
                        value={o.father_or_husband_name}
                        onChange={(e) =>
                          setOppositeParties((p) =>
                            p.map((row, i) =>
                              i === idx ? { ...row, father_or_husband_name: e.target.value } : row
                            )
                          )
                        }
                        placeholder="पिता का नाम"
                        className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                      <input
                        type="number"
                        min={1}
                        max={120}
                        value={o.age}
                        onChange={(e) =>
                          setOppositeParties((p) =>
                            p.map((row, i) => (i === idx ? { ...row, age: e.target.value } : row))
                          )
                        }
                        placeholder="आयु (1-120 वर्ष)"
                        className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={o.mobile}
                        onChange={(e) =>
                          setOppositeParties((p) =>
                            p.map((row, i) =>
                              i === idx ? { ...row, mobile: sanitizeMobileInput(e.target.value) } : row
                            )
                          )
                        }
                        placeholder="मोबाइल संख्या (10 अंक)"
                        className={`px-3 py-2 text-xs border rounded-lg bg-white ${
                          o.mobile && !isValidIndianMobile(o.mobile)
                            ? 'border-red-500 bg-red-50'
                            : 'border-slate-300'
                        }`}
                      />
                      <input
                        value={o.occupation}
                        onChange={(e) =>
                          setOppositeParties((p) =>
                            p.map((row, i) => (i === idx ? { ...row, occupation: e.target.value } : row))
                          )
                        }
                        placeholder="व्यवसाय"
                        className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                      <input
                        value={o.address}
                        onChange={(e) =>
                          setOppositeParties((p) =>
                            p.map((row, i) => (i === idx ? { ...row, address: e.target.value } : row))
                          )
                        }
                        placeholder="पूरा पता *"
                        className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                      <input
                        value={o.nature_of_involvement}
                        onChange={(e) =>
                          setOppositeParties((p) =>
                            p.map((row, i) =>
                              i === idx ? { ...row, nature_of_involvement: e.target.value } : row
                            )
                          )
                        }
                        placeholder="संलिप्तता का स्वरूप (Nature of involvement)"
                        className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 3 FOR 133: NUISANCE CATEGORIES & SPOT INSPECTION */}
        {is133 && step === 3 && (
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-bold text-[#0f2544] border-b border-slate-200 pb-2 mb-3">
                भाग द: लोक न्यूसेंस का स्वरूप (Nature of Public Nuisance)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {NUISANCE_CATEGORIES.map((cat) => {
                  const checked = nuisanceCategories.includes(cat.id);
                  return (
                    <label
                      key={cat.id}
                      className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer text-xs ${
                        checked ? 'bg-blue-50 border-[#0f2544]' : 'bg-white border-slate-200'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setNuisanceCategories((prev) =>
                            e.target.checked ? [...prev, cat.id] : prev.filter((x) => x !== cat.id)
                          )
                        }
                        className="mt-0.5"
                      />
                      <div>
                        <div className="font-semibold text-slate-900">{cat.labelHi}</div>
                        <div className="text-[11px] text-slate-500">{cat.labelEn}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-base font-bold text-[#0f2544] border-b border-slate-200 pb-2">
                भाग इ: मौका मुआयना / स्थलीय निरीक्षण विवरण (Spot Inspection)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <input
                  value={exactLocation}
                  onChange={(e) => setExactLocation(e.target.value)}
                  placeholder="सटीक स्थान (Exact Location)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder="ग्राम / मोहल्ला"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={gramPanchayat}
                  onChange={(e) => setGramPanchayat(e.target.value)}
                  placeholder="ग्राम पंचायत"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={tehsil}
                  onChange={(e) => setTehsil(e.target.value)}
                  placeholder="तहसील"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={natureOfPlace}
                  onChange={(e) => setNatureOfPlace(e.target.value)}
                  placeholder="भूमि / सार्वजनिक स्थल का स्वरूप"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={dimensions}
                  onChange={(e) => setDimensions(e.target.value)}
                  placeholder="अनुमानित माप (Dimensions)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="number"
                  min={0}
                  max={1000000}
                  value={affectedCount}
                  onChange={(e) => setAffectedCount(e.target.value)}
                  placeholder="प्रभावित व्यक्तियों की अनुमानित संख्या"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="datetime-local"
                  value={inspectionDatetime}
                  onChange={(e) => setInspectionDatetime(e.target.value)}
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <textarea
                rows={3}
                value={obstructionDetails}
                onChange={(e) => setObstructionDetails(e.target.value)}
                placeholder="अवरोध / न्यूसेंस का विस्तृत विवरण..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <textarea
                rows={2}
                value={effectOnPublic}
                onChange={(e) => setEffectOnPublic(e.target.value)}
                placeholder="जनसाधारण के आवागमन, स्वास्थ्य अथवा सुरक्षा पर प्रभाव..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />

              <div className="flex flex-wrap gap-6 text-xs">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={nuisanceContinuing}
                    onChange={(e) => setNuisanceContinuing(e.target.checked)}
                  />
                  <span>क्या न्यूसेंस / अवरोध वर्तमान में जारी है?</span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={immediateActionNeeded}
                    onChange={(e) => setImmediateActionNeeded(e.target.checked)}
                  />
                  <span>क्या तत्काल निरोधात्मक कार्रवाई आवश्यक प्रतीत होती है?</span>
                </label>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3 FOR 145: DISPUTED PROPERTY, CATEGORIES & HISTORY */}
        {!is133 && step === 3 && (
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-bold text-[#0f2544] border-b border-slate-200 pb-2 mb-3">
                भाग स: विवादित भूमि / जल सम्पत्ति का विवरण (Disputed Property)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder="ग्राम / मोहल्ला"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={gramPanchayat}
                  onChange={(e) => setGramPanchayat(e.target.value)}
                  placeholder="ग्राम पंचायत"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={tehsil}
                  onChange={(e) => setTehsil(e.target.value)}
                  placeholder="तहसील"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={khasra}
                  onChange={(e) => setKhasra(e.target.value)}
                  placeholder="खसरा संख्या (Khasra No.)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={khata}
                  onChange={(e) => setKhata(e.target.value)}
                  placeholder="खाता संख्या (Khata No.)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={gata}
                  onChange={(e) => setGata(e.target.value)}
                  placeholder="गाटा संख्या (Gata No.)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={totalArea}
                  onChange={(e) => setTotalArea(e.target.value)}
                  placeholder="कुल क्षेत्रफल / रकबा"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <select
                  value={landUseType}
                  onChange={(e) =>
                    setLandUseType(
                      e.target.value as
                        | 'agricultural'
                        | 'residential'
                        | 'commercial'
                        | 'public_land'
                        | 'water_body'
                        | 'mixed'
                    )
                  }
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="agricultural">कृषि भूमि (Agricultural)</option>
                  <option value="residential">आवासीय (Residential)</option>
                  <option value="commercial">व्यावसायिक (Commercial)</option>
                  <option value="water_body">जल स्रोत / तालाब (Water Body)</option>
                  <option value="public_land">सार्वजनिक भूमि</option>
                  <option value="mixed">मिश्रित (Mixed)</option>
                </select>
                <input
                  value={natureOfLand}
                  onChange={(e) => setNatureOfLand(e.target.value)}
                  placeholder="भूमि का स्वरूप"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={landClassification}
                  onChange={(e) => setLandClassification(e.target.value)}
                  placeholder="भूमि वर्गीकरण (भूमिधरी/बंजर आदि)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={boundaryNorth}
                  onChange={(e) => setBoundaryNorth(e.target.value)}
                  placeholder="चौहद्दी - उत्तर (North)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={boundarySouth}
                  onChange={(e) => setBoundarySouth(e.target.value)}
                  placeholder="चौहद्दी - दक्षिण (South)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={boundaryEast}
                  onChange={(e) => setBoundaryEast(e.target.value)}
                  placeholder="चौहद्दी - पूर्व (East)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={boundaryWest}
                  onChange={(e) => setBoundaryWest(e.target.value)}
                  placeholder="चौहद्दी - पश्चिम (West)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={adjacentProperty}
                  onChange={(e) => setAdjacentProperty(e.target.value)}
                  placeholder="समीपवर्ती सम्पत्ति का विवरण"
                  className="sm:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="mt-3 flex flex-col sm:flex-row gap-3 items-start sm:items-center text-xs">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={propConstructionExists}
                    onChange={(e) => setPropConstructionExists(e.target.checked)}
                  />
                  <span>क्या विवादित स्थल पर कोई निर्माण मौजूद है?</span>
                </label>
                {propConstructionExists && (
                  <input
                    value={propConstructionDetails}
                    onChange={(e) => setPropConstructionDetails(e.target.value)}
                    placeholder="निर्माण का विवरण..."
                    className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                )}
              </div>
            </div>

            <div>
              <h3 className="text-base font-bold text-[#0f2544] border-b border-slate-200 pb-2 mb-3">
                भाग द: विवाद की प्रकृति (Nature of Dispute)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {DISPUTE_CATEGORIES.map((cat) => {
                  const checked = disputeCategories.includes(cat.id);
                  return (
                    <label
                      key={cat.id}
                      className={`flex items-start gap-2 p-2.5 rounded-lg border cursor-pointer text-xs ${
                        checked ? 'bg-blue-50 border-[#0f2544]' : 'bg-white border-slate-200'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setDisputeCategories((prev) =>
                            e.target.checked ? [...prev, cat.id] : prev.filter((x) => x !== cat.id)
                          )
                        }
                        className="mt-0.5"
                      />
                      <div>
                        <div className="font-semibold">{cat.labelHi}</div>
                        <div className="text-[11px] text-slate-500">{cat.labelEn}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="text-base font-bold text-[#0f2544] border-b border-slate-200 pb-2 mb-3">
                भाग इ: विवाद का इतिहास (History of Dispute)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  value={disputeHistory.when_began ?? ''}
                  onChange={(e) => setDisputeHistory((p) => ({ ...p, when_began: e.target.value }))}
                  placeholder="विवाद कब प्रारम्भ हुआ?"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={disputeHistory.cause_of_dispute ?? ''}
                  onChange={(e) => setDisputeHistory((p) => ({ ...p, cause_of_dispute: e.target.value }))}
                  placeholder="विवाद का मुख्य कारण"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={disputeHistory.civil_court_case ?? ''}
                  onChange={(e) => setDisputeHistory((p) => ({ ...p, civil_court_case: e.target.value }))}
                  placeholder="दीवानी न्यायालय वाद संख्या / विवरण (यदि कोई हो)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={disputeHistory.previous_sdm_proceedings ?? ''}
                  onChange={(e) =>
                    setDisputeHistory((p) => ({ ...p, previous_sdm_proceedings: e.target.value }))
                  }
                  placeholder="पूर्व एस.डी.एम. / मजिस्ट्रेट कार्यवाही"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={disputeHistory.previous_police_action ?? ''}
                  onChange={(e) =>
                    setDisputeHistory((p) => ({ ...p, previous_police_action: e.target.value }))
                  }
                  placeholder="पूर्व पुलिस कार्यवाही (धारा 107/116/151 या BNSS 126/170 आदि)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={disputeHistory.previous_complaints_or_litigation ?? ''}
                  onChange={(e) =>
                    setDisputeHistory((p) => ({ ...p, previous_complaints_or_litigation: e.target.value }))
                  }
                  placeholder="पूर्व प्रार्थना पत्र अथवा वाद का विवरण"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <textarea
                  rows={2}
                  value={disputeHistory.previous_disputes_details ?? ''}
                  onChange={(e) =>
                    setDisputeHistory((p) => ({ ...p, previous_disputes_details: e.target.value }))
                  }
                  placeholder="पक्षकारों के मध्य पूर्व विवादों का विस्तृत विवरण..."
                  className="sm:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 4 FOR 145: ACTUAL POSSESSION DETAILS & SPOT INSPECTION */}
        {!is133 && step === 4 && (
          <div className="space-y-6">
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950">
              <strong>विधिक निर्देश (धारा 145 / BNSS 164):</strong> यह भाग केवल मौके पर{' '}
              <strong>वास्तविक भौतिक कब्जे (Actual Physical Possession)</strong> और शांति भंग की आशंका के तथ्यों के लिए है। कृपया मालिकाना हक या दीवानी स्वत्व (Title/Ownership) का निर्णय न लिखें।
            </div>

            <div>
              <h3 className="text-base font-bold text-[#0f2544] border-b border-slate-200 pb-2 mb-3">
                भाग फ (अति महत्वपूर्ण): वास्तविक भौतिक कब्जे का विवरण (Actual Possession Details)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <select
                  value={possession.party_in_actual_possession ?? ''}
                  onChange={(e) =>
                    setPossession((p) => ({
                      ...p,
                      party_in_actual_possession: e.target.value as ActualPossessionDetails['party_in_actual_possession'],
                    }))
                  }
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">-- वास्तविक कब्जा किसका पाया गया? --</option>
                  <option value="first_party">प्रथम पक्ष (First Party)</option>
                  <option value="second_party">द्वितीय पक्ष (Second Party)</option>
                  <option value="joint">संयुक्त कब्जा (Joint)</option>
                  <option value="unclear">स्पष्ट नहीं / विवादित (Unclear / Disputed)</option>
                  <option value="vacant">स्थल रिक्त (Vacant)</option>
                </select>
                <input
                  value={possession.party_in_possession_name ?? ''}
                  onChange={(e) => setPossession((p) => ({ ...p, party_in_possession_name: e.target.value }))}
                  placeholder="कब्जाधारी व्यक्ति का नाम"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={possession.nature_of_possession ?? ''}
                  onChange={(e) => setPossession((p) => ({ ...p, nature_of_possession: e.target.value }))}
                  placeholder="कब्जे का स्वरूप (कृषि/आवासीय/बाड़ा आदि)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={possession.claimed_since ?? ''}
                  onChange={(e) => setPossession((p) => ({ ...p, claimed_since: e.target.value }))}
                  placeholder="कब से कब्जा बताया गया"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={possession.cultivating_party ?? ''}
                  onChange={(e) => setPossession((p) => ({ ...p, cultivating_party: e.target.value }))}
                  placeholder="भूमि की जुताई कौन कर रहा है?"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={possession.sown_crop_party ?? ''}
                  onChange={(e) => setPossession((p) => ({ ...p, sown_crop_party: e.target.value }))}
                  placeholder="फसल किसने बोई है?"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={possession.harvested_crop_party ?? ''}
                  onChange={(e) => setPossession((p) => ({ ...p, harvested_crop_party: e.target.value }))}
                  placeholder="फसल किसने काटी है?"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={possession.using_property_party ?? ''}
                  onChange={(e) => setPossession((p) => ({ ...p, using_property_party: e.target.value }))}
                  placeholder="सम्पत्ति का उपयोग कौन कर रहा है?"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={possession.physical_indicators ?? ''}
                  onChange={(e) => setPossession((p) => ({ ...p, physical_indicators: e.target.value }))}
                  placeholder="मौके पर पाये गये भौतिक कब्जे के संकेत"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(possession.construction_or_fencing_exists)}
                    onChange={(e) =>
                      setPossession((p) => ({ ...p, construction_or_fencing_exists: e.target.checked }))
                    }
                  />
                  <span>क्या मौके पर कोई निर्माण या घेराबन्दी (Fencing) मौजूद है?</span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(possession.disputed_by_both_parties)}
                    onChange={(e) =>
                      setPossession((p) => ({ ...p, disputed_by_both_parties: e.target.checked }))
                    }
                  />
                  <span>क्या कब्जा दोनों पक्षों द्वारा विवादित है?</span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(possession.alleged_forcible_dispossession)}
                    onChange={(e) =>
                      setPossession((p) => ({ ...p, alleged_forcible_dispossession: e.target.checked }))
                    }
                  />
                  <span>क्या बलपूर्वक बेदखली (Forcible Dispossession) का आरोप है?</span>
                </label>
                {possession.alleged_forcible_dispossession && (
                  <input
                    type="date"
                    value={possession.alleged_dispossession_date ?? ''}
                    onChange={(e) =>
                      setPossession((p) => ({ ...p, alleged_dispossession_date: e.target.value }))
                    }
                    className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                )}
              </div>

              {possession.construction_or_fencing_exists && (
                <input
                  value={possession.construction_or_fencing_details ?? ''}
                  onChange={(e) =>
                    setPossession((p) => ({ ...p, construction_or_fencing_details: e.target.value }))
                  }
                  placeholder="निर्माण / घेराबन्दी का विवरण..."
                  className="mt-2 w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              )}

              <textarea
                rows={2}
                value={possession.supporting_evidence_notes ?? ''}
                onChange={(e) =>
                  setPossession((p) => ({ ...p, supporting_evidence_notes: e.target.value }))
                }
                placeholder="कब्जे के समर्थन में प्राप्त साक्ष्य / अभिलेख का विवरण..."
                className="mt-3 w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <h3 className="text-base font-bold text-[#0f2544] border-b border-slate-200 pb-2 mb-3">
                भाग ग: मौके की जांच (Spot Inspection Details)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <input
                  type="datetime-local"
                  value={inspectionDatetime}
                  onChange={(e) => setInspectionDatetime(e.target.value)}
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={policeTeamText}
                  onChange={(e) => setPoliceTeamText(e.target.value)}
                  placeholder="पुलिस टीम सदस्य (कॉमा से अलग लिखें)"
                  className="sm:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={physicalCondition}
                  onChange={(e) => setPhysicalCondition(e.target.value)}
                  placeholder="विवादित भूमि की भौतिक स्थिति"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={boundaryMarkings}
                  onChange={(e) => setBoundaryMarkings(e.target.value)}
                  placeholder="मेड़ / सीमा चिह्न"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={cropDetails}
                  onChange={(e) => setCropDetails(e.target.value)}
                  placeholder="फसल का विवरण"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={inspConstructionDetails}
                  onChange={(e) => setInspConstructionDetails(e.target.value)}
                  placeholder="मौके पर निर्माण विवरण"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  value={nearbySummary}
                  onChange={(e) => setNearbySummary(e.target.value)}
                  placeholder="आस-पास के व्यक्तियों के कथन का सार"
                  className="sm:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="mt-3 flex flex-wrap gap-6 text-xs">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={bothPartiesPresent}
                    onChange={(e) => setBothPartiesPresent(e.target.checked)}
                  />
                  <span>मौके पर दोनों पक्ष उपस्थित थे</span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={independentWitnessPresent}
                    onChange={(e) => setIndependentWitnessPresent(e.target.checked)}
                  />
                  <span>स्वतंत्र गवाह उपस्थित थे</span>
                </label>
              </div>
            </div>
          </div>
        )}

        {/* FINAL STEP: (133 STEP 4 OR 145 STEP 5) BREACH OF PEACE (145) + WITNESSES + STATEMENTS + FINDINGS */}
        {((is133 && step === 4) || (!is133 && step === 5)) && (
          <div className="space-y-6">
            {!is133 && (
              <div className="p-4 rounded-xl border border-rose-200 bg-rose-50/40 space-y-3">
                <h3 className="text-base font-bold text-[#0f2544]">
                  भाग ह: परिशांति भंग की आशंका का आकलन (Breach of Peace Assessment)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(breach.likelihood_of_breach_of_peace)}
                      onChange={(e) =>
                        setBreach((p) => ({ ...p, likelihood_of_breach_of_peace: e.target.checked }))
                      }
                    />
                    <span>परिशांति भंग होने की आशंका विद्यमान है</span>
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(breach.parties_threatening_each_other)}
                      onChange={(e) =>
                        setBreach((p) => ({ ...p, parties_threatening_each_other: e.target.checked }))
                      }
                    />
                    <span>पक्षकार एक-दूसरे को धमकी दे रहे हैं</span>
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(breach.previous_physical_altercation)}
                      onChange={(e) =>
                        setBreach((p) => ({ ...p, previous_physical_altercation: e.target.checked }))
                      }
                    />
                    <span>पूर्व में मारपीट / हाथापाई हुई है</span>
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(breach.previous_criminal_case)}
                      onChange={(e) =>
                        setBreach((p) => ({ ...p, previous_criminal_case: e.target.checked }))
                      }
                    />
                    <span>पूर्व आपराधिक मुकदमा पंजीकृत है</span>
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(breach.recent_confrontation)}
                      onChange={(e) =>
                        setBreach((p) => ({ ...p, recent_confrontation: e.target.checked }))
                      }
                    />
                    <span>हाल ही में विवाद / टकराव हुआ है</span>
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(breach.preventive_action_taken)}
                      onChange={(e) =>
                        setBreach((p) => ({ ...p, preventive_action_taken: e.target.checked }))
                      }
                    />
                    <span>निरोधात्मक कार्रवाई की जा चुकी है</span>
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(breach.additional_police_force_required)}
                      onChange={(e) =>
                        setBreach((p) => ({ ...p, additional_police_force_required: e.target.checked }))
                      }
                    />
                    <span>अतिरिक्त पुलिस बल की आवश्यकता</span>
                  </label>
                  <select
                    value={breach.possibility_of_violence ?? 'moderate'}
                    onChange={(e) =>
                      setBreach((p) => ({
                        ...p,
                        possibility_of_violence: e.target.value as BreachOfPeaceAssessment['possibility_of_violence'],
                      }))
                    }
                    className="px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="high">हिंसा की सम्भावना: उच्च (High)</option>
                    <option value="moderate">हिंसा की सम्भावना: मध्यम (Moderate)</option>
                    <option value="low">हिंसा की सम्भावना: निम्न (Low)</option>
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    value={breach.previous_criminal_case_details ?? ''}
                    onChange={(e) =>
                      setBreach((p) => ({ ...p, previous_criminal_case_details: e.target.value }))
                    }
                    placeholder="पूर्व मुकदमे / मारपीट का विवरण..."
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                  <input
                    value={breach.preventive_action_details ?? ''}
                    onChange={(e) =>
                      setBreach((p) => ({ ...p, preventive_action_details: e.target.value }))
                    }
                    placeholder="निरोधात्मक कार्रवाई (BNSS 126/135/170 आदि) का विवरण..."
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              </div>
            )}

            {/* Witnesses */}
            <div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-3">
                <h3 className="text-sm font-bold text-[#0f2544]">गवाहों का विवरण (Witness Details)</h3>
                <button
                  type="button"
                  onClick={() =>
                    setWitnesses((p) => [
                      ...p,
                      {
                        name: '',
                        father_or_husband_name: '',
                        age: '',
                        address: '',
                        mobile: '',
                        occupation: '',
                        witness_type: 'independent',
                        present_at_spot_inspection: true,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Witness
                </button>
              </div>
              {witnesses.map((w, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2 mb-2 p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <input
                    value={w.name}
                    onChange={(e) =>
                      setWitnesses((p) => p.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
                    }
                    placeholder="गवाह का नाम *"
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                  />
                  <input
                    value={w.father_or_husband_name}
                    onChange={(e) =>
                      setWitnesses((p) =>
                        p.map((x, i) => (i === idx ? { ...x, father_or_husband_name: e.target.value } : x))
                      )
                    }
                    placeholder="पिता का नाम"
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                  />
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={w.mobile}
                    onChange={(e) =>
                      setWitnesses((p) =>
                        p.map((x, i) =>
                          i === idx ? { ...x, mobile: sanitizeMobileInput(e.target.value) } : x
                        )
                      )
                    }
                    placeholder="मोबाइल (10 अंक)"
                    className={`px-2.5 py-1.5 text-xs border rounded bg-white ${
                      w.mobile && !isValidIndianMobile(w.mobile)
                        ? 'border-red-500 bg-red-50'
                        : 'border-slate-300'
                    }`}
                  />
                  <input
                    value={w.address}
                    onChange={(e) =>
                      setWitnesses((p) => p.map((x, i) => (i === idx ? { ...x, address: e.target.value } : x)))
                    }
                    placeholder="निवास स्थान"
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                  />
                  <select
                    value={w.witness_type}
                    onChange={(e) =>
                      setWitnesses((p) =>
                        p.map((x, i) =>
                          i === idx ? { ...x, witness_type: e.target.value as WitnessDraft['witness_type'] } : x
                        )
                      )
                    }
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                  >
                    <option value="independent">स्वतंत्र गवाह</option>
                    <option value="complainant_side">प्रथम पक्ष गवाह</option>
                    <option value="opposite_side">द्वितीय पक्ष गवाह</option>
                    <option value="revenue">राजस्व अधिकारी/लेखपाल</option>
                    <option value="official">शासकीय गवाह</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setWitnesses((p) => p.filter((_, i) => i !== idx))}
                    className="text-xs text-red-600 hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            {/* Statements */}
            <div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-3">
                <h3 className="text-sm font-bold text-[#0f2544]">पक्षकारों एवं गवाहों के बयान (Statements)</h3>
                <button
                  type="button"
                  onClick={() =>
                    setStatements((p) => [
                      ...p,
                      {
                        speaker_name: '',
                        speaker_role: 'witness',
                        statement_date: new Date().toISOString().slice(0, 10),
                        statement_text_hi: '',
                        statement_text_raw: '',
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Statement
                </button>
              </div>
              {statements.map((s, idx) => (
                <div key={idx} className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2 mb-2">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      value={s.speaker_name}
                      onChange={(e) =>
                        setStatements((p) =>
                          p.map((x, i) => (i === idx ? { ...x, speaker_name: e.target.value } : x))
                        )
                      }
                      placeholder="बयानकर्ता का नाम"
                      className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                    />
                    <select
                      value={s.speaker_role}
                      onChange={(e) =>
                        setStatements((p) =>
                          p.map((x, i) =>
                            i === idx ? { ...x, speaker_role: e.target.value as StatementDraft['speaker_role'] } : x
                          )
                        )
                      }
                      className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                    >
                      <option value="complainant">शिकायतकर्ता</option>
                      <option value="first_party">प्रथम पक्ष</option>
                      <option value="opposite_party">विपक्षी</option>
                      <option value="second_party">द्वितीय पक्ष</option>
                      <option value="witness">गवाह</option>
                      <option value="nearby_resident">निकटस्थ निवासी</option>
                    </select>
                    <input
                      type="date"
                      max={todayStr}
                      value={s.statement_date}
                      onChange={(e) =>
                        setStatements((p) =>
                          p.map((x, i) => (i === idx ? { ...x, statement_date: e.target.value } : x))
                        )
                      }
                      className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setStatements((p) => p.filter((_, i) => i !== idx))}
                      className="text-xs text-red-600 hover:underline text-left"
                    >
                      Remove Statement
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={s.statement_text_hi}
                    onChange={(e) =>
                      setStatements((p) =>
                        p.map((x, i) => (i === idx ? { ...x, statement_text_hi: e.target.value } : x))
                      )
                    }
                    placeholder="बयान का विवरण (हिन्दी में)..."
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                  />
                </div>
              ))}
            </div>

            {/* Police Findings */}
            <div className="space-y-3">
              <h3 className="text-base font-bold text-[#0f2544] border-b border-slate-200 pb-2">
                पुलिस जांच निष्कर्ष एवं संस्तुति (Police Findings &amp; Recommendation)
              </h3>
              <textarea
                rows={3}
                value={factsVerified}
                onChange={(e) => setFactsVerified(e.target.value)}
                placeholder="जांच के दौरान सत्यापित तथ्य (Facts verified during inquiry)..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
              {is133 && (
                <>
                  <textarea
                    rows={2}
                    value={nuisanceExtent}
                    onChange={(e) => setNuisanceExtent(e.target.value)}
                    placeholder="न्यूसेंस का स्वरूप एवं विस्तार..."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                  <textarea
                    rows={2}
                    value={impactOnPublic}
                    onChange={(e) => setImpactOnPublic(e.target.value)}
                    placeholder="जनसाधारण पर प्रभाव..."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                  <div className="flex flex-wrap gap-6 text-xs">
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={publicRightInvolved}
                        onChange={(e) => setPublicRightInvolved(e.target.checked)}
                      />
                      <span>सार्वजनिक अधिकार / सार्वजनिक स्थान संलिप्त है</span>
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={supportedByEvidence}
                        onChange={(e) => setSupportedByEvidence(e.target.checked)}
                      />
                      <span>शिकायत उपलब्ध साक्ष्यों से समर्थित है</span>
                    </label>
                  </div>
                </>
              )}
              <textarea
                rows={2}
                value={statementsSummary}
                onChange={(e) => setStatementsSummary(e.target.value)}
                placeholder="बयानों का सार..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <textarea
                rows={2}
                value={preventiveTaken}
                onChange={(e) => setPreventiveTaken(e.target.value)}
                placeholder="निरोधात्मक कार्रवाई (यदि की गई हो)..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <textarea
                rows={3}
                value={recommendation}
                onChange={(e) => setRecommendation(e.target.value)}
                placeholder="तर्कसंगत पुलिस अभिमत एवं सक्षम मजिस्ट्रेट के समक्ष संस्तुति (दोषसिद्धि या स्वत्व निर्णय न लिखें)..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-200">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" /> पिछला चरण
          </button>

          <div className="flex items-center gap-2">
            {step < totalSteps && (
              <button
                type="button"
                onClick={handleNextStep}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1e3a6d] text-white text-xs font-semibold hover:bg-[#16345f]"
              >
                <span>अगला चरण</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              disabled={saving}
              onClick={handleSubmit}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#0f2544] hover:bg-[#09182e] disabled:opacity-60 text-white text-xs font-semibold"
            >
              {mode === 'create' ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
              <span>
                {saving
                  ? 'सहेजा जा रहा है...'
                  : mode === 'create'
                  ? 'प्रकरण पंजीकृत करें / Register Case'
                  : 'परिवर्तन सहेजें / Save Changes'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
