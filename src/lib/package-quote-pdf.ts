import { jsPDF } from 'jspdf';
import {
  formatPackagePrice,
  type PackageQuoteCalculation,
} from '@/utils/packagePricing';

export interface StudioQuoteBrandInfo {
  companyName: string;
  logoUrl?: string | null;
  contactEmail?: string | null;
  phone?: string | null;
  website?: string | null;
  businessAddress?: string | null;
}

export interface GeneratePackageQuotePdfInput {
  studio: StudioQuoteBrandInfo;
  quote: PackageQuoteCalculation;
  clientName?: string;
  eventDate?: string;
  fxSourceNote?: string | null;
}

interface LoadedLogoAsset {
  dataUrl: string;
  format: 'PNG' | 'JPEG';
  width: number;
  height: number;
}

function loadLogoAsDataUrl(url: string): Promise<LoadedLogoAsset | null> {
  return new Promise((resolve) => {
    if (!url || typeof window === 'undefined') {
      resolve(null);
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 5000);

    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve(null);
          return;
        }
        const maxW = 480;
        const scale = w > maxW ? maxW / w : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/png');
        resolve({
          dataUrl,
          format: 'PNG',
          width: canvas.width,
          height: canvas.height,
        });
      } catch {
        // CORS tainted canvas — safely fall back to wordmark
        resolve(null);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };

    img.src = url;
  });
}

function slugifyFilenamePart(raw: string): string {
  return (raw || 'Studio')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'Studio';
}

export async function downloadPackageQuotePdf(
  input: GeneratePackageQuotePdfInput
): Promise<string> {
  const { studio, quote, clientName, eventDate, fxSourceNote } = input;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter' });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 48;
  const contentWidth = pageWidth - marginX * 2;

  const deepMint: [number, number, number] = [27, 77, 62]; // #1B4D3E
  const softInk: [number, number, number] = [23, 30, 27];
  const mutedInk: [number, number, number] = [100, 116, 139];
  const borderGray: [number, number, number] = [226, 232, 240];
  const offWhiteBg: [number, number, number] = [249, 248, 246];

  // Top editorial accent bar
  doc.setFillColor(...deepMint);
  doc.rect(0, 0, pageWidth, 6, 'F');

  let cursorY = 42;
  const studioName = studio.companyName?.trim() || 'Photography Studio';

  // Studio logo or clean editorial wordmark fallback
  let logoRendered = false;
  if (studio.logoUrl) {
    const asset = await loadLogoAsDataUrl(studio.logoUrl);
    if (asset) {
      const maxLogoHeight = 42;
      const maxLogoWidth = 170;
      const ratio = Math.min(maxLogoWidth / asset.width, maxLogoHeight / asset.height);
      const renderW = asset.width * ratio;
      const renderH = asset.height * ratio;
      doc.addImage(asset.dataUrl, asset.format, marginX, cursorY - 6, renderW, renderH);
      logoRendered = true;
    }
  }

  if (!logoRendered) {
    doc.setFont('times', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(...deepMint);
    doc.text(studioName, marginX, cursorY + 14);
  }

  // Right-aligned Studio contact details & date
  const todayIso = new Date().toISOString().slice(0, 10);
  const formattedToday = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...deepMint);
  doc.text('CUSTOM PACKAGE QUOTE', pageWidth - marginX, cursorY + 2, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...mutedInk);
  const contactLines = [
    logoRendered ? studioName : null,
    studio.contactEmail || null,
    studio.phone || null,
    studio.website || null,
    `Date: ${formattedToday}`,
  ].filter(Boolean) as string[];

  let rightY = cursorY + 15;
  for (const line of contactLines) {
    doc.text(line, pageWidth - marginX, rightY, { align: 'right' });
    rightY += 12;
  }

  cursorY = Math.max(cursorY + 56, rightY + 8);

  // Subtle horizontal divider
  doc.setDrawColor(...borderGray);
  doc.setLineWidth(1);
  doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
  cursorY += 22;

  // Prepared For / Event Info Card
  if (clientName?.trim() || eventDate?.trim()) {
    doc.setFillColor(...offWhiteBg);
    doc.setDrawColor(...borderGray);
    doc.roundedRect(marginX, cursorY, contentWidth, 52, 8, 8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...mutedInk);
    doc.text('PREPARED FOR', marginX + 16, cursorY + 18);
    doc.text('EVENT DATE', marginX + contentWidth * 0.55, cursorY + 18);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...softInk);
    doc.text(clientName?.trim() || 'Valued Client', marginX + 16, cursorY + 36);
    doc.text(eventDate?.trim() || 'To Be Confirmed', marginX + contentWidth * 0.55, cursorY + 36);

    cursorY += 72;
  }

  // Table Heading
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...deepMint);
  doc.text('PACKAGE BREAKDOWN', marginX, cursorY);
  doc.text(`PRICE (${quote.currency})`, pageWidth - marginX, cursorY, { align: 'right' });
  cursorY += 8;

  doc.setDrawColor(...deepMint);
  doc.setLineWidth(1.2);
  doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
  cursorY += 18;

  // Line Items
  for (const item of quote.lineItems) {
    if (cursorY > pageHeight - 170) {
      doc.addPage();
      cursorY = 52;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...softInk);
    doc.text(item.label, marginX, cursorY);

    const priceLabel = formatPackagePrice(item.amountConverted, quote.currency, {
      decimals: 2,
      showCode: quote.currency !== 'USD',
    });
    doc.text(priceLabel, pageWidth - marginX, cursorY, { align: 'right' });

    if (item.detail) {
      cursorY += 13;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...mutedInk);
      const wrapped = doc.splitTextToSize(item.detail, contentWidth - 110);
      doc.text(wrapped.slice(0, 2), marginX, cursorY);
      cursorY += (Math.min(wrapped.length, 2) - 1) * 11;
    }

    cursorY += 12;
    doc.setDrawColor(...borderGray);
    doc.setLineWidth(0.5);
    doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
    cursorY += 16;
  }

  // Summary Box
  cursorY += 6;
  const summaryWidth = 240;
  const summaryX = pageWidth - marginX - summaryWidth;

  const drawSummaryRow = (
    label: string,
    value: string,
    opts?: { bold?: boolean; accent?: boolean; size?: number }
  ) => {
    doc.setFont('helvetica', opts?.bold ? 'bold' : 'normal');
    doc.setFontSize(opts?.size || 9.5);
    doc.setTextColor(...(opts?.accent ? deepMint : opts?.bold ? softInk : mutedInk));
    doc.text(label, summaryX, cursorY);
    doc.text(value, pageWidth - marginX, cursorY, { align: 'right' });
    cursorY += (opts?.size || 9.5) + 8;
  };

  drawSummaryRow(
    'Subtotal',
    formatPackagePrice(quote.subtotalConverted, quote.currency, { decimals: 2 })
  );

  if (quote.retainerPct > 0) {
    drawSummaryRow(
      `Retainer Due to Book (${quote.retainerPct}%)`,
      formatPackagePrice(quote.retainerConverted, quote.currency, { decimals: 2 }),
      { accent: true, bold: true }
    );
    drawSummaryRow(
      'Remaining Balance',
      formatPackagePrice(quote.balanceConverted, quote.currency, { decimals: 2 })
    );
  }

  doc.setDrawColor(...deepMint);
  doc.setLineWidth(1);
  doc.line(summaryX, cursorY - 6, pageWidth - marginX, cursorY - 6);
  cursorY += 8;

  drawSummaryRow(
    'Total Investment',
    formatPackagePrice(quote.totalConverted, quote.currency, { decimals: 2, showCode: true }),
    { bold: true, accent: true, size: 12.5 }
  );

  if (quote.currency !== 'USD') {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...mutedInk);
    doc.text(
      `Base USD Total: $${quote.totalUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD${fxSourceNote ? ` · ${fxSourceNote}` : ''}`,
      pageWidth - marginX,
      cursorY,
      { align: 'right' }
    );
    cursorY += 14;
  }

  // Footer / Validity Note
  const footerY = pageHeight - 46;
  doc.setDrawColor(...borderGray);
  doc.setLineWidth(0.75);
  doc.line(marginX, footerY - 14, pageWidth - marginX, footerY - 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...mutedInk);
  doc.text(
    'Pricing valid for 30 days from quote date. Availability is confirmed upon signed agreement and retainer.',
    marginX,
    footerY
  );
  if (studio.businessAddress) {
    doc.text(studio.businessAddress, marginX, footerY + 12);
  }

  const filename = `${slugifyFilenamePart(studioName)}-Custom-Package-${todayIso}.pdf`;
  doc.save(filename);
  return filename;
}
