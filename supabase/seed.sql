-- Seed reference data for UP Police Varanasi Zone (and sample districts/stations)
-- Safe to run multiple times (ON CONFLICT DO NOTHING)

INSERT INTO public.districts (code, name_en, name_hi, range_name, zone_name) VALUES
  ('VNS', 'Varanasi', 'वाराणसी', 'Varanasi Range', 'Varanasi Zone'),
  ('GZP', 'Ghazipur', 'गाज़ीपुर', 'Varanasi Range', 'Varanasi Zone'),
  ('JNP', 'Jaunpur', 'जौनपुर', 'Varanasi Range', 'Varanasi Zone'),
  ('CHD', 'Chandauli', 'चंदौली', 'Varanasi Range', 'Varanasi Zone'),
  ('MZP', 'Mirzapur', 'मिर्ज़ापुर', 'Vindhyachal Range', 'Varanasi Zone'),
  ('BHN', 'Bhadohi', 'भदोही', 'Vindhyachal Range', 'Varanasi Zone')
ON CONFLICT (code) DO NOTHING;

WITH vns AS (SELECT id FROM public.districts WHERE code = 'VNS'),
     gzp AS (SELECT id FROM public.districts WHERE code = 'GZP'),
     jnp AS (SELECT id FROM public.districts WHERE code = 'JNP'),
     chd AS (SELECT id FROM public.districts WHERE code = 'CHD')
INSERT INTO public.police_stations (district_id, code, name_en, name_hi, circle_name, tehsil)
SELECT vns.id, s.code, s.name_en, s.name_hi, s.circle_name, s.tehsil
FROM vns, (VALUES
  ('LANKA', 'Lanka', 'लंका', 'Bhelupur Circle', 'Sadar'),
  ('BHLPR', 'Bhelupur', 'भेलूपुर', 'Bhelupur Circle', 'Sadar'),
  ('CANT', 'Cantt', 'कैंट', 'Cantt Circle', 'Sadar'),
  ('SHIVP', 'Shivpur', 'शिवपुर', 'Cantt Circle', 'Sadar'),
  ('CHLB', 'Cholapur', 'चोलापुर', 'Pindra Circle', 'Pindra'),
  ('PHLP', 'Phoolpur', 'फूलपुर', 'Pindra Circle', 'Pindra'),
  ('RHN', 'Rohania', 'रोहनिया', 'Raja Talab Circle', 'Raja Talab')
) AS s(code, name_en, name_hi, circle_name, tehsil)
UNION ALL
SELECT gzp.id, s.code, s.name_en, s.name_hi, s.circle_name, s.tehsil
FROM gzp, (VALUES
  ('KOTW', 'Kotwali Ghazipur', 'कोतवाली गाज़ीपुर', 'Sadar Circle', 'Sadar'),
  ('SAIDP', 'Saidpur', 'सैदपुर', 'Saidpur Circle', 'Saidpur'),
  ('ZMNA', 'Zamania', 'जमानिया', 'Zamania Circle', 'Zamania')
) AS s(code, name_en, name_hi, circle_name, tehsil)
UNION ALL
SELECT jnp.id, s.code, s.name_en, s.name_hi, s.circle_name, s.tehsil
FROM jnp, (VALUES
  ('KOTW', 'Kotwali Jaunpur', 'कोतवाली जौनपुर', 'City Circle', 'Sadar'),
  ('SHHG', 'Shahganj', 'शाहगंज', 'Shahganj Circle', 'Shahganj')
) AS s(code, name_en, name_hi, circle_name, tehsil)
UNION ALL
SELECT chd.id, s.code, s.name_en, s.name_hi, s.circle_name, s.tehsil
FROM chd, (VALUES
  ('MGS', 'Mughalsarai', 'मुगलसराय', 'Pt. Deen Dayal Upadhyaya Circle', 'Pt. Deen Dayal Upadhyaya Nagar'),
  ('CHKA', 'Chakia', 'चकिया', 'Chakia Circle', 'Chakia')
) AS s(code, name_en, name_hi, circle_name, tehsil)
ON CONFLICT (district_id, code) DO NOTHING;

INSERT INTO public.report_templates (provision, template_name, template_name_hi, header_template, footer_template, is_default)
VALUES
  (
    'crpc_133',
    'Standard CrPC 133 Report',
    'दं०प्र०सं० धारा 133 मानक आख्या',
    'कार्यालय थानाध्यक्ष, थाना {{police_station_hi}}, जनपद {{district_hi}} (उ०प्र०)',
    'प्रभारी निरीक्षक / जांच अधिकारी, थाना {{police_station_hi}}, जनपद {{district_hi}}',
    TRUE
  ),
  (
    'bnss_152',
    'Standard BNSS 152 Report',
    'भा०ना०सु०सं० धारा 152 मानक आख्या',
    'कार्यालय थानाध्यक्ष, थाना {{police_station_hi}}, जनपद {{district_hi}} (उ०प्र०)',
    'प्रभारी निरीक्षक / जांच अधिकारी, थाना {{police_station_hi}}, जनपद {{district_hi}}',
    TRUE
  ),
  (
    'crpc_145',
    'Standard CrPC 145 Report',
    'दं०प्र०सं० धारा 145 मानक आख्या',
    'कार्यालय थानाध्यक्ष, थाना {{police_station_hi}}, जनपद {{district_hi}} (उ०प्र०)',
    'प्रभारी निरीक्षक / जांच अधिकारी, थाना {{police_station_hi}}, जनपद {{district_hi}}',
    TRUE
  ),
  (
    'bnss_164',
    'Standard BNSS 164 Report',
    'भा०ना०सु०सं० धारा 164 मानक आख्या',
    'कार्यालय थानाध्यक्ष, थाना {{police_station_hi}}, जनपद {{district_hi}} (उ०प्र०)',
    'प्रभारी निरीक्षक / जांच अधिकारी, थाना {{police_station_hi}}, जनपद {{district_hi}}',
    TRUE
  )
ON CONFLICT (provision, template_name) DO NOTHING;

INSERT INTO public.system_settings (key, value, description) VALUES
  ('bnss_effective_date', '"2024-07-01"', 'Date from which Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023 came into force'),
  ('allow_manual_provision_override', 'true', 'Allow authorized officers to select and verify CrPC vs BNSS based on case circumstances'),
  ('require_sho_verification_before_co', 'true', 'Require SHO verification before forwarding report to CO'),
  ('ai_assistant_enabled', 'true', 'Enable optional AI assistant for drafting and quality checks (always marked DRAFT)')
ON CONFLICT (key) DO NOTHING;
