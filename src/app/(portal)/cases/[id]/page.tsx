import React from 'react';
import { notFound } from 'next/navigation';
import { CaseWorkspaceClient } from '@/components/CaseWorkspaceClient';
import { fetchCaseByIdWithRelations } from '@/lib/services/case-service';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { District, PoliceStation, ReportVersion } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function CaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const caseData = await fetchCaseByIdWithRelations(id);
  if (!caseData) {
    notFound();
  }

  const supabase = await createServerSupabaseClient();
  const [versionsRes, districtsRes, stationsRes] = await Promise.all([
    supabase
      .from('report_versions')
      .select('*')
      .eq('case_id', id)
      .order('version_number', { ascending: false }),
    supabase.from('districts').select('*').eq('is_active', true).order('name_en'),
    supabase.from('police_stations').select('*').eq('is_active', true).order('name_en'),
  ]);

  return (
    <CaseWorkspaceClient
      initialCase={caseData}
      initialVersions={(versionsRes.data ?? []) as ReportVersion[]}
      districts={(districtsRes.data ?? []) as District[]}
      policeStations={(stationsRes.data ?? []) as PoliceStation[]}
    />
  );
}
