import { jsPDF } from 'jspdf';
import { formatMoney } from './exportCalculations';

export interface QuotationPdfPayload {
  quote_number: string;
  created_at?: string;
  validity_date?: string;
  buyer_name: string;
  buyer_company?: string;
  buyer_email: string;
  buyer_country?: string;
  currency: string;
  incoterms: string;
  payment_terms: string;
  packaging_charges: number;
  shipping_charges: number;
  discount_amount: number;
  subtotal: number;
  total_amount: number;
  notes?: string;
  items: {
    product_name: string;
    grade: string;
    quantity: number;
    unit: string;
    unit_price: number;
    line_total: number;
  }[];
}

export function downloadQuotationPdf(quote: QuotationPdfPayload): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Brand Header Band
  doc.setFillColor(110, 32, 42); // #6E202A
  doc.rect(0, 0, pageWidth, 86, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bold');
  doc.setFontSize(24);
  doc.text('THE RAYA', 42, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('PURE ORIGINS. GLOBAL QUALITY.  |  HIMALAYAN PINK SALT EXPORTS — PAKISTAN', 42, 60);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('COMMERCIAL QUOTATION', pageWidth - 42, 40, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Ref: ${quote.quote_number}`, pageWidth - 42, 58, { align: 'right' });

  // Buyer & Quote Metadata
  doc.setTextColor(41, 36, 38);
  let y = 120;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('PREPARED FOR:', 42, y);
  doc.text('EXPORT DETAILS:', 330, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  y += 16;
  doc.text(quote.buyer_name || '-', 42, y);
  doc.text(`Issue Date: ${(quote.created_at || new Date().toISOString()).slice(0, 10)}`, 330, y);
  y += 14;
  doc.text(quote.buyer_company || '-', 42, y);
  doc.text(`Valid Until: ${quote.validity_date || '14 Days from Issue'}`, 330, y);
  y += 14;
  doc.text(quote.buyer_email || '-', 42, y);
  doc.text(`Incoterms: ${quote.incoterms || 'FOB Karachi'}`, 330, y);
  y += 14;
  doc.text(quote.buyer_country || '-', 42, y);
  doc.text(`Currency: ${quote.currency || 'USD'}`, 330, y);

  // Table Header
  y += 32;
  doc.setFillColor(250, 242, 241); // #FAF2F1
  doc.rect(42, y, pageWidth - 84, 24, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(110, 32, 42);
  doc.text('Product', 50, y + 16);
  doc.text('Grade / Size', 215, y + 16);
  doc.text('Qty', 345, y + 16, { align: 'right' });
  doc.text('Unit Price', 440, y + 16, { align: 'right' });
  doc.text('Total', pageWidth - 50, y + 16, { align: 'right' });

  y += 36;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(41, 36, 38);

  for (const item of quote.items) {
    if (y > 710) {
      doc.addPage();
      y = 60;
    }
    doc.text(String(item.product_name).slice(0, 32), 50, y);
    doc.text(String(item.grade || '-').slice(0, 22), 215, y);
    doc.text(`${item.quantity} ${item.unit}`, 345, y, { align: 'right' });
    doc.text(formatMoney(item.unit_price, quote.currency), 440, y, { align: 'right' });
    doc.text(formatMoney(item.line_total, quote.currency), pageWidth - 50, y, { align: 'right' });
    doc.setDrawColor(235, 225, 224);
    doc.line(42, y + 8, pageWidth - 42, y + 8);
    y += 24;
  }

  // Totals Block
  y += 12;
  const labelX = 365;
  const valX = pageWidth - 50;
  doc.setFontSize(9.5);
  doc.text('Subtotal:', labelX, y);
  doc.text(formatMoney(quote.subtotal, quote.currency), valX, y, { align: 'right' });
  y += 16;
  doc.text('Packaging Charges:', labelX, y);
  doc.text(formatMoney(quote.packaging_charges, quote.currency), valX, y, { align: 'right' });
  y += 16;
  doc.text('Shipping / Freight:', labelX, y);
  doc.text(formatMoney(quote.shipping_charges, quote.currency), valX, y, { align: 'right' });
  if (quote.discount_amount > 0) {
    y += 16;
    doc.text('Discount:', labelX, y);
    doc.text(`-${formatMoney(quote.discount_amount, quote.currency)}`, valX, y, { align: 'right' });
  }
  y += 18;
  doc.setFillColor(110, 32, 42);
  doc.rect(350, y - 14, pageWidth - 392, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('TOTAL QUOTATION:', 360, y + 3);
  doc.text(formatMoney(quote.total_amount, quote.currency), valX, y + 3, { align: 'right' });

  // Terms & Notes
  y += 42;
  doc.setTextColor(41, 36, 38);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('Payment Terms:', 42, y);
  doc.setFont('helvetica', 'normal');
  doc.text(quote.payment_terms || '-', 135, y);

  if (quote.notes) {
    y += 20;
    doc.setFont('helvetica', 'bold');
    doc.text('Notes & Export Conditions:', 42, y);
    y += 14;
    doc.setFont('helvetica', 'normal');
    const lines = doc.splitTextToSize(quote.notes, pageWidth - 84);
    doc.text(lines, 42, y);
    y += lines.length * 12;
  }

  doc.setFontSize(8.5);
  doc.setTextColor(119, 113, 116);
  doc.text(
    'This commercial quotation is subject to final Proforma Invoice confirmation and does not constitute a confirmed order until signed.',
    42,
    795
  );

  doc.save(`${quote.quote_number}.pdf`);
}

export function downloadProductSpecPdf(params: {
  name: string;
  origin: string;
  moq: string;
  description: string;
  grades: string[];
  packaging: string[];
  specifications: { spec_key: string; spec_value: string; unit: string }[];
}): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(110, 32, 42);
  doc.rect(0, 0, pageWidth, 80, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.text('THE RAYA', 42, 38);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('PRODUCT TECHNICAL SPECIFICATION SHEET  |  PURE ORIGINS. GLOBAL QUALITY.', 42, 56);

  let y = 115;
  doc.setTextColor(41, 36, 38);
  doc.setFont('times', 'bold');
  doc.setFontSize(20);
  doc.text(params.name, 42, y);

  y += 20;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(119, 113, 116);
  doc.text(`Origin: ${params.origin}   |   MOQ: ${params.moq || 'On Request'}`, 42, y);

  y += 24;
  doc.setTextColor(41, 36, 38);
  const descLines = doc.splitTextToSize(params.description, pageWidth - 84);
  doc.text(descLines, 42, y);
  y += descLines.length * 14 + 18;

  if (params.specifications.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(110, 32, 42);
    doc.text('LABORATORY & TECHNICAL SPECIFICATIONS', 42, y);
    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(41, 36, 38);
    for (const s of params.specifications) {
      doc.setFillColor(250, 242, 241);
      doc.rect(42, y, pageWidth - 84, 22, 'F');
      doc.text(s.spec_key, 52, y + 15);
      doc.text(`${s.spec_value}${s.unit ? ` ${s.unit}` : ''}`, pageWidth - 52, y + 15, { align: 'right' });
      y += 26;
    }
  }

  y += 16;
  if (params.grades.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(110, 32, 42);
    doc.text('AVAILABLE GRADES & SIZES', 42, y);
    y += 15;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(41, 36, 38);
    doc.text(doc.splitTextToSize(params.grades.join('  •  '), pageWidth - 84), 42, y);
    y += 28;
  }

  if (params.packaging.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(110, 32, 42);
    doc.text('EXPORT PACKAGING OPTIONS', 42, y);
    y += 15;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(41, 36, 38);
    doc.text(doc.splitTextToSize(params.packaging.join('  •  '), pageWidth - 84), 42, y);
  }

  doc.setFontSize(8.5);
  doc.setTextColor(119, 113, 116);
  doc.text('THE RAYA Exports Pakistan  •  exports@theraya.pk  •  Request custom samples at /quote', 42, 795);

  doc.save(`${params.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-spec-sheet.pdf`);
}
