import React, { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { PortalProvider } from '@/components/PortalContext';
import { getAuthenticatedContext } from '@/lib/auth/rbac';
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

  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    redirect('/login');
  }

  return (
    <PortalProvider initialProfile={ctx.profile}>
      <Suspense fallback={<div className="p-8 text-sm text-slate-600">Loading portal...</div>}>
        <AppShell>{children}</AppShell>
      </Suspense>
    </PortalProvider>
  );
}
