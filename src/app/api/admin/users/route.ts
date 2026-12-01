import { NextResponse } from 'next/server';
import { z } from 'zod';
import { canPerformAction, getAuthenticatedContext, writeAuditLog } from '@/lib/auth/rbac';
import { createAdminSupabaseClient, createServerSupabaseClient } from '@/lib/supabase/server';
import { createUserSchema, userRoleSchema } from '@/lib/validation/schemas';

export async function GET() {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!canPerformAction(ctx.profile.role, 'manage_users_settings')) {
    return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('profiles')
    .select('*, district:districts(name_en, name_hi), police_station:police_stations(name_en, name_hi)')
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ users: data ?? [] });
}

export async function POST(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!canPerformAction(ctx.profile.role, 'manage_users_settings')) {
    return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const input = parsed.data;
  let adminClient;
  try {
    adminClient = createAdminSupabaseClient();
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message },
      { status: 500 }
    );
  }

  const { data: authUser, error: authErr } = await adminClient.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: { full_name: input.full_name, role: input.role },
  });

  if (authErr || !authUser.user) {
    return NextResponse.json({ error: authErr?.message ?? 'Failed to create auth user' }, { status: 400 });
  }

  const { data: profile, error: profErr } = await adminClient
    .from('profiles')
    .insert({
      id: authUser.user.id,
      email: input.email,
      full_name: input.full_name,
      full_name_hi: input.full_name_hi ?? null,
      role: input.role,
      designation: input.designation,
      designation_hi: input.designation_hi ?? null,
      pno_badge_number: input.pno_badge_number ?? null,
      phone: input.phone ?? null,
      district_id: input.district_id ?? null,
      police_station_id: input.police_station_id ?? null,
      circle_name: input.circle_name ?? null,
      preferred_language: input.preferred_language,
      is_active: true,
    })
    .select('*')
    .single();

  if (profErr) {
    await adminClient.auth.admin.deleteUser(authUser.user.id);
    return NextResponse.json({ error: profErr.message }, { status: 500 });
  }

  await writeAuditLog({
    actorId: ctx.userId,
    actorRole: ctx.profile.role,
    districtId: input.district_id ?? null,
    policeStationId: input.police_station_id ?? null,
    entityType: 'profiles',
    entityId: authUser.user.id,
    action: 'ADMIN_USER_CREATED',
    newData: { email: input.email, role: input.role },
  });

  return NextResponse.json({ user: profile }, { status: 201 });
}

const updateUserSchema = z.object({
  id: z.string().uuid(),
  role: userRoleSchema.optional(),
  designation: z.string().trim().min(2).max(150).optional(),
  district_id: z.string().uuid().nullable().optional(),
  police_station_id: z.string().uuid().nullable().optional(),
  circle_name: z.string().trim().max(150).nullable().optional(),
  is_active: z.boolean().optional(),
});

export async function PATCH(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!canPerformAction(ctx.profile.role, 'manage_users_settings')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await request.json();
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { id, ...updates } = parsed.data;
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.from('profiles').update(updates).eq('id', id).select('*').single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await writeAuditLog({
    actorId: ctx.userId,
    actorRole: ctx.profile.role,
    entityType: 'profiles',
    entityId: id,
    action: 'ADMIN_USER_UPDATED',
    newData: updates,
  });

  return NextResponse.json({ user: data });
}
