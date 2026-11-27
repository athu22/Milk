import { jsPDF } from 'jspdf';
import type { Bill, Customer, DairySettings, MilkEntry } from '../types/dairy';
import { formatLiters, formatMonthLabel, formatShortDate } from './format';

function pdfCurrency(amount: number, currency: string): string {
  // jsPDF standard Helvetica font lacks the ₹ glyph; use "Rs." for PDF rendering when currency is ₹
  const symbol = currency === '₹' ? 'Rs. ' : `${currency} `;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return `${symbol}${formatted}`;
}

export function downloadBillPDF(
  bill: Bill,
  customer: Customer,
  entries: MilkEntry[],
  settings: DairySettings
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 44;
  let y = 52;

  // Header band
  doc.setFillColor(240, 253, 244); // soft green tint
  doc.roundedRect(margin, y - 18, pageWidth - margin * 2, 76, 6, 6, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(21, 128, 61);
  doc.text(settings.dairyName || 'Dairy Invoice', margin + 16, y + 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(settings.address || '', margin + 16, y + 28);
  doc.text(`Phone: ${settings.phone || '-'}`, margin + 16, y + 43);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text('MONTHLY MILK BILL', pageWidth - margin - 16, y + 10, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`Invoice: ${bill.billNumber}`, pageWidth - margin - 16, y + 28, { align: 'right' });
  doc.text(`Month: ${formatMonthLabel(bill.month)}`, pageWidth - margin - 16, y + 43, {
    align: 'right',
  });

  y += 88;

  // Customer info & status
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text('BILLED TO', margin, y);
  doc.text('BILL STATUS', pageWidth - margin, y, { align: 'right' });

  y += 16;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(customer.name, margin, y);
  doc.text(bill.status.toUpperCase(), pageWidth - margin, y, { align: 'right' });

  y += 16;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`Mobile: ${customer.mobile}  |  Milk Type: ${customer.milkType}`, margin, y);
  if (customer.address) {
    y += 14;
    doc.text(customer.address, margin, y);
  }

  y += 26;

  // Table Header
  doc.setFillColor(248, 250, 252);
  doc.rect(margin, y, pageWidth - margin * 2, 24, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  doc.line(margin, y + 24, pageWidth - margin, y + 24);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text('Date', margin + 10, y + 16);
  doc.text('Morning', margin + 150, y + 16, { align: 'right' });
  doc.text('Evening', margin + 225, y + 16, { align: 'right' });
  doc.text('Total Qty', margin + 305, y + 16, { align: 'right' });
  doc.text('Rate', margin + 385, y + 16, { align: 'right' });
  doc.text('Amount', pageWidth - margin - 10, y + 16, { align: 'right' });

  y += 24;

  const sortedEntries = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);

  for (const entry of sortedEntries) {
    if (y > 720) {
      doc.addPage();
      y = 48;
    }
    doc.setTextColor(15, 23, 42);
    doc.text(formatShortDate(entry.date), margin + 10, y + 16);
    doc.text(formatLiters(entry.morningQty), margin + 150, y + 16, { align: 'right' });
    doc.text(formatLiters(entry.eveningQty), margin + 225, y + 16, { align: 'right' });
    doc.text(formatLiters(entry.totalQty), margin + 305, y + 16, { align: 'right' });
    doc.text(pdfCurrency(entry.rate, settings.currency), margin + 385, y + 16, { align: 'right' });
    doc.text(pdfCurrency(entry.amount, settings.currency), pageWidth - margin - 10, y + 16, {
      align: 'right',
    });

    doc.setDrawColor(241, 245, 249);
    doc.line(margin, y + 22, pageWidth - margin, y + 22);
    y += 22;
  }

  y += 18;
  if (y > 680) {
    doc.addPage();
    y = 48;
  }

  // Summary box
  const boxWidth = 230;
  const boxX = pageWidth - margin - boxWidth;
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(boxX, y, boxWidth, 96, 6, 6, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(boxX, y, boxWidth, 96, 6, 6, 'S');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text('Total Milk:', boxX + 14, y + 22);
  doc.text('Total Bill Amount:', boxX + 14, y + 42);
  doc.text('Paid Amount:', boxX + 14, y + 62);

  doc.setTextColor(15, 23, 42);
  doc.text(formatLiters(bill.totalMilk), boxX + boxWidth - 14, y + 22, { align: 'right' });
  doc.text(pdfCurrency(bill.totalAmount, settings.currency), boxX + boxWidth - 14, y + 42, {
    align: 'right',
  });
  doc.setTextColor(21, 128, 61);
  doc.text(pdfCurrency(bill.paidAmount, settings.currency), boxX + boxWidth - 14, y + 62, {
    align: 'right',
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Pending Amount:', boxX + 14, y + 84);
  doc.text(pdfCurrency(bill.pendingAmount, settings.currency), boxX + boxWidth - 14, y + 84, {
    align: 'right',
  });

  // Footer note
  if (settings.upiId || settings.invoiceNote) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    if (settings.upiId) {
      doc.text(`UPI ID: ${settings.upiId}`, margin, y + 22);
    }
    if (settings.invoiceNote) {
      const lines = doc.splitTextToSize(settings.invoiceNote, 240);
      doc.text(lines, margin, y + 40);
    }
  }

  const safeName = customer.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`${bill.billNumber}-${safeName}.pdf`);
}
