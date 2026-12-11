import { describe, expect, it } from 'vitest';
import { runPoliceAiAssistant } from '@/lib/ai/assistant';
import { canPerformAction, isWithinJurisdiction } from '@/lib/auth/rbac';
import { getAdvisoryProvisionNote } from '@/lib/constants/legal';
import { canTransitionStatus } from '@/lib/constants/workflow';
import { generateOfficialDocxBuffer } from '@/lib/reports/docx-export';
import { generateFormalHindiReport } from '@/lib/reports/hindi-report-generator';
import { getSupabasePublicConfig, getSupabaseServiceRoleKey } from '@/lib/supabase/env';
import { sanitizeMobileInput } from '@/lib/validation/field-rules';
import { casePayloadSchema, partyInputSchema, verifyProvisionSchema } from '@/lib/validation/schemas';
import type { CaseRecord, Profile } from '@/types/database';

function makeProfile(overrides: Partial<Profile>): Profile {
  return {
    id: 'user-1',
    email: 'test@uppolice.gov.in',
    full_name: 'Test Officer',
    full_name_hi: 'परीक्षण अधिकारी',
    role: 'operator',
    designation: 'Operator',
    designation_hi: null,
    pno_badge_number: null,
    phone: null,
    district_id: 'dist-vns',
    police_station_id: 'ps-lanka',
    circle_name: null,
    preferred_language: 'hi',
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

describe('Legal Provision Rules (CrPC vs BNSS)', () => {
  it('flags pre-BNSS complaint mistakenly set to BNSS without auto-converting', () => {
    const note = getAdvisoryProvisionNote('bnss_152', '2024-05-10');
    expect(note.isAdvisoryMismatch).toBe(true);
    expect(note.messageEn).toContain('Do not automatically convert old CrPC matters');
  });

  it('does not flag pre-BNSS complaint kept on CrPC 145', () => {
    const note = getAdvisoryProvisionNote('crpc_145', '2023-11-15');
    expect(note.isAdvisoryMismatch).toBe(false);
  });
});

describe('RBAC & District/Station Jurisdiction Isolation', () => {
  it('isolates operator/io_si/sho strictly to their own station', () => {
    const sho = makeProfile({ role: 'sho', district_id: 'dist-vns', police_station_id: 'ps-lanka' });
    expect(isWithinJurisdiction(sho, 'dist-vns', 'ps-lanka')).toBe(true);
    expect(isWithinJurisdiction(sho, 'dist-vns', 'ps-bhelupur')).toBe(false);
    expect(isWithinJurisdiction(sho, 'dist-gzp', 'ps-lanka')).toBe(false);
  });

  it('scopes CO to assigned circle within district and SP to entire district', () => {
    const co = makeProfile({
      role: 'co',
      district_id: 'dist-vns',
      police_station_id: null,
      circle_name: 'Bhelupur Circle',
    });
    expect(isWithinJurisdiction(co, 'dist-vns', 'ps-lanka', 'Bhelupur Circle')).toBe(true);
    expect(isWithinJurisdiction(co, 'dist-vns', 'ps-cantt', 'Cantt Circle')).toBe(false);

    const sp = makeProfile({ role: 'sp', district_id: 'dist-vns', police_station_id: null });
    expect(isWithinJurisdiction(sp, 'dist-vns', 'ps-cantt', 'Cantt Circle')).toBe(true);
    expect(isWithinJurisdiction(sp, 'dist-gzp', 'ps-kotw', 'Sadar Circle')).toBe(false);
  });

  it('enforces role action permissions strictly', () => {
    expect(canPerformAction('operator', 'create_case')).toBe(true);
    expect(canPerformAction('operator', 'sho_verify')).toBe(false);
    expect(canPerformAction('operator', 'manage_users_settings')).toBe(false);
    expect(canPerformAction('io_si', 'edit_inquiry_findings')).toBe(true);
    expect(canPerformAction('sho', 'sho_verify')).toBe(true);
    expect(canPerformAction('co', 'co_review')).toBe(true);
    expect(canPerformAction('co', 'create_case')).toBe(false);
    expect(canPerformAction('admin', 'manage_users_settings')).toBe(true);
  });
});

describe('Workflow Transition State Machine', () => {
  it('blocks unauthorized role transitions and requires remarks for return/closure', () => {
    expect(canTransitionStatus('submitted_to_sho', 'sho_verified', 'operator')).toBeNull();
    expect(canTransitionStatus('submitted_to_sho', 'sho_verified', 'sho')).not.toBeNull();
    expect(canTransitionStatus('sho_verified', 'co_reviewed', 'sho')).toBeNull();
    expect(canTransitionStatus('sho_verified', 'co_reviewed', 'co')).not.toBeNull();

    const retRule = canTransitionStatus('submitted_to_sho', 'returned_for_correction', 'sho');
    expect(retRule?.requiresRemarks).toBe(true);
  });
});

describe('Smart Hindi Report Generator & DOCX Export', () => {
  it('generates Section 145 / BNSS 164 report with all 11 required Hindi headings and neutral title disclaimer', async () => {
    const sample145: CaseRecord = {
      id: 'case-145',
      case_number: 'UP/VNS/LANKA/2026/164/0001',
      district_id: 'dist-vns',
      police_station_id: 'ps-lanka',
      case_category: 'land_water_dispute',
      applicable_provision: 'bnss_164',
      provision_rationale: 'Complaint filed in 2026 under BNSS',
      provision_verified: true,
      provision_verified_by: 'sho-1',
      provision_verified_at: new Date().toISOString(),
      gd_entry_number: 'GD-24',
      gd_entry_date: '2026-11-20',
      complaint_number: 'APP-101/2026',
      complaint_date: '2026-11-20',
      inquiry_date: '2026-11-22',
      reporting_officer_id: null,
      reporting_officer_name: 'राम कुमार वर्मा',
      reporting_officer_designation: 'उप निरीक्षक',
      magistrate_court_name: 'उप जिला मजिस्ट्रेट, सदर वाराणसी',
      status: 'report_prepared',
      nuisance_categories: [],
      dispute_categories: ['land_possession_dispute', 'boundary_dispute'],
      dispute_history: {
        when_began: 'अक्टूबर 2026 से',
        cause_of_dispute: 'मेड़ काटने को लेकर विवाद',
      },
      actual_possession_details: {
        party_in_actual_possession: 'first_party',
        party_in_possession_name: 'रमेश यादव',
        cultivating_party: 'रमेश यादव',
        disputed_by_both_parties: true,
      },
      breach_of_peace_assessment: {
        likelihood_of_breach_of_peace: true,
        possibility_of_violence: 'high',
        preventive_action_taken: true,
        preventive_action_details: 'BNSS धारा 126/135 के तहत पाबन्द किया गया',
      },
      summary_hi: null,
      summary_en: null,
      created_by: 'op-1',
      assigned_io_id: 'io-1',
      current_handler_role: 'io_si',
      is_deleted: false,
      deleted_at: null,
      deleted_by: null,
      deletion_reason: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      district: {
        id: 'dist-vns',
        code: 'VNS',
        name_en: 'Varanasi',
        name_hi: 'वाराणसी',
        range_name: null,
        zone_name: null,
        is_active: true,
        created_at: '',
        updated_at: '',
      },
      police_station: {
        id: 'ps-lanka',
        district_id: 'dist-vns',
        code: 'LANKA',
        name_en: 'Lanka',
        name_hi: 'लंका',
        circle_name: 'Bhelupur Circle',
        tehsil: 'Sadar',
        address: null,
        phone: null,
        sho_name: null,
        is_active: true,
        created_at: '',
        updated_at: '',
      },
      complainants: [
        {
          id: 'c1',
          case_id: 'case-145',
          party_role: 'first_party',
          name: 'रमेश यादव',
          father_or_husband_name: 'सोहन यादव',
          age: 45,
          address: 'ग्राम सीर गोवर्धनपुर, वाराणसी',
          mobile: '9876543210',
          occupation: 'कृषि',
          statement_summary: null,
          is_primary: true,
          created_at: '',
          updated_at: '',
        },
      ],
      opposite_parties: [
        {
          id: 'o1',
          case_id: 'case-145',
          party_role: 'second_party',
          name: 'महेश सिंह',
          father_name: 'राजेश सिंह',
          age: 48,
          address: 'ग्राम सीर गोवर्धनपुर, वाराणसी',
          mobile: null,
          occupation: 'कृषि',
          nature_of_involvement: 'कब्जा प्रयास',
          statement_summary: null,
          is_primary: true,
          created_at: '',
          updated_at: '',
        },
      ],
      disputed_property: {
        id: 'p1',
        case_id: 'case-145',
        village_mohalla: 'सीर गोवर्धनपुर',
        gram_panchayat: 'सीर गोवर्धनपुर',
        tehsil: 'सदर',
        khasra_number: '112',
        khata_number: '45',
        gata_number: '112क',
        total_area: '0.25 हेक्टेयर',
        nature_of_land: 'कृषि भूमि',
        land_classification: 'संक्रमणीय भूमिधर',
        land_use_type: 'agricultural',
        boundary_north: 'चक मार्ग',
        boundary_south: 'खेत रामलाल',
        boundary_east: 'नाली',
        boundary_west: 'खेत शिवप्रसाद',
        adjacent_property_details: null,
        construction_exists: false,
        construction_details: null,
        created_at: '',
        updated_at: '',
      },
    };

    const report = generateFormalHindiReport(sample145);
    expect(report.sections).toHaveLength(11);
    expect(report.sections[0].heading_hi).toBe('1. प्रारम्भिक विवरण');
    expect(report.sections[6].heading_hi).toBe('7. वास्तविक भौतिक कब्जे की स्थिति');
    expect(report.sections[10].heading_hi).toBe('11. निष्कर्ष एवं सक्षम मजिस्ट्रेट के समक्ष संस्तुति');
    expect(report.contentHtml).toContain('उत्तर प्रदेश पुलिस');
    expect(report.contentHtml).toContain('स्वत्व');

    const docxBuffer = await generateOfficialDocxBuffer({
      districtHi: 'वाराणसी',
      policeStationHi: 'लंका',
      caseNumber: sample145.case_number,
      magistrateAddressedTo: report.magistrateAddressedTo,
      subjectHi: report.subjectHi,
      referenceHi: report.referenceHi,
      sections: report.sections,
      officerName: sample145.reporting_officer_name,
      officerDesignation: sample145.reporting_officer_designation,
      reportDate: '01.12.2026',
      attachments: [],
    });
    expect(docxBuffer.byteLength).toBeGreaterThan(2000);
    // DOCX is a ZIP archive starting with PK
    expect(docxBuffer.subarray(0, 2).toString('utf8')).toBe('PK');
  });

  it('AI assistant always returns DRAFT disclaimer and detects missing fields', async () => {
    const res = await runPoliceAiAssistant({
      mode: 'completeness_check',
      casePayload: { case_category: 'land_water_dispute' },
    });
    expect(res.isAiDraft).toBe(true);
    expect(res.missingFields?.length).toBeGreaterThan(0);
    expect(res.disclaimerEn).toContain('DRAFT ONLY');
  });
});

describe('Input Validation Schemas', () => {
  it('rejects invalid provision verification without rationale', () => {
    const bad = verifyProvisionSchema.safeParse({
      applicable_provision: 'crpc_133',
      provision_rationale: 'ok',
    });
    expect(bad.success).toBe(false);
  });

  it('rejects case creation without complainants', () => {
    const bad = casePayloadSchema.safeParse({
      district_id: '00000000-0000-0000-0000-000000000001',
      police_station_id: '00000000-0000-0000-0000-000000000002',
      case_category: 'public_nuisance',
      applicable_provision: 'bnss_152',
      gd_entry_number: 'GD-1',
      complaint_number: 'C-1',
      complaint_date: '2026-12-01',
      reporting_officer_name: 'SI Test',
      reporting_officer_designation: 'SI',
      complainants: [],
    });
    expect(bad.success).toBe(false);
  });

  it('rejects garbage mobile numbers (<10, >10, letters, invalid prefix) and accepts valid 10-digit Indian mobiles', () => {
    const baseParty = {
      party_role: 'complainant',
      name: 'रामेश्वर यादव',
      address: 'ग्राम अनपरा, सोनभद्र',
    };

    // < 10 digits
    expect(partyInputSchema.safeParse({ ...baseParty, mobile: '94544042' }).success).toBe(false);
    // > 10 digits
    expect(partyInputSchema.safeParse({ ...baseParty, mobile: '945440427211' }).success).toBe(false);
    // letters / garbage
    expect(partyInputSchema.safeParse({ ...baseParty, mobile: '94544abc72' }).success).toBe(false);
    // invalid starting digit (0-5)
    expect(partyInputSchema.safeParse({ ...baseParty, mobile: '1234567890' }).success).toBe(false);
    // valid 10-digit Indian mobile & empty optional mobile
    expect(partyInputSchema.safeParse({ ...baseParty, mobile: '9454404272' }).success).toBe(true);
    expect(partyInputSchema.safeParse({ ...baseParty, mobile: '' }).success).toBe(true);
    expect(sanitizeMobileInput('abc94-5440 427299')).toBe('9454404272');
  });

  it('rejects garbage person names (digits/symbols), out-of-range ages, and future/invalid complaint dates', () => {
    const baseParty = {
      party_role: 'complainant',
      name: 'रमेश सिंह',
      address: 'थाना चोपन, सोनभद्र',
    };

    expect(partyInputSchema.safeParse({ ...baseParty, name: '123456' }).success).toBe(false);
    expect(partyInputSchema.safeParse({ ...baseParty, name: '@@@###' }).success).toBe(false);
    expect(partyInputSchema.safeParse({ ...baseParty, name: '०००' }).success).toBe(false);
    expect(
      partyInputSchema.safeParse({
        ...baseParty,
        father_or_husband_name: 'स्व० रामलखन यादव',
      }).success
    ).toBe(true);
    expect(
      partyInputSchema.safeParse({
        ...baseParty,
        father_or_husband_name: 'स्व॰ रामलखन यादव',
      }).success
    ).toBe(true);
    expect(partyInputSchema.safeParse({ ...baseParty, age: -5 }).success).toBe(false);
    expect(partyInputSchema.safeParse({ ...baseParty, age: 150 }).success).toBe(false);
    expect(partyInputSchema.safeParse({ ...baseParty, age: 42 }).success).toBe(true);

    const badDateCase = casePayloadSchema.safeParse({
      district_id: '00000000-0000-0000-0000-000000000001',
      police_station_id: '00000000-0000-0000-0000-000000000002',
      case_category: 'public_nuisance',
      applicable_provision: 'bnss_152',
      gd_entry_number: 'GD-12',
      complaint_number: 'C-101',
      complaint_date: '2099-01-01',
      reporting_officer_name: 'उप निरीक्षक राजेश',
      reporting_officer_designation: 'SI',
      complainants: [baseParty],
    });
    expect(badDateCase.success).toBe(false);

    const invalidCalDate = casePayloadSchema.safeParse({
      district_id: '00000000-0000-0000-0000-000000000001',
      police_station_id: '00000000-0000-0000-0000-000000000002',
      case_category: 'public_nuisance',
      applicable_provision: 'bnss_152',
      gd_entry_number: 'GD-12',
      complaint_number: 'C-101',
      complaint_date: '2026-02-30',
      reporting_officer_name: 'उप निरीक्षक राजेश',
      reporting_officer_designation: 'SI',
      complainants: [baseParty],
    });
    expect(invalidCalDate.success).toBe(false);
  });
});

describe('Supabase Env Compatibility', () => {
  it('accepts NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, and SUPABASE_SECRET_KEY', () => {
    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const prevPubUrl = process.env.SUPABASE_URL;
    const prevAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const prevPub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const prevSupPub = process.env.SUPABASE_PUBLISHABLE_KEY;
    const prevSvc = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const prevSec = process.env.SUPABASE_SECRET_KEY;

    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test_key';
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.SUPABASE_SECRET_KEY = 'sb_secret_test_key';

    const cfg = getSupabasePublicConfig();
    expect(cfg.isConfigured).toBe(true);
    expect(cfg.url).toBe('https://example.supabase.co');
    expect(cfg.anonKey).toBe('sb_publishable_test_key');
    expect(getSupabaseServiceRoleKey()).toBe('sb_secret_test_key');

    process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
    process.env.SUPABASE_URL = prevPubUrl;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevAnon;
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevPub;
    process.env.SUPABASE_PUBLISHABLE_KEY = prevSupPub;
    process.env.SUPABASE_SERVICE_ROLE_KEY = prevSvc;
    process.env.SUPABASE_SECRET_KEY = prevSec;
  });
});
