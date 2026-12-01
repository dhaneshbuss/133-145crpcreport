import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { Profile, UserRole } from '@/types/database';

export type CasePermissionAction =
  | 'create_case'
  | 'edit_basic_details'
  | 'edit_inquiry_findings'
  | 'verify_provision'
  | 'generate_report'
  | 'edit_report'
  | 'upload_evidence'
  | 'sho_verify'
  | 'co_review'
  | 'forward_to_magistrate'
  | 'soft_delete_case'
  | 'reopen_case'
  | 'view_audit_logs'
  | 'manage_users_settings';

const ROLE_PERMISSION_MAP: Record<UserRole, Set<CasePermissionAction>> = {
  operator: new Set([
    'create_case',
    'edit_basic_details',
    'generate_report',
    'edit_report',
    'upload_evidence',
  ]),
  io_si: new Set([
    'create_case',
    'edit_basic_details',
    'edit_inquiry_findings',
    'verify_provision',
    'generate_report',
    'edit_report',
    'upload_evidence',
  ]),
  sho: new Set([
    'create_case',
    'edit_basic_details',
    'edit_inquiry_findings',
    'verify_provision',
    'generate_report',
    'edit_report',
    'upload_evidence',
    'sho_verify',
    'forward_to_magistrate',
    'soft_delete_case',
    'reopen_case',
    'view_audit_logs',
  ]),
  co: new Set([
    'verify_provision',
    'co_review',
    'forward_to_magistrate',
    'reopen_case',
    'view_audit_logs',
  ]),
  sp: new Set(['reopen_case', 'view_audit_logs']),
  admin: new Set([
    'create_case',
    'edit_basic_details',
    'edit_inquiry_findings',
    'verify_provision',
    'generate_report',
    'edit_report',
    'upload_evidence',
    'sho_verify',
    'co_review',
    'forward_to_magistrate',
    'soft_delete_case',
    'reopen_case',
    'view_audit_logs',
    'manage_users_settings',
  ]),
};

export function canPerformAction(role: UserRole, action: CasePermissionAction): boolean {
  return ROLE_PERMISSION_MAP[role]?.has(action) ?? false;
}

export interface AuthContext {
  userId: string;
  profile: Profile;
}

export type AuthResolution =
  | { status: 'ok'; context: AuthContext }
  | { status: 'unauthenticated' }
  | { status: 'missing_schema'; message: string }
  | { status: 'no_profile'; userId: string; email: string; message?: string };

export async function resolveAuthenticatedContext(): Promise<AuthResolution> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { status: 'unauthenticated' };
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*, district:districts(*), police_station:police_stations(*)')
    .eq('id', user.id)
    .eq('is_active', true)
    .single();

  if (profileError) {
    const msg = profileError.message || '';
    if (
      profileError.code === '42P01' ||
      msg.includes('Could not find the table') ||
      msg.includes('relation "public.profiles" does not exist')
    ) {
      return { status: 'missing_schema', message: msg };
    }
    return {
      status: 'no_profile',
      userId: user.id,
      email: user.email ?? '',
      message: msg,
    };
  }

  if (!profile) {
    return {
      status: 'no_profile',
      userId: user.id,
      email: user.email ?? '',
    };
  }

  return {
    status: 'ok',
    context: {
      userId: user.id,
      profile: profile as unknown as Profile,
    },
  };
}

export async function getAuthenticatedContext(): Promise<AuthContext | null> {
  const res = await resolveAuthenticatedContext();
  return res.status === 'ok' ? res.context : null;
}

export function isWithinJurisdiction(
  profile: Profile,
  targetDistrictId: string,
  targetPoliceStationId: string,
  targetStationCircle?: string | null
): boolean {
  if (!profile.is_active) return false;
  if (profile.role === 'admin') return true;
  if (!profile.district_id || profile.district_id !== targetDistrictId) return false;

  if (profile.role === 'sp') {
    return true;
  }

  if (profile.role === 'co') {
    if (!profile.circle_name) return true;
    return targetStationCircle === profile.circle_name;
  }

  return (
    Boolean(profile.police_station_id) &&
    profile.police_station_id === targetPoliceStationId
  );
}

export async function writeAuditLog(params: {
  actorId: string;
  actorRole: UserRole;
  districtId?: string | null;
  policeStationId?: string | null;
  entityType: string;
  entityId?: string | null;
  action: string;
  oldData?: Record<string, unknown> | null;
  newData?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  try {
    const supabase = await createServerSupabaseClient();
    await supabase.from('audit_logs').insert({
      actor_id: params.actorId,
      actor_role: params.actorRole,
      district_id: params.districtId ?? null,
      police_station_id: params.policeStationId ?? null,
      entity_type: params.entityType,
      entity_id: params.entityId ?? null,
      action: params.action,
      old_data: params.oldData ?? null,
      new_data: params.newData ?? null,
      ip_address: params.ipAddress ?? null,
      user_agent: params.userAgent ?? null,
    });
  } catch (err) {
    console.error('Audit log error:', err);
  }
}

export async function notifyJurisdictionRole(params: {
  districtId: string;
  policeStationId?: string | null;
  targetRoles: UserRole[];
  caseId: string;
  title: string;
  message: string;
  type: 'info' | 'action_required' | 'approved' | 'returned' | 'system';
}) {
  try {
    const supabase = await createServerSupabaseClient();
    let query = supabase
      .from('profiles')
      .select('id')
      .eq('is_active', true)
      .in('role', params.targetRoles)
      .eq('district_id', params.districtId);

    if (params.policeStationId) {
      query = query.or(`police_station_id.eq.${params.policeStationId},police_station_id.is.null`);
    }

    const { data: recipients } = await query;
    if (!recipients || recipients.length === 0) return;

    const rows = recipients.map((r) => ({
      recipient_id: r.id,
      case_id: params.caseId,
      title: params.title,
      message: params.message,
      type: params.type,
    }));

    await supabase.from('notifications').insert(rows);
  } catch (err) {
    console.error('Notification dispatch error:', err);
  }
}
