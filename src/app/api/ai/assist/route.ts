import { NextResponse } from 'next/server';
import { runPoliceAiAssistant } from '@/lib/ai/assistant';
import { getAuthenticatedContext, isWithinJurisdiction, writeAuditLog } from '@/lib/auth/rbac';
import { fetchCaseByIdWithRelations } from '@/lib/services/case-service';
import { aiAssistantSchema } from '@/lib/validation/schemas';

export async function POST(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const parsed = aiAssistantSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  let casePayload = parsed.data.case_payload;
  let districtId = ctx.profile.district_id;
  let psId = ctx.profile.police_station_id;

  if (parsed.data.case_id) {
    const caseData = await fetchCaseByIdWithRelations(parsed.data.case_id);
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
    casePayload = caseData as unknown as Record<string, unknown>;
    districtId = caseData.district_id;
    psId = caseData.police_station_id;
  }

  const result = await runPoliceAiAssistant({
    mode: parsed.data.mode,
    inputText: parsed.data.input_text,
    casePayload,
  });

  await writeAuditLog({
    actorId: ctx.userId,
    actorRole: ctx.profile.role,
    districtId,
    policeStationId: psId,
    entityType: 'ai_assistant',
    entityId: parsed.data.case_id ?? null,
    action: `AI_ASSIST_${parsed.data.mode.toUpperCase()}`,
    newData: { provider: result.provider, is_ai_draft: true },
  });

  return NextResponse.json(result);
}
