import React from 'react';
import { CaseFormWizard } from '@/components/CaseFormWizard';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { District, PoliceStation } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function NewSection133Page() {
  const supabase = await createServerSupabaseClient();
  const [districtsRes, stationsRes] = await Promise.all([
    supabase.from('districts').select('*').eq('is_active', true).order('name_en'),
    supabase.from('police_stations').select('*').eq('is_active', true).order('name_en'),
  ]);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-[#0f2544]">
          नया प्रकरण पंजीकरण: धारा 133 दं०प्र०सं० / धारा 152 भा०ना०सु०सं० (लोक न्यूसेंस)
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Register New Public Nuisance Case (CrPC Section 133 / BNSS Section 152)
        </p>
      </div>
      <CaseFormWizard
        mode="create"
        category="public_nuisance"
        districts={(districtsRes.data ?? []) as District[]}
        policeStations={(stationsRes.data ?? []) as PoliceStation[]}
      />
    </div>
  );
}
