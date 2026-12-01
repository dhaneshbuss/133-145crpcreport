-- UP Police Section 133 / 145 (and BNSS 152 / 164) Report Management Portal
-- Phase 2: Normalized PostgreSQL Schema (18 core tables + admin configuration tables)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. DISTRICTS
-- ============================================================================
CREATE TABLE public.districts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_hi TEXT NOT NULL,
  range_name TEXT,
  zone_name TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 2. POLICE STATIONS
-- ============================================================================
CREATE TABLE public.police_stations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  district_id UUID NOT NULL REFERENCES public.districts(id) ON DELETE RESTRICT,
  code TEXT NOT NULL,
  name_en TEXT NOT NULL,
  name_hi TEXT NOT NULL,
  circle_name TEXT,
  tehsil TEXT,
  address TEXT,
  phone TEXT,
  sho_name TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (district_id, code)
);

CREATE INDEX idx_police_stations_district ON public.police_stations(district_id);
CREATE INDEX idx_police_stations_circle ON public.police_stations(district_id, circle_name);

-- ============================================================================
-- 3. PROFILES (RBAC & Jurisdiction)
-- ============================================================================
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  full_name_hi TEXT,
  role TEXT NOT NULL CHECK (role IN ('operator', 'io_si', 'sho', 'co', 'sp', 'admin')),
  designation TEXT NOT NULL,
  designation_hi TEXT,
  pno_badge_number TEXT,
  phone TEXT,
  district_id UUID REFERENCES public.districts(id) ON DELETE SET NULL,
  police_station_id UUID REFERENCES public.police_stations(id) ON DELETE SET NULL,
  circle_name TEXT,
  preferred_language TEXT NOT NULL DEFAULT 'hi' CHECK (preferred_language IN ('hi', 'en')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_profiles_role ON public.profiles(role);
CREATE INDEX idx_profiles_district ON public.profiles(district_id);
CREATE INDEX idx_profiles_ps ON public.profiles(police_station_id);

-- ============================================================================
-- 4. OFFICERS (Directory of Reporting / Investigating Officers)
-- ============================================================================
CREATE TABLE public.officers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  district_id UUID NOT NULL REFERENCES public.districts(id) ON DELETE RESTRICT,
  police_station_id UUID REFERENCES public.police_stations(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  name_hi TEXT,
  rank TEXT NOT NULL,
  rank_hi TEXT,
  pno_number TEXT,
  mobile TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_officers_ps ON public.officers(district_id, police_station_id);

-- ============================================================================
-- 5. CASES (Core Section 133/152 & 145/164 Register)
-- ============================================================================
CREATE TABLE public.cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_number TEXT NOT NULL UNIQUE,
  district_id UUID NOT NULL REFERENCES public.districts(id) ON DELETE RESTRICT,
  police_station_id UUID NOT NULL REFERENCES public.police_stations(id) ON DELETE RESTRICT,
  case_category TEXT NOT NULL CHECK (case_category IN ('public_nuisance', 'land_water_dispute')),
  applicable_provision TEXT NOT NULL CHECK (applicable_provision IN ('crpc_133', 'bnss_152', 'crpc_145', 'bnss_164')),
  provision_rationale TEXT,
  provision_verified BOOLEAN NOT NULL DEFAULT FALSE,
  provision_verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  provision_verified_at TIMESTAMPTZ,
  gd_entry_number TEXT NOT NULL,
  gd_entry_date DATE,
  complaint_number TEXT NOT NULL,
  complaint_date DATE NOT NULL,
  inquiry_date DATE,
  reporting_officer_id UUID REFERENCES public.officers(id) ON DELETE SET NULL,
  reporting_officer_name TEXT NOT NULL,
  reporting_officer_designation TEXT NOT NULL,
  magistrate_court_name TEXT DEFAULT 'उप जिला मजिस्ट्रेट (एस.डी.एम.)',
  status TEXT NOT NULL DEFAULT 'new_case' CHECK (status IN (
    'new_case',
    'draft',
    'inquiry_in_progress',
    'report_prepared',
    'submitted_to_sho',
    'sho_verified',
    'co_reviewed',
    'forwarded_to_magistrate',
    'final_record',
    'returned_for_correction',
    'rejected_closed'
  )),
  nuisance_categories JSONB NOT NULL DEFAULT '[]'::jsonb,
  dispute_categories JSONB NOT NULL DEFAULT '[]'::jsonb,
  dispute_history JSONB NOT NULL DEFAULT '{}'::jsonb,
  actual_possession_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  breach_of_peace_assessment JSONB NOT NULL DEFAULT '{}'::jsonb,
  summary_hi TEXT,
  summary_en TEXT,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  assigned_io_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  current_handler_role TEXT DEFAULT 'operator',
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMPTZ,
  deleted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  deletion_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_cases_district_ps ON public.cases(district_id, police_station_id) WHERE is_deleted = FALSE;
CREATE INDEX idx_cases_status ON public.cases(status) WHERE is_deleted = FALSE;
CREATE INDEX idx_cases_provision ON public.cases(applicable_provision) WHERE is_deleted = FALSE;
CREATE INDEX idx_cases_complaint_date ON public.cases(complaint_date DESC) WHERE is_deleted = FALSE;
CREATE INDEX idx_cases_case_number ON public.cases(case_number);

-- ============================================================================
-- 6. COMPLAINANTS (Complainant / First Party)
-- ============================================================================
CREATE TABLE public.complainants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  party_role TEXT NOT NULL DEFAULT 'complainant' CHECK (party_role IN ('complainant', 'first_party', 'interested_first_party')),
  name TEXT NOT NULL,
  father_or_husband_name TEXT,
  age INTEGER CHECK (age IS NULL OR (age >= 0 AND age <= 125)),
  address TEXT NOT NULL,
  mobile TEXT,
  occupation TEXT,
  statement_summary TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_complainants_case ON public.complainants(case_id);
CREATE INDEX idx_complainants_name ON public.complainants(name);

-- ============================================================================
-- 7. OPPOSITE PARTIES (Opposite Party / Second Party / Additional Interested)
-- ============================================================================
CREATE TABLE public.opposite_parties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  party_role TEXT NOT NULL DEFAULT 'opposite_party' CHECK (party_role IN ('opposite_party', 'second_party', 'additional_interested_party')),
  name TEXT NOT NULL,
  father_name TEXT,
  age INTEGER CHECK (age IS NULL OR (age >= 0 AND age <= 125)),
  address TEXT NOT NULL,
  mobile TEXT,
  occupation TEXT,
  nature_of_involvement TEXT,
  statement_summary TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_opposite_parties_case ON public.opposite_parties(case_id);
CREATE INDEX idx_opposite_parties_name ON public.opposite_parties(name);

-- ============================================================================
-- 8. DISPUTED PROPERTIES (Land / Water / Public Place Details)
-- ============================================================================
CREATE TABLE public.disputed_properties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL UNIQUE REFERENCES public.cases(id) ON DELETE CASCADE,
  village_mohalla TEXT,
  gram_panchayat TEXT,
  tehsil TEXT,
  khasra_number TEXT,
  khata_number TEXT,
  gata_number TEXT,
  total_area TEXT,
  nature_of_land TEXT,
  land_classification TEXT,
  land_use_type TEXT CHECK (land_use_type IS NULL OR land_use_type IN ('agricultural', 'residential', 'commercial', 'public_land', 'water_body', 'mixed')),
  boundary_north TEXT,
  boundary_south TEXT,
  boundary_east TEXT,
  boundary_west TEXT,
  adjacent_property_details TEXT,
  construction_exists BOOLEAN NOT NULL DEFAULT FALSE,
  construction_details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_disputed_properties_village ON public.disputed_properties(village_mohalla);

-- ============================================================================
-- 9. SPOT INSPECTIONS
-- ============================================================================
CREATE TABLE public.spot_inspections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  inspection_datetime TIMESTAMPTZ,
  exact_location TEXT,
  village_mohalla TEXT,
  gram_panchayat TEXT,
  tehsil TEXT,
  nature_of_land_or_place TEXT,
  obstruction_or_nuisance_details TEXT,
  approximate_dimensions TEXT,
  effect_on_general_public TEXT,
  affected_persons_count INTEGER,
  is_nuisance_continuing BOOLEAN DEFAULT FALSE,
  immediate_preventive_action_needed BOOLEAN DEFAULT FALSE,
  police_team_members JSONB NOT NULL DEFAULT '[]'::jsonb,
  both_parties_present BOOLEAN DEFAULT FALSE,
  independent_witnesses_present BOOLEAN DEFAULT FALSE,
  physical_condition_of_land TEXT,
  boundary_markings TEXT,
  crop_details TEXT,
  construction_details TEXT,
  nearby_persons_summary TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_spot_inspections_case ON public.spot_inspections(case_id);

-- ============================================================================
-- 10. WITNESS DETAILS
-- ============================================================================
CREATE TABLE public.witness_details (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  father_or_husband_name TEXT,
  age INTEGER CHECK (age IS NULL OR (age >= 0 AND age <= 125)),
  address TEXT,
  mobile TEXT,
  occupation TEXT,
  witness_type TEXT NOT NULL DEFAULT 'independent' CHECK (witness_type IN ('independent', 'complainant_side', 'opposite_side', 'official', 'revenue')),
  present_at_spot_inspection BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_witness_details_case ON public.witness_details(case_id);

-- ============================================================================
-- 11. WITNESS STATEMENTS
-- ============================================================================
CREATE TABLE public.witness_statements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  witness_id UUID REFERENCES public.witness_details(id) ON DELETE SET NULL,
  speaker_name TEXT NOT NULL,
  speaker_role TEXT NOT NULL CHECK (speaker_role IN ('complainant', 'first_party', 'opposite_party', 'second_party', 'witness', 'nearby_resident')),
  statement_date DATE,
  statement_text_hi TEXT NOT NULL,
  statement_text_raw TEXT,
  recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_witness_statements_case ON public.witness_statements(case_id);

-- ============================================================================
-- 12. EVIDENCE FILES
-- ============================================================================
CREATE TABLE public.evidence_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  district_id UUID NOT NULL REFERENCES public.districts(id) ON DELETE RESTRICT,
  police_station_id UUID NOT NULL REFERENCES public.police_stations(id) ON DELETE RESTRICT,
  file_name TEXT NOT NULL,
  original_file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0),
  evidence_category TEXT NOT NULL CHECK (evidence_category IN (
    'site_photo',
    'video',
    'site_map',
    'revenue_record',
    'complaint_copy',
    'court_order',
    'other_document'
  )),
  storage_path TEXT NOT NULL UNIQUE,
  description TEXT,
  uploaded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_evidence_files_case ON public.evidence_files(case_id) WHERE is_deleted = FALSE;

-- ============================================================================
-- 13. POLICE FINDINGS
-- ============================================================================
CREATE TABLE public.police_findings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL UNIQUE REFERENCES public.cases(id) ON DELETE CASCADE,
  facts_verified TEXT,
  statements_recorded_summary TEXT,
  nature_and_extent_of_nuisance TEXT,
  impact_on_public TEXT,
  public_right_involved BOOLEAN DEFAULT FALSE,
  complaint_supported_by_evidence BOOLEAN DEFAULT FALSE,
  preventive_action_taken TEXT,
  recommendation_with_reasons TEXT,
  conclusion_hi TEXT,
  prepared_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 14. GENERATED REPORTS
-- ============================================================================
CREATE TABLE public.generated_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  report_title TEXT NOT NULL,
  applicable_provision TEXT NOT NULL CHECK (applicable_provision IN ('crpc_133', 'bnss_152', 'crpc_145', 'bnss_164')),
  magistrate_addressed_to TEXT NOT NULL,
  subject_hi TEXT NOT NULL,
  reference_hi TEXT NOT NULL,
  current_version_number INTEGER NOT NULL DEFAULT 1,
  content_sections JSONB NOT NULL DEFAULT '[]'::jsonb,
  content_html TEXT NOT NULL,
  content_markdown TEXT,
  is_ai_draft BOOLEAN NOT NULL DEFAULT FALSE,
  ai_reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ai_reviewed_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'under_review', 'approved', 'forwarded', 'returned')),
  finalized_at TIMESTAMPTZ,
  finalized_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_generated_reports_case ON public.generated_reports(case_id);

-- ============================================================================
-- 15. REPORT VERSIONS
-- ============================================================================
CREATE TABLE public.report_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID NOT NULL REFERENCES public.generated_reports(id) ON DELETE CASCADE,
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  content_sections JSONB NOT NULL DEFAULT '[]'::jsonb,
  content_html TEXT NOT NULL,
  change_summary TEXT,
  is_ai_draft BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (report_id, version_number)
);

CREATE INDEX idx_report_versions_report ON public.report_versions(report_id, version_number DESC);

-- ============================================================================
-- 16. WORKFLOW HISTORY
-- ============================================================================
CREATE TABLE public.workflow_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  action_type TEXT NOT NULL,
  remarks TEXT,
  acted_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  acted_by_role TEXT NOT NULL,
  acted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_workflow_history_case ON public.workflow_history(case_id, acted_at DESC);

-- ============================================================================
-- 17. AUDIT LOGS (Immutable Trail)
-- ============================================================================
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role TEXT,
  district_id UUID REFERENCES public.districts(id) ON DELETE SET NULL,
  police_station_id UUID REFERENCES public.police_stations(id) ON DELETE SET NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  action TEXT NOT NULL,
  old_data JSONB,
  new_data JSONB,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_logs_actor ON public.audit_logs(actor_id, created_at DESC);
CREATE INDEX idx_audit_logs_jurisdiction ON public.audit_logs(district_id, police_station_id, created_at DESC);

-- ============================================================================
-- 18. NOTIFICATIONS
-- ============================================================================
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  case_id UUID REFERENCES public.cases(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'action_required', 'approved', 'returned', 'system')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_recipient ON public.notifications(recipient_id, is_read, created_at DESC);

-- ============================================================================
-- ADMIN CONFIGURATION TABLES (Templates & System Settings)
-- ============================================================================
CREATE TABLE public.report_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provision TEXT NOT NULL CHECK (provision IN ('crpc_133', 'bnss_152', 'crpc_145', 'bnss_164')),
  template_name TEXT NOT NULL,
  template_name_hi TEXT NOT NULL,
  header_template TEXT NOT NULL,
  footer_template TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (provision, template_name)
);

CREATE TABLE public.system_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  description TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- UPDATED_AT TRIGGER FUNCTION
-- ============================================================================
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_districts_updated_at BEFORE UPDATE ON public.districts FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_police_stations_updated_at BEFORE UPDATE ON public.police_stations FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_officers_updated_at BEFORE UPDATE ON public.officers FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_cases_updated_at BEFORE UPDATE ON public.cases FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_complainants_updated_at BEFORE UPDATE ON public.complainants FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_opposite_parties_updated_at BEFORE UPDATE ON public.opposite_parties FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_disputed_properties_updated_at BEFORE UPDATE ON public.disputed_properties FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_spot_inspections_updated_at BEFORE UPDATE ON public.spot_inspections FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_witness_details_updated_at BEFORE UPDATE ON public.witness_details FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_witness_statements_updated_at BEFORE UPDATE ON public.witness_statements FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_police_findings_updated_at BEFORE UPDATE ON public.police_findings FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_generated_reports_updated_at BEFORE UPDATE ON public.generated_reports FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_report_templates_updated_at BEFORE UPDATE ON public.report_templates FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
