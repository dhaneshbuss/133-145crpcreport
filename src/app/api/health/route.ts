import { NextResponse } from 'next/server';
import { getSupabasePublicConfig, getSupabaseServiceRoleKey } from '@/lib/supabase/env';

export async function GET() {
  const pub = getSupabasePublicConfig();
  const hasServiceKey = Boolean(getSupabaseServiceRoleKey());
  const hasAiKey = Boolean(process.env.OPENAI_API_KEY?.trim() || process.env.GEMINI_API_KEY?.trim());

  return NextResponse.json({
    status: 'ok',
    supabaseConfigured: pub.isConfigured,
    adminProvisioningConfigured: pub.isConfigured && hasServiceKey,
    aiExternalProviderConfigured: hasAiKey,
    timestamp: new Date().toISOString(),
  });
}
