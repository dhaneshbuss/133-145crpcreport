import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  Packer,
  PageNumber,
  Paragraph,
  TextRun,
} from 'docx';
import type { ReportSectionBlock } from '@/types/database';

export interface DocxReportPayload {
  districtHi: string;
  policeStationHi: string;
  caseNumber: string;
  magistrateAddressedTo: string;
  subjectHi: string;
  referenceHi: string;
  sections: ReportSectionBlock[];
  officerName: string;
  officerDesignation: string;
  reportDate: string;
  attachments: string[];
}

export async function generateOfficialDocxBuffer(payload: DocxReportPayload): Promise<Buffer> {
  const font = 'Noto Sans Devanagari';

  const sectionParagraphs: Paragraph[] = [];
  for (const sec of payload.sections) {
    sectionParagraphs.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_3,
        spacing: { before: 200, after: 80 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 4, color: '666666' },
        },
        children: [
          new TextRun({
            text: sec.heading_hi,
            bold: true,
            size: 24,
            font,
          }),
        ],
      })
    );

    const lines = sec.body_hi.split('\n');
    for (const line of lines) {
      sectionParagraphs.push(
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          spacing: { after: 100, line: 320 },
          children: [
            new TextRun({
              text: line,
              size: 22,
              font,
            }),
          ],
        })
      );
    }
  }

  const attachmentParagraphs: Paragraph[] = [
    new Paragraph({
      spacing: { before: 200, after: 80 },
      children: [
        new TextRun({
          text: 'संलग्नक सूची:',
          bold: true,
          size: 22,
          font,
        }),
      ],
    }),
  ];

  if (payload.attachments.length > 0) {
    payload.attachments.forEach((att, idx) => {
      attachmentParagraphs.push(
        new Paragraph({
          spacing: { after: 60 },
          children: [
            new TextRun({
              text: `${idx + 1}. ${att}`,
              size: 20,
              font,
            }),
          ],
        })
      );
    });
  } else {
    attachmentParagraphs.push(
      new Paragraph({
        children: [
          new TextRun({
            text: '1. यथोपरि वर्णित अभिलेख।',
            size: 20,
            font,
          }),
        ],
      })
    );
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: 11906, // A4 width in twips
              height: 16838, // A4 height in twips
            },
            margin: {
              top: 1134, // ~20mm
              bottom: 1134,
              left: 1134,
              right: 1134,
            },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({ text: 'पृष्ठ ', font, size: 18 }),
                  new TextRun({ children: [PageNumber.CURRENT], font, size: 18 }),
                  new TextRun({ text: ' / ', font, size: 18 }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], font, size: 18 }),
                ],
              }),
            ],
          }),
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 60 },
            children: [
              new TextRun({ text: 'उत्तर प्रदेश पुलिस', bold: true, size: 28, font }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: `कार्यालय थानाध्यक्ष, थाना ${payload.policeStationHi}, जनपद ${payload.districtHi}`,
                bold: true,
                size: 24,
                font,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 180 },
            border: {
              bottom: { style: BorderStyle.DOUBLE, size: 8, color: '000000' },
            },
            children: [
              new TextRun({
                text: `प्रकरण संख्या: ${payload.caseNumber}`,
                size: 20,
                font,
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 40 },
            children: [new TextRun({ text: 'सेवा में,', bold: true, size: 22, font })],
          }),
          new Paragraph({
            indent: { left: 480 },
            spacing: { after: 40 },
            children: [new TextRun({ text: payload.magistrateAddressedTo, size: 22, font })],
          }),
          new Paragraph({
            indent: { left: 480 },
            spacing: { after: 140 },
            children: [new TextRun({ text: `जनपद ${payload.districtHi} (उ०प्र०)`, size: 22, font })],
          }),
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({ text: 'विषय: ', bold: true, size: 22, font }),
              new TextRun({ text: payload.subjectHi, size: 22, font }),
            ],
          }),
          new Paragraph({
            spacing: { after: 180 },
            children: [
              new TextRun({ text: 'संदर्भ: ', bold: true, size: 22, font }),
              new TextRun({ text: payload.referenceHi, size: 22, font }),
            ],
          }),
          ...sectionParagraphs,
          ...attachmentParagraphs,
          new Paragraph({
            spacing: { before: 360, after: 40 },
            alignment: AlignmentType.RIGHT,
            children: [
              new TextRun({ text: payload.officerName, bold: true, size: 22, font }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { after: 40 },
            children: [
              new TextRun({ text: payload.officerDesignation, size: 22, font }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: `थाना ${payload.policeStationHi}, जनपद ${payload.districtHi}`,
                size: 20,
                font,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.LEFT,
            children: [
              new TextRun({
                text: `दिनांक: ${payload.reportDate} | स्थान: थाना ${payload.policeStationHi}`,
                size: 20,
                font,
              }),
            ],
          }),
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}
