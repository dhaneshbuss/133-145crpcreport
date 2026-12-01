import { NextResponse } from 'next/server';
import { z } from 'zod';
import { canPerformAction, getAuthenticatedContext, writeAuditLog } from '@/lib/auth/rbac';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function GET() {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = await createServerSupabaseClient();
  const [districts, stations, templates, settings, auditLogs] = await Promise.all([
    supabase.from('districts').select('*').order('name_en'),
    supabase.from('police_stations').select('*').order('name_en'),
    supabase.from('report_templates').select('*').order('provision'),
    supabase.from('system_settings').select('*').order('key'),
    canPerformAction(ctx.profile.role, 'view_audit_logs')
      ? supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(100)
      : Promise.resolve({ data: [] }),
  ]);

  return NextResponse.json({
    districts: districts.data ?? [],
    police_stations: stations.data ?? [],
    report_templates: templates.data ?? [],
    system_settings: settings.data ?? [],
    audit_logs: auditLogs.data ?? [],
  });
}

const createEntitySchema = z.discriminatedUnion('entity', [
  z.object({
    entity: z.literal('district'),
    code: z.string().trim().min(2).max(20),
    name_en: z.string().trim().min(2).max(120),
    name_hi: z.string().trim().min(2).max(120),
    range_name: z.string().trim().max(120).optional(),
    zone_name: z.string().trim().max(120).optional(),
  }),
  z.object({
    entity: z.literal('police_station'),
    district_id: z.string().uuid(),
    code: z.string().trim().min(2).max(20),
    name_en: z.string().trim().min(2).max(120),
    name_hi: z.string().trim().min(2).max(120),
    circle_name: z.string().trim().max(120).optional(),
    tehsil: z.string().trim().max(120).optional(),
    sho_name: z.string().trim().max(150).optional(),
  }),
  z.object({
    entity: z.literal('setting'),
    key: z.string().trim().min(2).max(100),
    value: z.unknown(),
    description: z.string().trim().max(300).optional(),
  }),
  z.object({
    entity: z.literal('template'),
    id: z.string().uuid().optional(),
    provision: z.enum(['crpc_133', 'bnss_152', 'crpc_145', 'bnss_164']),
    template_name: z.string().trim().min(2).max(150),
    template_name_hi: z.string().trim().min(2).max(150),
    header_template: z.string().trim().min(5).max(1000),
    footer_template: z.string().trim().min(5).max(1000),
  }),
]);

export async function POST(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!canPerformAction(ctx.profile.role, 'manage_users_settings')) {
    return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createEntitySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();
  const payload = parsed.data;

  if (payload.entity === 'district') {
    const { data, error } = await supabase
      .from('districts')
      .insert({
        code: payload.code.toUpperCase(),
        name_en: payload.name_en,
        name_hi: payload.name_hi,
        range_name: payload.range_name ?? null,
        zone_name: payload.zone_name ?? null,
      })
      .select('*')
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await writeAuditLog({
      actorId: ctx.userId,
      actorRole: ctx.profile.role,
      entityType: 'districts',
      entityId: data.id,
      action: 'DISTRICT_CREATED',
      newData: data,
    });
    return NextResponse.json({ data }, { status: 201 });
  }

  if (payload.entity === 'police_station') {
    const { data, error } = await supabase
      .from('police_stations')
      .insert({
        district_id: payload.district_id,
        code: payload.code.toUpperCase(),
        name_en: payload.name_en,
        name_hi: payload.name_hi,
        circle_name: payload.circle_name ?? null,
        tehsil: payload.tehsil ?? null,
        sho_name: payload.sho_name ?? null,
      })
      .select('*')
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await writeAuditLog({
      actorId: ctx.userId,
      actorRole: ctx.profile.role,
      districtId: payload.district_id,
      policeStationId: data.id,
      entityType: 'police_stations',
      entityId: data.id,
      action: 'POLICE_STATION_CREATED',
      newData: data,
    });
    return NextResponse.json({ data }, { status: 201 });
  }

  if (payload.entity === 'setting') {
    const { data, error } = await supabase
      .from('system_settings')
      .upsert(
        {
          key: payload.key,
          value: payload.value as never,
          description: payload.description ?? null,
          updated_by: ctx.userId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key' }
      )
      .select('*')
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ data });
  }

  const { data, error } = payload.id
    ? await supabase
        .from('report_templates')
        .update({
          provision: payload.provision,
          template_name: payload.template_name,
          template_name_hi: payload.template_name_hi,
          header_template: payload.header_template,
          footer_template: payload.footer_template,
          updated_by: ctx.userId,
        })
        .eq('id', payload.id)
        .select('*')
        .single()
    : await supabase
        .from('report_templates')
        .insert({
          provision: payload.provision,
          template_name: payload.template_name,
          template_name_hi: payload.template_name_hi,
          header_template: payload.header_template,
          footer_template: payload.footer_template,
          updated_by: ctx.userId,
        })
        .select('*')
        .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ data });
}
