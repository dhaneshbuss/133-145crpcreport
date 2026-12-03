import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedContext } from '@/lib/auth/rbac';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { isValidIndianMobile } from '@/lib/validation/field-rules';

export async function GET() {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = await createServerSupabaseClient();
  const { count: unreadNotifications } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('recipient_id', ctx.userId)
    .eq('is_read', false);

  return NextResponse.json({
    profile: ctx.profile,
    unreadNotifications: unreadNotifications ?? 0,
  });
}

const updatePrefsSchema = z.object({
  preferred_language: z.enum(['hi', 'en']).optional(),
  phone: z
    .string()
    .trim()
    .optional()
    .refine((v) => v === undefined || v === '' || isValidIndianMobile(v), {
      message: 'Mobile number must be 10 digits starting with 6-9',
    }),
});

export async function PATCH(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const parsed = updatePrefsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('profiles')
    .update(parsed.data)
    .eq('id', ctx.userId)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ profile: data });
}
