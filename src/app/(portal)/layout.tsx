import React, { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { AlertTriangle, Database, Shield } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { PortalProvider } from '@/components/PortalContext';
import { SignOutButton } from '@/components/SignOutButton';
import { resolveAuthenticatedContext } from '@/lib/auth/rbac';
import { getSupabasePublicConfig } from '@/lib/supabase/env';

export const dynamic = 'force-dynamic';

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isConfigured } = getSupabasePublicConfig();
  if (!isConfigured) {
    redirect('/setup');
  }

  const authRes = await resolveAuthenticatedContext();
  if (authRes.status === 'unauthenticated') {
    redirect('/login');
  }

  if (authRes.status === 'missing_schema') {
    return (
      <div className="min-h-screen bg-[#f4f6fa] flex items-center justify-center p-6">
        <div className="max-w-2xl w-full bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
          <div className="bg-[#0f2544] text-white p-5 flex items-center gap-3 border-b-4 border-[#c28e2b]">
            <Database className="w-7 h-7 text-[#eab308]" />
            <div>
              <h1 className="text-base font-bold">Database Tables Not Created Yet</h1>
              <p className="text-xs text-blue-200">Supabase SQL Migrations Required</p>
            </div>
          </div>
          <div className="p-6 space-y-4 text-xs text-slate-700">
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                आप लॉगिन हो चुके हैं, लेकिन Supabase डेटाबेस में अभी tables नहीं बनी हैं ({authRes.message})।
              </span>
            </div>
            <ol className="list-decimal pl-5 space-y-1.5">
              <li>Supabase Dashboard → <strong>SQL Editor</strong> खोलें।</li>
              <li><code>supabase/migrations/001_initial_schema.sql</code> चलाएँ।</li>
              <li><code>supabase/migrations/002_rls_and_storage.sql</code> चलाएँ।</li>
              <li><code>supabase/seed.sql</code> चलाएँ।</li>
              <li>अपनी Auth User UID के लिए <code>public.profiles</code> में Admin row जोड़ें, फिर पेज रिफ्रेश करें।</li>
            </ol>
            <div className="pt-2">
              <SignOutButton />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (authRes.status === 'no_profile') {
    const sqlSnippet = `INSERT INTO public.profiles (id, email, full_name, full_name_hi, role, designation, designation_hi, is_active)\nVALUES ('${authRes.userId}', '${authRes.email}', 'System Admin', 'प्रणाली प्रशासक', 'admin', 'System Administrator', 'प्रणाली प्रशासक', true);`;
    return (
      <div className="min-h-screen bg-[#f4f6fa] flex items-center justify-center p-6">
        <div className="max-w-2xl w-full bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
          <div className="bg-[#0f2544] text-white p-5 flex items-center gap-3 border-b-4 border-[#c28e2b]">
            <Shield className="w-7 h-7 text-[#eab308]" />
            <div>
              <h1 className="text-base font-bold">Officer Profile Pending in public.profiles</h1>
              <p className="text-xs text-blue-200">Signed in as {authRes.email}</p>
            </div>
          </div>
          <div className="p-6 space-y-4 text-xs text-slate-700">
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
              आपका Supabase Auth लॉगिन सफल रहा, लेकिन <code>public.profiles</code> टेबल में आपका सक्रिय प्रोफ़ाइल/रोल अभी दर्ज नहीं है।
            </div>
            <div>
              <div className="font-semibold text-[#0f2544] mb-1">
                Supabase SQL Editor में यह SQL चलाकर खुद को Admin बनाएँ, फिर पेज रिफ्रेश करें:
              </div>
              <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 overflow-x-auto text-[11px]">
                {sqlSnippet}
              </pre>
            </div>
            <div className="pt-2">
              <SignOutButton />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <PortalProvider initialProfile={authRes.context.profile}>
      <Suspense fallback={<div className="p-8 text-sm text-slate-600">Loading portal...</div>}>
        <AppShell>{children}</AppShell>
      </Suspense>
    </PortalProvider>
  );
}
