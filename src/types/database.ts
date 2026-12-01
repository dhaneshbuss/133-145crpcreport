export type UserRole = 'operator' | 'io_si' | 'sho' | 'co' | 'sp' | 'admin';

export type LegalProvision = 'crpc_133' | 'bnss_152' | 'crpc_145' | 'bnss_164';

export type CaseCategory = 'public_nuisance' | 'land_water_dispute';

export type WorkflowStatus =
  | 'new_case'
  | 'draft'
  | 'inquiry_in_progress'
  | 'report_prepared'
  | 'submitted_to_sho'
  | 'sho_verified'
  | 'co_reviewed'
  | 'forwarded_to_magistrate'
  | 'final_record'
  | 'returned_for_correction'
  | 'rejected_closed';

export type LanguageCode = 'hi' | 'en';

export interface District {
  id: string;
  code: string;
  name_en: string;
  name_hi: string;
  range_name: string | null;
  zone_name: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PoliceStation {
  id: string;
  district_id: string;
  code: string;
  name_en: string;
  name_hi: string;
  circle_name: string | null;
  tehsil: string | null;
  address: string | null;
  phone: string | null;
  sho_name: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  full_name_hi: string | null;
  role: UserRole;
  designation: string;
  designation_hi: string | null;
  pno_badge_number: string | null;
  phone: string | null;
  district_id: string | null;
  police_station_id: string | null;
  circle_name: string | null;
  preferred_language: LanguageCode;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  district?: District | null;
  police_station?: PoliceStation | null;
}

export interface Officer {
  id: string;
  profile_id: string | null;
  district_id: string;
  police_station_id: string | null;
  name: string;
  name_hi: string | null;
  rank: string;
  rank_hi: string | null;
  pno_number: string | null;
  mobile: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DisputeHistory {
  when_began?: string;
  cause_of_dispute?: string;
  previous_complaints_or_litigation?: string;
  civil_court_case?: string;
  previous_police_action?: string;
  previous_sdm_proceedings?: string;
  previous_disputes_details?: string;
}

export interface ActualPossessionDetails {
  party_in_actual_possession?: 'first_party' | 'second_party' | 'joint' | 'unclear' | 'vacant' | '';
  party_in_possession_name?: string;
  nature_of_possession?: string;
  claimed_since?: string;
  cultivating_party?: string;
  sown_crop_party?: string;
  harvested_crop_party?: string;
  using_property_party?: string;
  construction_or_fencing_exists?: boolean;
  construction_or_fencing_details?: string;
  physical_indicators?: string;
  disputed_by_both_parties?: boolean;
  alleged_forcible_dispossession?: boolean;
  alleged_dispossession_date?: string;
  supporting_evidence_notes?: string;
}

export interface BreachOfPeaceAssessment {
  likelihood_of_breach_of_peace?: boolean;
  parties_threatening_each_other?: boolean;
  previous_physical_altercation?: boolean;
  previous_physical_altercation_details?: string;
  previous_criminal_case?: boolean;
  previous_criminal_case_details?: string;
  recent_confrontation?: boolean;
  recent_confrontation_details?: string;
  possibility_of_violence?: 'high' | 'moderate' | 'low' | '';
  preventive_action_taken?: boolean;
  preventive_action_details?: string;
  additional_police_force_required?: boolean;
  additional_force_notes?: string;
}

export interface CaseRecord {
  id: string;
  case_number: string;
  district_id: string;
  police_station_id: string;
  case_category: CaseCategory;
  applicable_provision: LegalProvision;
  provision_rationale: string | null;
  provision_verified: boolean;
  provision_verified_by: string | null;
  provision_verified_at: string | null;
  gd_entry_number: string;
  gd_entry_date: string | null;
  complaint_number: string;
  complaint_date: string;
  inquiry_date: string | null;
  reporting_officer_id: string | null;
  reporting_officer_name: string;
  reporting_officer_designation: string;
  magistrate_court_name: string | null;
  status: WorkflowStatus;
  nuisance_categories: string[];
  dispute_categories: string[];
  dispute_history: DisputeHistory;
  actual_possession_details: ActualPossessionDetails;
  breach_of_peace_assessment: BreachOfPeaceAssessment;
  summary_hi: string | null;
  summary_en: string | null;
  created_by: string;
  assigned_io_id: string | null;
  current_handler_role: string | null;
  is_deleted: boolean;
  deleted_at: string | null;
  deleted_by: string | null;
  deletion_reason: string | null;
  created_at: string;
  updated_at: string;
  district?: District;
  police_station?: PoliceStation;
  complainants?: Complainant[];
  opposite_parties?: OppositeParty[];
  disputed_property?: DisputedProperty | null;
  spot_inspections?: SpotInspection[];
  witness_details?: WitnessDetail[];
  witness_statements?: WitnessStatement[];
  evidence_files?: EvidenceFile[];
  police_findings?: PoliceFindings | null;
  generated_reports?: GeneratedReport[];
  workflow_history?: WorkflowHistory[];
}

export interface Complainant {
  id: string;
  case_id: string;
  party_role: 'complainant' | 'first_party' | 'interested_first_party';
  name: string;
  father_or_husband_name: string | null;
  age: number | null;
  address: string;
  mobile: string | null;
  occupation: string | null;
  statement_summary: string | null;
  is_primary: boolean;
  created_at: string;
  updated_at: string;
}

export interface OppositeParty {
  id: string;
  case_id: string;
  party_role: 'opposite_party' | 'second_party' | 'additional_interested_party';
  name: string;
  father_name: string | null;
  age: number | null;
  address: string;
  mobile: string | null;
  occupation: string | null;
  nature_of_involvement: string | null;
  statement_summary: string | null;
  is_primary: boolean;
  created_at: string;
  updated_at: string;
}

export interface DisputedProperty {
  id: string;
  case_id: string;
  village_mohalla: string | null;
  gram_panchayat: string | null;
  tehsil: string | null;
  khasra_number: string | null;
  khata_number: string | null;
  gata_number: string | null;
  total_area: string | null;
  nature_of_land: string | null;
  land_classification: string | null;
  land_use_type: 'agricultural' | 'residential' | 'commercial' | 'public_land' | 'water_body' | 'mixed' | null;
  boundary_north: string | null;
  boundary_south: string | null;
  boundary_east: string | null;
  boundary_west: string | null;
  adjacent_property_details: string | null;
  construction_exists: boolean;
  construction_details: string | null;
  created_at: string;
  updated_at: string;
}

export interface SpotInspection {
  id: string;
  case_id: string;
  inspection_datetime: string | null;
  exact_location: string | null;
  village_mohalla: string | null;
  gram_panchayat: string | null;
  tehsil: string | null;
  nature_of_land_or_place: string | null;
  obstruction_or_nuisance_details: string | null;
  approximate_dimensions: string | null;
  effect_on_general_public: string | null;
  affected_persons_count: number | null;
  is_nuisance_continuing: boolean;
  immediate_preventive_action_needed: boolean;
  police_team_members: string[];
  both_parties_present: boolean;
  independent_witnesses_present: boolean;
  physical_condition_of_land: string | null;
  boundary_markings: string | null;
  crop_details: string | null;
  construction_details: string | null;
  nearby_persons_summary: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface WitnessDetail {
  id: string;
  case_id: string;
  name: string;
  father_or_husband_name: string | null;
  age: number | null;
  address: string | null;
  mobile: string | null;
  occupation: string | null;
  witness_type: 'independent' | 'complainant_side' | 'opposite_side' | 'official' | 'revenue';
  present_at_spot_inspection: boolean;
  created_at: string;
  updated_at: string;
}

export interface WitnessStatement {
  id: string;
  case_id: string;
  witness_id: string | null;
  speaker_name: string;
  speaker_role: 'complainant' | 'first_party' | 'opposite_party' | 'second_party' | 'witness' | 'nearby_resident';
  statement_date: string | null;
  statement_text_hi: string;
  statement_text_raw: string | null;
  recorded_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface EvidenceFile {
  id: string;
  case_id: string;
  district_id: string;
  police_station_id: string;
  file_name: string;
  original_file_name: string;
  mime_type: string;
  file_size_bytes: number;
  evidence_category:
    | 'site_photo'
    | 'video'
    | 'site_map'
    | 'revenue_record'
    | 'complaint_copy'
    | 'court_order'
    | 'other_document';
  storage_path: string;
  description: string | null;
  uploaded_by: string;
  is_deleted: boolean;
  deleted_at: string | null;
  created_at: string;
}

export interface PoliceFindings {
  id: string;
  case_id: string;
  facts_verified: string | null;
  statements_recorded_summary: string | null;
  nature_and_extent_of_nuisance: string | null;
  impact_on_public: string | null;
  public_right_involved: boolean;
  complaint_supported_by_evidence: boolean;
  preventive_action_taken: string | null;
  recommendation_with_reasons: string | null;
  conclusion_hi: string | null;
  prepared_by: string | null;
  verified_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReportSectionBlock {
  key: string;
  heading_hi: string;
  body_hi: string;
}

export interface GeneratedReport {
  id: string;
  case_id: string;
  report_title: string;
  applicable_provision: LegalProvision;
  magistrate_addressed_to: string;
  subject_hi: string;
  reference_hi: string;
  current_version_number: number;
  content_sections: ReportSectionBlock[];
  content_html: string;
  content_markdown: string | null;
  is_ai_draft: boolean;
  ai_reviewed_by: string | null;
  ai_reviewed_at: string | null;
  status: 'draft' | 'under_review' | 'approved' | 'forwarded' | 'returned';
  finalized_at: string | null;
  finalized_by: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface ReportVersion {
  id: string;
  report_id: string;
  case_id: string;
  version_number: number;
  content_sections: ReportSectionBlock[];
  content_html: string;
  change_summary: string | null;
  is_ai_draft: boolean;
  created_by: string;
  created_at: string;
}

export interface WorkflowHistory {
  id: string;
  case_id: string;
  from_status: string | null;
  to_status: string;
  action_type: string;
  remarks: string | null;
  acted_by: string;
  acted_by_role: string;
  acted_at: string;
  actor?: { full_name: string; full_name_hi: string | null; designation: string } | null;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_role: string | null;
  district_id: string | null;
  police_station_id: string | null;
  entity_type: string;
  entity_id: string | null;
  action: string;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

export interface Notification {
  id: string;
  recipient_id: string;
  case_id: string | null;
  title: string;
  message: string;
  type: 'info' | 'action_required' | 'approved' | 'returned' | 'system';
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface ReportTemplate {
  id: string;
  provision: LegalProvision;
  template_name: string;
  template_name_hi: string;
  header_template: string;
  footer_template: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}
