'use client';

import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';

/**
 * Renders the formal A4 official Hindi report DOM node into a multi-page A4 PDF
 * using browser HarfBuzz/DirectWrite Devanagari shaping for crisp Unicode output.
 */
export async function downloadOfficialReportPdf(
  element: HTMLElement,
  filename: string
): Promise<void> {
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: '#ffffff',
    logging: false,
  });

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidthMm = 210;
  const pageHeightMm = 297;
  const marginMm = 12;
  const contentWidthMm = pageWidthMm - marginMm * 2;
  const contentHeightMm = pageHeightMm - marginMm * 2;

  const imgWidthPx = canvas.width;
  const imgHeightPx = canvas.height;
  const pxPerMm = imgWidthPx / contentWidthMm;
  const pageHeightPx = Math.floor(contentHeightMm * pxPerMm);

  let offsetPx = 0;
  let pageIndex = 0;

  while (offsetPx < imgHeightPx) {
    const sliceHeightPx = Math.min(pageHeightPx, imgHeightPx - offsetPx);
    const pageCanvas = document.createElement('canvas');
    pageCanvas.width = imgWidthPx;
    pageCanvas.height = sliceHeightPx;

    const ctx = pageCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
      ctx.drawImage(
        canvas,
        0,
        offsetPx,
        imgWidthPx,
        sliceHeightPx,
        0,
        0,
        imgWidthPx,
        sliceHeightPx
      );
    }

    const sliceData = pageCanvas.toDataURL('image/png');
    const sliceHeightMm = sliceHeightPx / pxPerMm;

    if (pageIndex > 0) {
      pdf.addPage();
    }

    pdf.addImage(sliceData, 'PNG', marginMm, marginMm, contentWidthMm, sliceHeightMm);

    // Traditional page number footer
    pdf.setFontSize(9);
    pdf.setTextColor(60, 60, 60);
    pdf.text(`Page ${pageIndex + 1}`, pageWidthMm - marginMm, pageHeightMm - 6, {
      align: 'right',
    });

    offsetPx += sliceHeightPx;
    pageIndex++;
  }

  pdf.save(filename);
}
