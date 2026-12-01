import React from 'react';
import { redirect } from 'next/navigation';
import { AdminUsersClient } from '@/components/AdminUsersClient';
import { getAuthenticatedContext } from '@/lib/auth/rbac';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { District, PoliceStation, Profile } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function AdminUsersPage() {
  const ctx = await getAuthenticatedContext();
  if (!ctx || ctx.profile.role !== 'admin') {
    redirect('/dashboard');
  }

  const supabase = await createServerSupabaseClient();
  const [usersRes, districtsRes, stationsRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('*, district:districts(name_en, name_hi), police_station:police_stations(name_en, name_hi)')
      .order('created_at', { ascending: false }),
    supabase.from('districts').select('*').order('name_en'),
    supabase.from('police_stations').select('*').order('name_en'),
  ]);

  return (
    <AdminUsersClient
      initialUsers={(usersRes.data ?? []) as unknown as Profile[]}
      districts={(districtsRes.data ?? []) as District[]}
      stations={(stationsRes.data ?? []) as PoliceStation[]}
    />
  );
}
