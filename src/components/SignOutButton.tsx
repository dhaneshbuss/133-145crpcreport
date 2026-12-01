'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';

export function SignOutButton() {
  const router = useRouter();
  const handleSignOut = async () => {
    const supabase = createBrowserSupabaseClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };
  return (
    <button
      type="button"
      onClick={handleSignOut}
      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0f2544] hover:bg-[#16345f] text-white text-xs font-semibold"
    >
      <LogOut className="w-4 h-4" />
      <span>लॉग आउट / Sign Out</span>
    </button>
  );
}
