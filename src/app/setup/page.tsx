import React from 'react';
import Link from 'next/link';
import { Shield, Database, KeyRound, CheckCircle2, AlertTriangle } from 'lucide-react';
import { getSupabasePublicConfig, getSupabaseServiceRoleKey } from '@/lib/supabase/env';

export const dynamic = 'force-dynamic';

export default async function SetupPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { reason } = await searchParams;
  const isUnreachable = reason === 'supabase_unreachable';
  const pub = getSupabasePublicConfig();
  const hasUrl = Boolean(pub.url && pub.url.startsWith('http') && !pub.url.includes('your-project-ref'));
  const hasPublicKey = Boolean(pub.anonKey && !pub.anonKey.includes('your-supabase-anon-key'));
  const hasServiceKey = Boolean(getSupabaseServiceRoleKey());

  return (
    <div className="min-h-screen bg-[#f4f6fa] flex items-center justify-center p-6">
      <div className="max-w-2xl w-full bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
        <div className="bg-[#0f2544] text-white p-6 flex items-center gap-4 border-b-4 border-[#c28e2b]">
          <Shield className="w-10 h-10 text-[#eab308]" />
          <div>
            <h1 className="text-lg font-bold">UP Police Section 133 / 145 Portal – Environment Setup</h1>
            <p className="text-xs text-blue-200">Supabase PostgreSQL, Auth &amp; Storage Configuration Required</p>
          </div>
        </div>

        <div className="p-6 space-y-5 text-sm text-slate-700">
          {isUnreachable && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-300 text-red-900 text-xs space-y-2">
              <div className="font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Supabase सर्वर अनुपलब्ध / Paused (Supabase Unreachable)</span>
              </div>
              <p>
                आपका Supabase प्रोजेक्ट (<code>{pub.url}</code>) अभी उत्तर नहीं दे रहा है (संभवतः Supabase Free Tier में 7 दिन निष्क्रिय रहने से <strong>Paused</strong> हो गया है)।
              </p>
              <p>
                <strong>समाधान:</strong> Supabase Dashboard (<code>supabase.com/dashboard</code>) में जाकर इस प्रोजेक्ट पर <strong>Restore project</strong> दबाएँ, फिर{' '}
                <Link href="/login" className="underline font-semibold">
                  यहाँ क्लिक कर पुनः लॉगिन करें
                </Link>
                ।
              </p>
            </div>
          )}

          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
            Production authentication and database access are strictly wired to Supabase (no simulated login or mock data).
            Configure these variables in <code>.env.local</code> (local) or <strong>Vercel → Settings → Environment Variables</strong> and redeploy.
          </div>

          <div className="space-y-2">
            <h2 className="font-bold text-[#0f2544] flex items-center gap-2">
              <KeyRound className="w-4 h-4" /> Required Environment Variables
            </h2>
            <ul className="space-y-2 text-xs">
              <li className="flex items-start gap-2">
                <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${hasUrl ? 'text-green-600' : 'text-slate-300'}`} />
                <span className="break-words">
                  <code>NEXT_PUBLIC_SUPABASE_URL</code> — {hasUrl ? 'Detected' : 'Missing'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${hasPublicKey ? 'text-green-600' : 'text-slate-300'}`} />
                <span className="break-words">
                  <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> or <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> —{' '}
                  {hasPublicKey ? 'Detected' : 'Missing'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${hasServiceKey ? 'text-green-600' : 'text-slate-300'}`} />
                <span className="break-words">
                  <code>SUPABASE_SERVICE_ROLE_KEY</code> or <code>SUPABASE_SECRET_KEY</code> (server-only, for Admin user provisioning) —{' '}
                  {hasServiceKey ? 'Detected' : 'Missing'}
                </span>
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <h2 className="font-bold text-[#0f2544] flex items-center gap-2">
              <Database className="w-4 h-4" /> Database Migration Steps
            </h2>
            <ol className="list-decimal pl-5 space-y-1 text-xs">
              <li>Run <code>supabase/migrations/001_initial_schema.sql</code> in Supabase SQL Editor.</li>
              <li>Run <code>supabase/migrations/002_rls_and_storage.sql</code> to enable RLS &amp; the <code>case-evidence</code> bucket.</li>
              <li>Run <code>supabase/seed.sql</code> to populate UP Police Varanasi Zone districts, stations &amp; templates.</li>
              <li>Create your initial Admin user in Supabase Auth and insert their row into <code>public.profiles</code>.</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
