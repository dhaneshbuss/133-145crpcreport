import React from 'react';
import { DashboardClient } from '@/components/DashboardClient';
import { computeDashboardMetrics } from '@/lib/services/case-service';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { District, PoliceStation, WorkflowStatus } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const supabase = await createServerSupabaseClient();

  const [casesRes, districtsRes, stationsRes] = await Promise.all([
    supabase
      .from('cases')
      .select(
        `
        id,
        case_number,
        applicable_provision,
        provision_verified,
        complaint_date,
        status,
        reporting_officer_name,
        district:districts(id, name_en, name_hi),
        police_station:police_stations(id, name_en, name_hi),
        complainants(name),
        opposite_parties(name),
        disputed_property:disputed_properties(village_mohalla)
      `
      )
      .eq('is_deleted', false)
      .order('created_at', { ascending: false }),
    supabase.from('districts').select('*').eq('is_active', true).order('name_en'),
    supabase.from('police_stations').select('*').eq('is_active', true).order('name_en'),
  ]);

  const cases = (casesRes.data ?? []) as unknown as Array<{
    id: string;
    case_number: string;
    applicable_provision: 'crpc_133' | 'bnss_152' | 'crpc_145' | 'bnss_164';
    provision_verified: boolean;
    complaint_date: string;
    status: WorkflowStatus;
    reporting_officer_name: string;
    district?: { id: string; name_en: string; name_hi: string } | null;
    police_station?: { id: string; name_en: string; name_hi: string } | null;
    complainants?: Array<{ name: string }>;
    opposite_parties?: Array<{ name: string }>;
    disputed_property?: { village_mohalla: string | null } | null;
  }>;

  const metrics = computeDashboardMetrics(cases);

  return (
    <DashboardClient
      initialCases={cases}
      initialMetrics={metrics}
      districts={(districtsRes.data ?? []) as District[]}
      policeStations={(stationsRes.data ?? []) as PoliceStation[]}
    />
  );
}
