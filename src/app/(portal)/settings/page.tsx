import React from 'react';
import { SettingsClient } from '@/components/SettingsClient';
import { canPerformAction, getAuthenticatedContext } from '@/lib/auth/rbac';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { AuditLog, District, PoliceStation, ReportTemplate } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const ctx = await getAuthenticatedContext();
  const supabase = await createServerSupabaseClient();

  const [districtsRes, stationsRes, templatesRes, auditRes] = await Promise.all([
    supabase.from('districts').select('*').order('name_en'),
    supabase.from('police_stations').select('*').order('name_en'),
    supabase.from('report_templates').select('*').order('provision'),
    ctx && canPerformAction(ctx.profile.role, 'view_audit_logs')
      ? supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(50)
      : Promise.resolve({ data: [] }),
  ]);

  return (
    <SettingsClient
      districts={(districtsRes.data ?? []) as District[]}
      stations={(stationsRes.data ?? []) as PoliceStation[]}
      templates={(templatesRes.data ?? []) as ReportTemplate[]}
      auditLogs={(auditRes.data ?? []) as AuditLog[]}
    />
  );
}
