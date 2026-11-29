import { jsPDF } from 'jspdf';
import type { FieldInvoice, KhataEntry, WholesalerOrderList } from '../../shared/types';

export function downloadEnglishInvoicePdf(invoice: FieldInvoice, businessName: string) {
  const doc = new jsPDF();
  let y = 18;

  // Plain white simple header
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(businessName || 'VaaniFlow Services', 14, y);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Invoice #: ${invoice.invoiceNumber}`, 150, y);
  doc.text(`Date: ${invoice.date}`, 150, y + 6);
  doc.text('INVOICE', 14, y + 7);

  y += 12;
  doc.setDrawColor(180, 180, 180);
  doc.line(14, y, 196, y);

  y += 10;
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`Billed To: ${invoice.customerName}`, 14, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Job Site: ${invoice.siteName}`, 14, y + 6);
  doc.text(`Work Summary: ${invoice.summary}`, 14, y + 12);

  y += 22;
  doc.line(14, y, 196, y);
  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.text('Description', 16, y);
  doc.text('Qty', 115, y);
  doc.text('Rate', 142, y);
  doc.text('Amount (INR)', 166, y);
  y += 3;
  doc.line(14, y, 196, y);

  y += 7;
  doc.setFont('helvetica', 'normal');
  for (const item of invoice.items) {
    doc.text(item.name.slice(0, 42), 16, y);
    doc.text(`${item.qty} ${item.unit}`, 115, y);
    doc.text(`Rs. ${item.rate}`, 142, y);
    doc.text(`Rs. ${item.amount}`, 166, y);
    y += 7;
  }

  if (invoice.laborCharge > 0) {
    doc.text('Service & Labor Charge', 16, y);
    doc.text('1 job', 115, y);
    doc.text(`Rs. ${invoice.laborCharge}`, 142, y);
    doc.text(`Rs. ${invoice.laborCharge}`, 166, y);
    y += 7;
  }

  y += 3;
  doc.line(14, y, 196, y);
  y += 9;

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(`Total Amount: Rs. ${invoice.totalAmount}`, 132, y);

  y += 14;
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(100, 100, 100);
  doc.text(`Voice Note: "${invoice.originalTranscript}"`, 14, y, { maxWidth: 180 });

  doc.save(`${invoice.invoiceNumber}_${invoice.customerName.replace(/\s+/g, '_')}.pdf`);
}

export function downloadKhataBillPdf(entry: KhataEntry, businessName: string) {
  const doc = new jsPDF();
  let y = 18;

  // Plain white simple header
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(businessName || 'VaaniFlow Store', 14, y);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Bill #: ${entry.id.toUpperCase()}`, 148, y);
  doc.text(`Date: ${entry.date}`, 148, y + 6);
  doc.text('BILL INVOICE', 14, y + 7);

  y += 12;
  doc.setDrawColor(180, 180, 180);
  doc.line(14, y, 196, y);

  y += 10;
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`Customer: ${entry.customerName || 'Walk-in Customer'}`, 14, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `Payment Status: ${entry.type === 'udhaar' ? 'Credit (Udhaar)' : 'Paid'}`,
    14,
    y + 6,
  );

  y += 16;
  doc.line(14, y, 196, y);
  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.text('Item', 16, y);
  doc.text('Qty', 98, y);
  doc.text('Rate', 122, y);
  doc.text('GST', 146, y);
  doc.text('Amount (INR)', 168, y);
  y += 3;
  doc.line(14, y, 196, y);

  y += 7;
  doc.setFont('helvetica', 'normal');
  let computedSubtotal = 0;
  let computedGst = 0;

  if (entry.items.length > 0) {
    for (const item of entry.items) {
      const gstPct = item.gstPercent ?? 0;
      const gstAmt = item.gstAmount ?? Math.round(((item.amount * gstPct) / 100) * 100) / 100;
      computedSubtotal += item.amount;
      computedGst += gstAmt;

      doc.text(item.name.slice(0, 36), 16, y);
      doc.text(`${item.qty} ${item.unit}`, 98, y);
      doc.text(`Rs. ${item.rate}`, 122, y);
      doc.text(`${gstPct}%`, 146, y);
      doc.text(`Rs. ${item.amount}`, 168, y);
      y += 7;
    }
  } else {
    computedSubtotal = entry.totalAmount;
    computedGst = entry.gstTotal ?? 0;
    doc.text(entry.description.slice(0, 40), 16, y);
    doc.text('1', 98, y);
    doc.text(`Rs. ${entry.totalAmount}`, 122, y);
    doc.text('0%', 146, y);
    doc.text(`Rs. ${entry.totalAmount}`, 168, y);
    y += 7;
  }

  const finalGst = entry.gstTotal ?? Math.round(computedGst * 100) / 100;
  const grandTotal =
    entry.items.length > 0 && entry.totalAmount === computedSubtotal
      ? Math.round((computedSubtotal + finalGst) * 100) / 100
      : entry.totalAmount;

  y += 3;
  doc.line(14, y, 196, y);
  y += 8;

  doc.setFontSize(10);
  doc.text(`Subtotal: Rs. ${Math.round(computedSubtotal * 100) / 100}`, 136, y);
  y += 6;
  doc.text(`Total GST: Rs. ${finalGst}`, 136, y);
  y += 8;

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(`Grand Total: Rs. ${grandTotal}`, 136, y);

  y += 14;
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 100, 100);
  doc.text('Thank you for your business.', 14, y);

  doc.save(`Bill_${entry.id}_${(entry.customerName || 'Customer').replace(/\s+/g, '_')}.pdf`);
}

export function downloadWholesalerOrderPdf(order: WholesalerOrderList, businessName: string) {
  const doc = new jsPDF();
  let y = 18;

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(businessName || 'VaaniFlow Store', 14, y);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Order #: ${order.id.toUpperCase()}`, 148, y);
  doc.text(`Date: ${order.date}`, 148, y + 6);
  doc.text('WHOLESALER DELIVERY ORDER LIST', 14, y + 7);

  y += 14;
  doc.setDrawColor(180, 180, 180);
  doc.line(14, y, 196, y);

  y += 10;
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`Wholesaler: ${order.wholesalerName || 'Preferred Wholesaler'}`, 14, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Status: ${order.status.toUpperCase()} | Total Items: ${order.items.length}`, 14, y + 6);

  y += 16;
  doc.line(14, y, 196, y);
  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.text('#', 16, y);
  doc.text('Item Name', 28, y);
  doc.text('Quantity', 132, y);
  doc.text('Unit', 166, y);
  y += 3;
  doc.line(14, y, 196, y);
  y += 7;

  doc.setFont('helvetica', 'normal');
  order.items.forEach((item, idx) => {
    if (y > 270) {
      doc.addPage();
      y = 20;
    }
    doc.text(String(idx + 1), 16, y);
    doc.text(item.name.slice(0, 48), 28, y);
    doc.text(String(item.qty), 132, y);
    doc.text(item.unit || 'pcs', 166, y);
    y += 7;
  });

  y += 6;
  doc.line(14, y, 196, y);
  y += 10;
  doc.setFontSize(9);
  doc.setTextColor(100, 100, 100);
  doc.text('Generated by VaaniFlow Voice Business OS — Deliver to store address.', 14, y);

  doc.save(`Wholesaler_Order_${order.id}_${order.date}.pdf`);
}
