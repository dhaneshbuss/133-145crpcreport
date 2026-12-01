-- Phase 2: Row Level Security (RLS), Jurisdiction Isolation & Storage Policies

-- ============================================================================
-- HELPER FUNCTIONS FOR RLS (SECURITY DEFINER, SET search_path = public)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_my_profile()
RETURNS TABLE (
  id UUID,
  role TEXT,
  district_id UUID,
  police_station_id UUID,
  circle_name TEXT,
  is_active BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id, p.role, p.district_id, p.police_station_id, p.circle_name, p.is_active
  FROM public.profiles p
  WHERE p.id = auth.uid() AND p.is_active = TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.can_access_jurisdiction(
  target_district_id UUID,
  target_ps_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me RECORD;
  ps_circle TEXT;
BEGIN
  SELECT * INTO me FROM public.get_my_profile();
  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  IF me.role = 'admin' THEN
    RETURN TRUE;
  END IF;

  IF me.role = 'sp' THEN
    RETURN me.district_id IS NOT NULL AND me.district_id = target_district_id;
  END IF;

  IF me.role = 'co' THEN
    IF me.district_id IS NULL OR me.district_id <> target_district_id THEN
      RETURN FALSE;
    END IF;
    IF me.circle_name IS NULL OR me.circle_name = '' OR target_ps_id IS NULL THEN
      RETURN TRUE;
    END IF;
    SELECT circle_name INTO ps_circle FROM public.police_stations WHERE id = target_ps_id;
    RETURN ps_circle = me.circle_name;
  END IF;

  -- operator, io_si, sho: strict police station isolation
  RETURN me.district_id IS NOT NULL
    AND me.police_station_id IS NOT NULL
    AND me.district_id = target_district_id
    AND (target_ps_id IS NULL OR me.police_station_id = target_ps_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.can_access_case(target_case_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c RECORD;
BEGIN
  SELECT district_id, police_station_id, is_deleted
  INTO c
  FROM public.cases
  WHERE id = target_case_id;

  IF NOT FOUND OR c.is_deleted THEN
    RETURN FALSE;
  END IF;

  RETURN public.can_access_jurisdiction(c.district_id, c.police_station_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.can_modify_case_data(target_case_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me RECORD;
  c RECORD;
BEGIN
  SELECT * INTO me FROM public.get_my_profile();
  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  SELECT district_id, police_station_id, status, is_deleted
  INTO c
  FROM public.cases
  WHERE id = target_case_id;

  IF NOT FOUND OR c.is_deleted THEN
    RETURN FALSE;
  END IF;

  IF NOT public.can_access_jurisdiction(c.district_id, c.police_station_id) THEN
    RETURN FALSE;
  END IF;

  IF me.role = 'admin' THEN
    RETURN TRUE;
  END IF;

  -- Locked statuses cannot be edited arbitrarily except via authorized reopen
  IF c.status IN ('forwarded_to_magistrate', 'final_record', 'rejected_closed') THEN
    RETURN FALSE;
  END IF;

  IF me.role IN ('operator', 'io_si', 'sho') THEN
    RETURN TRUE;
  END IF;

  RETURN FALSE;
END;
$$;

-- ============================================================================
-- ENABLE RLS ON ALL TABLES
-- ============================================================================
ALTER TABLE public.districts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.police_stations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.officers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complainants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opposite_parties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.disputed_properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spot_inspections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.witness_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.witness_statements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evidence_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.police_findings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.generated_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- DISTRICTS & POLICE STATIONS POLICIES
-- ============================================================================
CREATE POLICY "Authenticated users can view active districts"
  ON public.districts FOR SELECT
  TO authenticated
  USING (is_active = TRUE OR EXISTS (SELECT 1 FROM public.get_my_profile() m WHERE m.role = 'admin'));

CREATE POLICY "Admins can manage districts"
  ON public.districts FOR ALL
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.get_my_profile() m WHERE m.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.get_my_profile() m WHERE m.role = 'admin'));

CREATE POLICY "Authenticated users can view police stations in scope"
  ON public.police_stations FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.get_my_profile() m
      WHERE m.role = 'admin'
        OR m.district_id = police_stations.district_id
    )
  );

CREATE POLICY "Admins can manage police stations"
  ON public.police_stations FOR ALL
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.get_my_profile() m WHERE m.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.get_my_profile() m WHERE m.role = 'admin'));

-- ============================================================================
-- PROFILES POLICIES
-- ============================================================================
CREATE POLICY "Users can view own profile or jurisdiction directory"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.get_my_profile() m
      WHERE m.role = 'admin'
        OR (m.role IN ('sp', 'co') AND m.district_id = profiles.district_id)
        OR (m.police_station_id = profiles.police_station_id AND m.district_id = profiles.district_id)
    )
  );

CREATE POLICY "Admins can manage all profiles"
  ON public.profiles FOR ALL
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.get_my_profile() m WHERE m.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.get_my_profile() m WHERE m.role = 'admin'));

CREATE POLICY "Users can update own safe preferences"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.get_my_profile() m
      WHERE m.id = profiles.id
        AND m.role = profiles.role
        AND m.district_id IS NOT DISTINCT FROM profiles.district_id
        AND m.police_station_id IS NOT DISTINCT FROM profiles.police_station_id
        AND m.circle_name IS NOT DISTINCT FROM profiles.circle_name
        AND m.is_active = profiles.is_active
    )
  );

-- ============================================================================
-- OFFICERS POLICIES
-- ============================================================================
CREATE POLICY "View officers within jurisdiction"
  ON public.officers FOR SELECT
  TO authenticated
  USING (public.can_access_jurisdiction(district_id, police_station_id));

CREATE POLICY "SHO and Admin can manage officers"
  ON public.officers FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.get_my_profile() m
      WHERE m.role = 'admin'
        OR (m.role = 'sho' AND m.police_station_id = officers.police_station_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.get_my_profile() m
      WHERE m.role = 'admin'
        OR (m.role = 'sho' AND m.police_station_id = officers.police_station_id)
    )
  );

-- ============================================================================
-- CASES POLICIES
-- ============================================================================
CREATE POLICY "Read cases within jurisdiction"
  ON public.cases FOR SELECT
  TO authenticated
  USING (
    (NOT is_deleted OR EXISTS (SELECT 1 FROM public.get_my_profile() m WHERE m.role = 'admin'))
    AND public.can_access_jurisdiction(district_id, police_station_id)
  );

CREATE POLICY "Station staff can create cases in own station"
  ON public.cases FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.get_my_profile() m
      WHERE (
        m.role IN ('operator', 'io_si', 'sho')
        AND m.district_id = cases.district_id
        AND m.police_station_id = cases.police_station_id
      ) OR m.role = 'admin'
    )
  );

CREATE POLICY "Authorized roles can update cases in jurisdiction"
  ON public.cases FOR UPDATE
  TO authenticated
  USING (public.can_access_jurisdiction(district_id, police_station_id))
  WITH CHECK (
    public.can_access_jurisdiction(district_id, police_station_id)
    AND (
      is_deleted = FALSE
      OR EXISTS (SELECT 1 FROM public.get_my_profile() m WHERE m.role IN ('sho', 'admin'))
    )
  );

-- ============================================================================
-- CASE CHILD TABLES POLICIES (Uniform Jurisdiction & Lock Checks)
-- ============================================================================
-- Complainants
CREATE POLICY "Read complainants" ON public.complainants FOR SELECT TO authenticated USING (public.can_access_case(case_id));
CREATE POLICY "Modify complainants" ON public.complainants FOR ALL TO authenticated USING (public.can_modify_case_data(case_id)) WITH CHECK (public.can_modify_case_data(case_id));

-- Opposite Parties
CREATE POLICY "Read opposite parties" ON public.opposite_parties FOR SELECT TO authenticated USING (public.can_access_case(case_id));
CREATE POLICY "Modify opposite parties" ON public.opposite_parties FOR ALL TO authenticated USING (public.can_modify_case_data(case_id)) WITH CHECK (public.can_modify_case_data(case_id));

-- Disputed Properties
CREATE POLICY "Read disputed properties" ON public.disputed_properties FOR SELECT TO authenticated USING (public.can_access_case(case_id));
CREATE POLICY "Modify disputed properties" ON public.disputed_properties FOR ALL TO authenticated USING (public.can_modify_case_data(case_id)) WITH CHECK (public.can_modify_case_data(case_id));

-- Spot Inspections
CREATE POLICY "Read spot inspections" ON public.spot_inspections FOR SELECT TO authenticated USING (public.can_access_case(case_id));
CREATE POLICY "Modify spot inspections" ON public.spot_inspections FOR ALL TO authenticated USING (public.can_modify_case_data(case_id)) WITH CHECK (public.can_modify_case_data(case_id));

-- Witness Details
CREATE POLICY "Read witness details" ON public.witness_details FOR SELECT TO authenticated USING (public.can_access_case(case_id));
CREATE POLICY "Modify witness details" ON public.witness_details FOR ALL TO authenticated USING (public.can_modify_case_data(case_id)) WITH CHECK (public.can_modify_case_data(case_id));

-- Witness Statements
CREATE POLICY "Read witness statements" ON public.witness_statements FOR SELECT TO authenticated USING (public.can_access_case(case_id));
CREATE POLICY "Modify witness statements" ON public.witness_statements FOR ALL TO authenticated USING (public.can_modify_case_data(case_id)) WITH CHECK (public.can_modify_case_data(case_id));

-- Evidence Files
CREATE POLICY "Read evidence files" ON public.evidence_files FOR SELECT TO authenticated USING (NOT is_deleted AND public.can_access_case(case_id));
CREATE POLICY "Insert evidence files" ON public.evidence_files FOR INSERT TO authenticated WITH CHECK (public.can_modify_case_data(case_id));
CREATE POLICY "Update evidence files" ON public.evidence_files FOR UPDATE TO authenticated USING (public.can_modify_case_data(case_id)) WITH CHECK (public.can_modify_case_data(case_id));

-- Police Findings
CREATE POLICY "Read police findings" ON public.police_findings FOR SELECT TO authenticated USING (public.can_access_case(case_id));
CREATE POLICY "Modify police findings" ON public.police_findings FOR ALL TO authenticated USING (public.can_modify_case_data(case_id)) WITH CHECK (public.can_modify_case_data(case_id));

-- Generated Reports & Report Versions
CREATE POLICY "Read generated reports" ON public.generated_reports FOR SELECT TO authenticated USING (public.can_access_case(case_id));
CREATE POLICY "Modify generated reports" ON public.generated_reports FOR ALL TO authenticated USING (public.can_modify_case_data(case_id)) WITH CHECK (public.can_modify_case_data(case_id));
CREATE POLICY "Supervisors can update report status in workflow"
  ON public.generated_reports FOR UPDATE
  TO authenticated
  USING (
    public.can_access_case(case_id)
    AND EXISTS (SELECT 1 FROM public.get_my_profile() m WHERE m.role IN ('co', 'sp'))
  )
  WITH CHECK (
    public.can_access_case(case_id)
    AND EXISTS (SELECT 1 FROM public.get_my_profile() m WHERE m.role IN ('co', 'sp'))
  );

CREATE POLICY "Read report versions" ON public.report_versions FOR SELECT TO authenticated USING (public.can_access_case(case_id));
CREATE POLICY "Insert report versions" ON public.report_versions FOR INSERT TO authenticated WITH CHECK (public.can_modify_case_data(case_id));

-- Workflow History
CREATE POLICY "Read workflow history" ON public.workflow_history FOR SELECT TO authenticated USING (public.can_access_case(case_id));
CREATE POLICY "Insert workflow history" ON public.workflow_history FOR INSERT TO authenticated WITH CHECK (public.can_access_case(case_id));

-- Audit Logs (Read-only for Admin/SP/SHO in jurisdiction; inserts via authenticated user or service role)
CREATE POLICY "Read audit logs in jurisdiction"
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.get_my_profile() m
      WHERE m.role = 'admin'
        OR (m.role = 'sp' AND m.district_id = audit_logs.district_id)
        OR (m.role IN ('sho', 'co') AND m.district_id = audit_logs.district_id AND (m.police_station_id IS NULL OR m.police_station_id = audit_logs.police_station_id))
    )
  );

CREATE POLICY "Authenticated users can append audit logs"
  ON public.audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (actor_id = auth.uid());

-- Notifications
CREATE POLICY "Users read own notifications"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (recipient_id = auth.uid());

CREATE POLICY "Users update own notifications"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (recipient_id = auth.uid())
  WITH CHECK (recipient_id = auth.uid());

CREATE POLICY "Authorized users insert jurisdiction notifications"
  ON public.notifications FOR INSERT
  TO authenticated
  WITH CHECK (
    recipient_id = auth.uid()
    OR (case_id IS NOT NULL AND public.can_access_case(case_id))
  );

-- Report Templates & System Settings
CREATE POLICY "Authenticated users read templates"
  ON public.report_templates FOR SELECT
  TO authenticated
  USING (TRUE);

CREATE POLICY "Admin manages templates"
  ON public.report_templates FOR ALL
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.get_my_profile() m WHERE m.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.get_my_profile() m WHERE m.role = 'admin'));

CREATE POLICY "Authenticated users read system settings"
  ON public.system_settings FOR SELECT
  TO authenticated
  USING (TRUE);

CREATE POLICY "Admin manages system settings"
  ON public.system_settings FOR ALL
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.get_my_profile() m WHERE m.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.get_my_profile() m WHERE m.role = 'admin'));

-- ============================================================================
-- SUPABASE STORAGE BUCKET & ACCESS POLICIES
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'case-evidence',
  'case-evidence',
  FALSE,
  52428800, -- 50 MB max per file
  ARRAY[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'video/mp4',
    'video/webm',
    'video/quicktime'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "Authenticated users read evidence objects in scope"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'case-evidence'
    AND EXISTS (
      SELECT 1 FROM public.evidence_files ef
      WHERE ef.storage_path = storage.objects.name
        AND ef.is_deleted = FALSE
        AND public.can_access_case(ef.case_id)
    )
  );

CREATE POLICY "Authorized station users upload evidence objects"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'case-evidence'
    AND EXISTS (
      SELECT 1 FROM public.get_my_profile() m
      WHERE m.role IN ('operator', 'io_si', 'sho', 'admin')
    )
  );
