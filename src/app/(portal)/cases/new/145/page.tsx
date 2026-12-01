import React from 'react';
import { CaseFormWizard } from '@/components/CaseFormWizard';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { District, PoliceStation } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function NewSection145Page() {
  const supabase = await createServerSupabaseClient();
  const [districtsRes, stationsRes] = await Promise.all([
    supabase.from('districts').select('*').eq('is_active', true).order('name_en'),
    supabase.from('police_stations').select('*').eq('is_active', true).order('name_en'),
  ]);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-[#0f2544]">
          नया प्रकरण पंजीकरण: धारा 145 दं०प्र०सं० / धारा 164 भा०ना०सु०सं० (भूमि / जल विवाद)
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Register New Land / Water Possession &amp; Breach of Peace Case (CrPC 145 / BNSS 164)
        </p>
      </div>
      <CaseFormWizard
        mode="create"
        category="land_water_dispute"
        districts={(districtsRes.data ?? []) as District[]}
        policeStations={(stationsRes.data ?? []) as PoliceStation[]}
      />
    </div>
  );
}
