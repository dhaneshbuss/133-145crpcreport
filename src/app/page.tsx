import { redirect } from 'next/navigation';
import { getSupabasePublicConfig } from '@/lib/supabase/env';

export default function HomePage() {
  const { isConfigured } = getSupabasePublicConfig();
  if (!isConfigured) {
    redirect('/setup');
  }
  redirect('/dashboard');
}
