import { NextResponse } from 'next/server';
import { getAuthenticatedContext } from '@/lib/auth/rbac';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function GET() {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = await createServerSupabaseClient();

  const [districtsRes, stationsRes, officersRes, templatesRes] = await Promise.all([
    supabase.from('districts').select('*').eq('is_active', true).order('name_en'),
    supabase.from('police_stations').select('*').eq('is_active', true).order('name_en'),
    supabase.from('officers').select('*').eq('is_active', true).order('name'),
    supabase.from('report_templates').select('*').order('provision'),
  ]);

  return NextResponse.json({
    districts: districtsRes.data ?? [],
    police_stations: stationsRes.data ?? [],
    officers: officersRes.data ?? [],
    report_templates: templatesRes.data ?? [],
  });
}
