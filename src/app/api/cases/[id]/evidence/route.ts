import { NextResponse } from 'next/server';
import {
  canPerformAction,
  getAuthenticatedContext,
  isWithinJurisdiction,
  writeAuditLog,
} from '@/lib/auth/rbac';
import { fetchCaseByIdWithRelations } from '@/lib/services/case-service';
import { createServerSupabaseClient } from '@/lib/supabase/server';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

const MAX_FILE_BYTES = 50 * 1024 * 1024; // 50 MB

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const caseData = await fetchCaseByIdWithRelations(id);
  if (!caseData) {
    return NextResponse.json({ error: 'Case not found' }, { status: 404 });
  }

  if (
    !isWithinJurisdiction(
      ctx.profile,
      caseData.district_id,
      caseData.police_station_id,
      caseData.police_station?.circle_name
    )
  ) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const supabase = await createServerSupabaseClient();
  const files = caseData.evidence_files ?? [];

  const withUrls = await Promise.all(
    files.map(async (f) => {
      const { data } = await supabase.storage
        .from('case-evidence')
        .createSignedUrl(f.storage_path, 60 * 15); // 15-min signed URL
      return {
        ...f,
        signed_url: data?.signedUrl ?? null,
      };
    })
  );

  return NextResponse.json({ files: withUrls });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!canPerformAction(ctx.profile.role, 'upload_evidence')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await context.params;
  const caseData = await fetchCaseByIdWithRelations(id);
  if (!caseData) {
    return NextResponse.json({ error: 'Case not found' }, { status: 404 });
  }

  if (
    !isWithinJurisdiction(
      ctx.profile,
      caseData.district_id,
      caseData.police_station_id,
      caseData.police_station?.circle_name
    )
  ) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const formData = await request.formData();
  const file = formData.get('file');
  const category = String(formData.get('evidence_category') || 'other_document');
  const description = String(formData.get('description') || '').trim();

  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Valid file is required.' }, { status: 400 });
  }

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: 'Unsupported file type. Allowed: PDF, JPG, PNG, DOCX, MP4, WebM, MOV.' },
      { status: 400 }
    );
  }

  if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: 'File size must be between 1 byte and 50 MB.' }, { status: 400 });
  }

  // Organized folder structure: District / Police Station / Year / Section / Case Number
  const districtSegment = (caseData.district?.code || caseData.district_id).replace(/[^a-zA-Z0-9_-]/g, '_');
  const psSegment = (caseData.police_station?.code || caseData.police_station_id).replace(/[^a-zA-Z0-9_-]/g, '_');
  const yearSegment = new Date(caseData.complaint_date || Date.now()).getFullYear().toString();
  const sectionSegment = caseData.applicable_provision;
  const caseSegment = caseData.case_number.replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeOriginal = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const uniqueName = `${crypto.randomUUID()}_${safeOriginal}`;

  const storagePath = `${districtSegment}/${psSegment}/${yearSegment}/${sectionSegment}/${caseSegment}/${uniqueName}`;

  const supabase = await createServerSupabaseClient();
  const arrayBuffer = await file.arrayBuffer();

  const { error: uploadErr } = await supabase.storage
    .from('case-evidence')
    .upload(storagePath, arrayBuffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadErr) {
    return NextResponse.json({ error: `Storage upload failed: ${uploadErr.message}` }, { status: 500 });
  }

  const { data: inserted, error: dbErr } = await supabase
    .from('evidence_files')
    .insert({
      case_id: id,
      district_id: caseData.district_id,
      police_station_id: caseData.police_station_id,
      file_name: uniqueName,
      original_file_name: file.name,
      mime_type: file.type,
      file_size_bytes: file.size,
      evidence_category: category,
      storage_path: storagePath,
      description: description || null,
      uploaded_by: ctx.userId,
    })
    .select('*')
    .single();

  if (dbErr) {
    await supabase.storage.from('case-evidence').remove([storagePath]);
    return NextResponse.json({ error: dbErr.message }, { status: 500 });
  }

  await writeAuditLog({
    actorId: ctx.userId,
    actorRole: ctx.profile.role,
    districtId: caseData.district_id,
    policeStationId: caseData.police_station_id,
    entityType: 'evidence_files',
    entityId: inserted.id,
    action: 'EVIDENCE_UPLOADED',
    newData: { storage_path: storagePath, evidence_category: category, file_size_bytes: file.size },
  });

  return NextResponse.json({ file: inserted }, { status: 201 });
}
