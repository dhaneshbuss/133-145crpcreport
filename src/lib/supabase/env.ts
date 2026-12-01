export function getSupabasePublicConfig(): {
  url: string;
  anonKey: string;
  isConfigured: boolean;
} {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    process.env.SUPABASE_URL?.trim() ||
    '';
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim() ||
    '';

  const looksLikePlaceholder =
    !url ||
    !anonKey ||
    url.includes('your-project-ref') ||
    anonKey.includes('your-supabase-anon-key');

  return {
    url,
    anonKey,
    isConfigured: !looksLikePlaceholder && url.startsWith('http'),
  };
}

export function getSupabaseServiceRoleKey(): string | null {
  if (typeof window !== 'undefined') {
    throw new Error('SECURITY VIOLATION: Service role key must never be accessed on the client.');
  }
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    '';
  if (!key || key.includes('your-supabase-service-role-key')) {
    return null;
  }
  return key;
}
