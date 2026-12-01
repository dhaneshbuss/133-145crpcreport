import { createBrowserClient } from '@supabase/ssr';
import { getSupabasePublicConfig } from './env';

export function createBrowserSupabaseClient() {
  const { url, anonKey, isConfigured } = getSupabasePublicConfig();
  if (!isConfigured) {
    throw new Error(
      'Supabase environment variables are not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.'
    );
  }
  return createBrowserClient(url, anonKey);
}
