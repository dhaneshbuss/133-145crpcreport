import { NextResponse } from 'next/server';
import { getAuthenticatedContext, isWithinJurisdiction } from '@/lib/auth/rbac';
import { generateOfficialDocxBuffer } from '@/lib/reports/docx-export';
import { generateFormalHindiReport } from '@/lib/reports/hindi-report-generator';
import { fetchCaseByIdWithRelations } from '@/lib/services/case-service';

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

  const savedReport = caseData.generated_reports?.[0];
  const fallback = generateFormalHindiReport(caseData);

  const now = new Date();
  const reportDate = `${String(now.getDate()).padStart(2, '0')}.${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}.${now.getFullYear()}`;

  const buffer = await generateOfficialDocxBuffer({
    districtHi: caseData.district?.name_hi || caseData.district?.name_en || '',
    policeStationHi: caseData.police_station?.name_hi || caseData.police_station?.name_en || '',
    caseNumber: caseData.case_number,
    magistrateAddressedTo: savedReport?.magistrate_addressed_to || fallback.magistrateAddressedTo,
    subjectHi: savedReport?.subject_hi || fallback.subjectHi,
    referenceHi: savedReport?.reference_hi || fallback.referenceHi,
    sections: savedReport?.content_sections?.length ? savedReport.content_sections : fallback.sections,
    officerName: caseData.reporting_officer_name,
    officerDesignation: caseData.reporting_officer_designation,
    reportDate,
    attachments: (caseData.evidence_files ?? [])
      .filter((e) => !e.is_deleted)
      .map((e) => e.original_file_name),
  });

  const safeFilename = caseData.case_number.replace(/[^a-zA-Z0-9_-]/g, '_');

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename="${safeFilename}_Report.docx"`,
    },
  });
}
