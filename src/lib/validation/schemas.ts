import { z } from 'zod';
import {
  isValidIndianMobile,
  isValidIsoDate,
  isValidPersonName,
  isValidReferenceNumber,
} from './field-rules';

export const legalProvisionSchema = z.enum(['crpc_133', 'bnss_152', 'crpc_145', 'bnss_164']);
export const caseCategorySchema = z.enum(['public_nuisance', 'land_water_dispute']);
export const userRoleSchema = z.enum(['operator', 'io_si', 'sho', 'co', 'sp', 'admin']);
export const workflowStatusSchema = z.enum([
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
  'rejected_closed',
]);

const optionalMobileSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine((v) => v === null || isValidIndianMobile(v), {
    message:
      'मोबाइल नंबर ठीक 10 अंकों का होना चाहिए (6-9 से प्रारम्भ) / Mobile must be 10 digits starting with 6-9',
  });

const personNameSchema = z
  .string()
  .trim()
  .refine((v) => isValidPersonName(v), {
    message: 'वैध नाम दर्ज करें (अंक या विशेष चिह्न मान्य नहीं) / Enter a valid name without digits',
  });

const optionalPersonNameSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine((v) => v === null || isValidPersonName(v), {
    message: 'वैध नाम दर्ज करें (अंक या विशेष चिह्न मान्य नहीं) / Enter a valid name without digits',
  });

const optionalAgeSchema = z.preprocess(
  (v) => (v === '' || v === undefined || v === null ? null : v),
  z.coerce
    .number()
    .int('आयु पूर्ण संख्या में होनी चाहिए')
    .min(1, 'आयु 1 से 120 वर्ष के बीच होनी चाहिए')
    .max(120, 'आयु 1 से 120 वर्ष के बीच होनी चाहिए')
    .nullable()
);

const requiredPastOrTodayDateSchema = z
  .string()
  .trim()
  .refine((v) => isValidIsoDate(v, { allowFuture: false }), {
    message: 'वैध दिनांक (YYYY-MM-DD, भविष्य की तिथि नहीं) दर्ज करें / Enter a valid non-future date',
  });

const optionalPastOrTodayDateSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine((v) => v === null || isValidIsoDate(v, { allowFuture: false }), {
    message: 'वैध दिनांक (YYYY-MM-DD, भविष्य की तिथि नहीं) दर्ज करें / Enter a valid non-future date',
  });

const referenceNumberSchema = z
  .string()
  .trim()
  .refine((v) => isValidReferenceNumber(v), {
    message: 'वैध संख्या दर्ज करें / Enter a valid alphanumeric reference number',
  });

export const partyRoleSchema = z.enum([
  'complainant',
  'first_party',
  'interested_first_party',
  'opposite_party',
  'second_party',
  'additional_interested_party',
]);
export const complainantRoleSchema = z.enum(['complainant', 'first_party', 'interested_first_party']);
export const oppositePartyRoleSchema = z.enum([
  'opposite_party',
  'second_party',
  'additional_interested_party',
]);

export const partyInputSchema = z.object({
  id: z.string().uuid().optional(),
  party_role: partyRoleSchema,
  name: personNameSchema,
  father_or_husband_name: optionalPersonNameSchema,
  father_name: optionalPersonNameSchema,
  age: optionalAgeSchema.optional(),
  address: z.string().trim().min(3, 'पूरा पता कम से कम 3 अक्षरों का होना चाहिए / Address is required').max(500),
  mobile: optionalMobileSchema,
  occupation: z.string().trim().max(150).optional().nullable(),
  nature_of_involvement: z.string().trim().max(500).optional().nullable(),
  statement_summary: z.string().trim().max(2000).optional().nullable(),
  is_primary: z.boolean().optional().default(true),
});

export const disputedPropertySchema = z.object({
  village_mohalla: z.string().trim().max(200).optional().nullable(),
  gram_panchayat: z.string().trim().max(200).optional().nullable(),
  tehsil: z.string().trim().max(200).optional().nullable(),
  khasra_number: z.string().trim().max(100).optional().nullable(),
  khata_number: z.string().trim().max(100).optional().nullable(),
  gata_number: z.string().trim().max(100).optional().nullable(),
  total_area: z.string().trim().max(100).optional().nullable(),
  nature_of_land: z.string().trim().max(200).optional().nullable(),
  land_classification: z.string().trim().max(200).optional().nullable(),
  land_use_type: z
    .enum(['agricultural', 'residential', 'commercial', 'public_land', 'water_body', 'mixed'])
    .optional()
    .nullable(),
  boundary_north: z.string().trim().max(200).optional().nullable(),
  boundary_south: z.string().trim().max(200).optional().nullable(),
  boundary_east: z.string().trim().max(200).optional().nullable(),
  boundary_west: z.string().trim().max(200).optional().nullable(),
  adjacent_property_details: z.string().trim().max(500).optional().nullable(),
  construction_exists: z.boolean().optional().default(false),
  construction_details: z.string().trim().max(1000).optional().nullable(),
});

export const spotInspectionSchema = z.object({
  id: z.string().uuid().optional(),
  inspection_datetime: z.string().optional().nullable(),
  exact_location: z.string().trim().max(500).optional().nullable(),
  village_mohalla: z.string().trim().max(200).optional().nullable(),
  gram_panchayat: z.string().trim().max(200).optional().nullable(),
  tehsil: z.string().trim().max(200).optional().nullable(),
  nature_of_land_or_place: z.string().trim().max(300).optional().nullable(),
  obstruction_or_nuisance_details: z.string().trim().max(2000).optional().nullable(),
  approximate_dimensions: z.string().trim().max(200).optional().nullable(),
  effect_on_general_public: z.string().trim().max(1500).optional().nullable(),
  affected_persons_count: z.preprocess(
    (v) => (v === '' || v === undefined || v === null ? null : v),
    z.coerce.number().int().min(0).max(1000000).nullable()
  ).optional(),
  is_nuisance_continuing: z.boolean().optional().default(false),
  immediate_preventive_action_needed: z.boolean().optional().default(false),
  police_team_members: z.array(z.string()).optional().default([]),
  both_parties_present: z.boolean().optional().default(false),
  independent_witnesses_present: z.boolean().optional().default(false),
  physical_condition_of_land: z.string().trim().max(1500).optional().nullable(),
  boundary_markings: z.string().trim().max(500).optional().nullable(),
  crop_details: z.string().trim().max(500).optional().nullable(),
  construction_details: z.string().trim().max(500).optional().nullable(),
  nearby_persons_summary: z.string().trim().max(1500).optional().nullable(),
});

export const witnessDetailSchema = z.object({
  id: z.string().uuid().optional(),
  name: personNameSchema,
  father_or_husband_name: optionalPersonNameSchema,
  age: optionalAgeSchema.optional(),
  address: z.string().trim().max(500).optional().nullable(),
  mobile: optionalMobileSchema,
  occupation: z.string().trim().max(150).optional().nullable(),
  witness_type: z
    .enum(['independent', 'complainant_side', 'opposite_side', 'official', 'revenue'])
    .default('independent'),
  present_at_spot_inspection: z.boolean().default(false),
});

export const witnessStatementSchema = z.object({
  id: z.string().uuid().optional(),
  witness_id: z.string().uuid().optional().nullable(),
  speaker_name: personNameSchema,
  speaker_role: z.enum([
    'complainant',
    'first_party',
    'opposite_party',
    'second_party',
    'witness',
    'nearby_resident',
  ]),
  statement_date: optionalPastOrTodayDateSchema,
  statement_text_hi: z.string().trim().min(5, 'बयान कम से कम 5 अक्षरों का होना चाहिए / Statement text is required').max(5000),
  statement_text_raw: z.string().trim().max(5000).optional().nullable(),
});

export const policeFindingsSchema = z.object({
  facts_verified: z.string().trim().max(4000).optional().nullable(),
  statements_recorded_summary: z.string().trim().max(4000).optional().nullable(),
  nature_and_extent_of_nuisance: z.string().trim().max(2000).optional().nullable(),
  impact_on_public: z.string().trim().max(2000).optional().nullable(),
  public_right_involved: z.boolean().optional().default(false),
  complaint_supported_by_evidence: z.boolean().optional().default(false),
  preventive_action_taken: z.string().trim().max(2000).optional().nullable(),
  recommendation_with_reasons: z.string().trim().max(3000).optional().nullable(),
  conclusion_hi: z.string().trim().max(4000).optional().nullable(),
});

export const casePayloadSchema = z.object({
  district_id: z.string().uuid(),
  police_station_id: z.string().uuid(),
  case_category: caseCategorySchema,
  applicable_provision: legalProvisionSchema,
  provision_rationale: z.string().trim().max(1000).optional().nullable(),
  gd_entry_number: referenceNumberSchema,
  gd_entry_date: optionalPastOrTodayDateSchema,
  complaint_number: referenceNumberSchema,
  complaint_date: requiredPastOrTodayDateSchema,
  inquiry_date: optionalPastOrTodayDateSchema,
  reporting_officer_name: personNameSchema,
  reporting_officer_designation: z.string().trim().min(2, 'Designation is required').max(150),
  magistrate_court_name: z.string().trim().max(250).optional().nullable(),
  nuisance_categories: z.array(z.string()).optional().default([]),
  dispute_categories: z.array(z.string()).optional().default([]),
  dispute_history: z.record(z.unknown()).optional().default({}),
  actual_possession_details: z.record(z.unknown()).optional().default({}),
  breach_of_peace_assessment: z.record(z.unknown()).optional().default({}),
  complainants: z
    .array(partyInputSchema.extend({ party_role: complainantRoleSchema }))
    .min(1, 'At least one complainant / first party is required'),
  opposite_parties: z
    .array(partyInputSchema.extend({ party_role: oppositePartyRoleSchema }))
    .optional()
    .default([]),
  disputed_property: disputedPropertySchema.optional().nullable(),
  spot_inspection: spotInspectionSchema.optional().nullable(),
  witnesses: z.array(witnessDetailSchema).optional().default([]),
  statements: z.array(witnessStatementSchema).optional().default([]),
  police_findings: policeFindingsSchema.optional().nullable(),
});

export const verifyProvisionSchema = z.object({
  applicable_provision: legalProvisionSchema,
  provision_rationale: z.string().trim().min(5, 'Rationale is required when verifying legal provision').max(1000),
});

export const workflowTransitionSchema = z.object({
  target_status: workflowStatusSchema,
  remarks: z.string().trim().max(2000).optional(),
});

export const saveReportSchema = z.object({
  report_title: z.string().trim().min(3).max(300),
  applicable_provision: legalProvisionSchema,
  magistrate_addressed_to: z.string().trim().min(3).max(300),
  subject_hi: z.string().trim().min(5).max(500),
  reference_hi: z.string().trim().min(3).max(500),
  content_sections: z.array(
    z.object({
      key: z.string().min(1),
      heading_hi: z.string().min(1),
      body_hi: z.string(),
    })
  ),
  content_html: z.string().min(10),
  content_markdown: z.string().optional().nullable(),
  change_summary: z.string().trim().max(500).optional().nullable(),
  is_ai_draft: z.boolean().optional().default(false),
  mark_ai_reviewed: z.boolean().optional().default(false),
  finalize: z.boolean().optional().default(false),
});

export const createUserSchema = z.object({
  email: z.string().email('वैध ईमेल पता दर्ज करें / Enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  full_name: personNameSchema,
  full_name_hi: optionalPersonNameSchema,
  role: userRoleSchema,
  designation: z.string().trim().min(2).max(150),
  designation_hi: z.string().trim().max(150).optional().nullable(),
  pno_badge_number: z.string().trim().max(50).optional().nullable(),
  phone: optionalMobileSchema,
  district_id: z.string().uuid().optional().nullable(),
  police_station_id: z.string().uuid().optional().nullable(),
  circle_name: z.string().trim().max(150).optional().nullable(),
  preferred_language: z.enum(['hi', 'en']).default('hi'),
});

export const aiAssistantSchema = z.object({
  mode: z.enum([
    'polish_hindi',
    'chronological_arrange',
    'completeness_check',
    'inconsistency_check',
    'summarize_witnesses',
    'suggest_questions',
    'senior_officer_summary',
    'draft_report_section',
  ]),
  case_id: z.string().uuid().optional(),
  input_text: z.string().max(15000).optional(),
  case_payload: z.record(z.unknown()).optional(),
});
