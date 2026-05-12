import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { Decimal } from '@prisma/client/runtime/library';

type QuoteForPdf = {
  quoteNo: string;
  quoteDate: Date;
  validUntil: Date;
  customerNote: string | null;
  grandTotal: Decimal;
  subtotal: Decimal;
  discountAmount: Decimal;
  laborAmount: Decimal;
  taxAmount: Decimal;
  customer: { name: string; phone: string; address: string | null };
  items: Array<{
    itemName: string;
    categoryName: string | null;
    description: string | null;
    quantity: Decimal;
    unit: string;
    unitSalePrice: Decimal;
    totalSalePrice: Decimal;
  }>;
};

type Settings = {
  companyName: string;
  companyPhone: string;
  companyAddress: string;
  companyEmail: string;
  logoUrl: string | null;
  defaultWarrantyNote: string;
  defaultPaymentNote: string;
};

function fmt(d: Decimal | number): string {
  const n = typeof d === 'number' ? d : Number(d);
  return n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
}

function fmtDate(d: Date): string {
  return new Intl.DateTimeFormat('tr-TR').format(new Date(d));
}

export async function generateQuotePdf(
  quote: QuoteForPdf,
  settings: Settings,
  outputDir: string,
): Promise<string> {
  const fileName = `teklif-${quote.quoteNo}-${Date.now()}.pdf`;
  const filePath = path.join(outputDir, fileName);

  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    // Register font - use built-in (no Turkish specific font needed for basic usage)
    const primaryColor = '#1e3a5f';
    const grayColor = '#666666';
    const lightGray = '#f5f5f5';

    // ── Header ────────────────────────────────────────────────────────────────
    // Logo
    if (settings.logoUrl && fs.existsSync(settings.logoUrl)) {
      doc.image(settings.logoUrl, 50, 45, { width: 80 });
    }

    // Company info (right side)
    doc.fontSize(16).fillColor(primaryColor).text(settings.companyName || 'Şirket Adı', 300, 45, { align: 'right' });
    doc.fontSize(9).fillColor(grayColor)
      .text(settings.companyPhone, 300, 68, { align: 'right' })
      .text(settings.companyEmail, 300, 80, { align: 'right' })
      .text(settings.companyAddress, 300, 92, { align: 'right', width: 245 });

    // ── Divider ───────────────────────────────────────────────────────────────
    doc.moveDown(3);
    doc.moveTo(50, 130).lineTo(545, 130).strokeColor(primaryColor).lineWidth(2).stroke();

    // ── Quote Title ───────────────────────────────────────────────────────────
    doc.fontSize(22).fillColor(primaryColor).text('TEKLİF', 50, 145, { align: 'center' });

    // ── Two columns: Customer Info & Quote Info ────────────────────────────────
    const leftX = 50;
    const rightX = 330;
    const infoY = 185;

    // Customer box
    doc.rect(leftX, infoY, 260, 90).fillColor(lightGray).fill();
    doc.fontSize(9).fillColor(primaryColor).font('Helvetica-Bold')
      .text('MÜŞTERİ BİLGİLERİ', leftX + 8, infoY + 8);
    doc.font('Helvetica').fillColor('#333333')
      .text(`Ad Soyad: ${quote.customer.name}`, leftX + 8, infoY + 22)
      .text(`Telefon: ${quote.customer.phone}`, leftX + 8, infoY + 36)
      .text(`Adres: ${quote.customer.address || '-'}`, leftX + 8, infoY + 50, { width: 244 });

    // Quote info box
    doc.rect(rightX, infoY, 215, 90).fillColor(lightGray).fill();
    doc.fontSize(9).fillColor(primaryColor).font('Helvetica-Bold')
      .text('TEKLİF BİLGİLERİ', rightX + 8, infoY + 8);
    doc.font('Helvetica').fillColor('#333333')
      .text(`Teklif No: ${quote.quoteNo}`, rightX + 8, infoY + 22)
      .text(`Tarih: ${fmtDate(quote.quoteDate)}`, rightX + 8, infoY + 36)
      .text(`Geçerlilik: ${fmtDate(quote.validUntil)}`, rightX + 8, infoY + 50);

    // ── Items Table ───────────────────────────────────────────────────────────
    const tableTop = infoY + 110;
    const colX = { no: 50, desc: 70, qty: 320, unit: 360, uprice: 400, total: 470 };

    // Table header
    doc.rect(50, tableTop, 495, 20).fillColor(primaryColor).fill();
    doc.fontSize(9).fillColor('white').font('Helvetica-Bold')
      .text('#', colX.no, tableTop + 5, { width: 20, align: 'center' })
      .text('ÜRÜN / HİZMET', colX.desc, tableTop + 5, { width: 245 })
      .text('ADET', colX.qty, tableTop + 5, { width: 35, align: 'right' })
      .text('BİRİM', colX.unit, tableTop + 5, { width: 35, align: 'center' })
      .text('BİRİM FİYAT', colX.uprice, tableTop + 5, { width: 65, align: 'right' })
      .text('TOPLAM', colX.total, tableTop + 5, { width: 75, align: 'right' });

    let rowY = tableTop + 20;
    quote.items.forEach((item, idx) => {
      const rowH = 24;
      if (idx % 2 === 1) {
        doc.rect(50, rowY, 495, rowH).fillColor('#f9f9f9').fill();
      }
      doc.fillColor('#333333').font('Helvetica').fontSize(9)
        .text(String(idx + 1), colX.no, rowY + 7, { width: 20, align: 'center' })
        .text(item.itemName + (item.description ? `\n${item.description}` : ''), colX.desc, rowY + 7, { width: 245 })
        .text(Number(item.quantity).toString(), colX.qty, rowY + 7, { width: 35, align: 'right' })
        .text(item.unit, colX.unit, rowY + 7, { width: 35, align: 'center' })
        .text(fmt(item.unitSalePrice), colX.uprice, rowY + 7, { width: 65, align: 'right' })
        .text(fmt(item.totalSalePrice), colX.total, rowY + 7, { width: 75, align: 'right' });
      rowY += rowH;
    });

    // Table bottom border
    doc.moveTo(50, rowY).lineTo(545, rowY).strokeColor('#cccccc').lineWidth(1).stroke();

    // ── Totals ────────────────────────────────────────────────────────────────
    rowY += 15;
    const totalsX = 380;

    const addTotalRow = (label: string, value: string, bold = false) => {
      if (bold) {
        doc.font('Helvetica-Bold').fillColor(primaryColor);
      } else {
        doc.font('Helvetica').fillColor('#555555');
      }
      doc.fontSize(9)
        .text(label, totalsX, rowY, { width: 100 })
        .text(value, totalsX + 95, rowY, { width: 70, align: 'right' });
      rowY += 18;
    };

    addTotalRow('Ara Toplam:', fmt(quote.subtotal));
    if (Number(quote.laborAmount) > 0) addTotalRow('İşçilik:', fmt(quote.laborAmount));
    if (Number(quote.discountAmount) > 0) addTotalRow(`İndirim:`, `- ${fmt(quote.discountAmount)}`);
    if (Number(quote.taxAmount) > 0) addTotalRow('KDV:', fmt(quote.taxAmount));

    rowY += 2;
    doc.rect(totalsX - 5, rowY, 175, 22).fillColor(primaryColor).fill();
    doc.font('Helvetica-Bold').fillColor('white').fontSize(11)
      .text('GENEL TOPLAM:', totalsX, rowY + 5, { width: 100 })
      .text(fmt(quote.grandTotal), totalsX + 95, rowY + 5, { width: 70, align: 'right' });
    rowY += 30;

    // ── Notes ─────────────────────────────────────────────────────────────────
    if (quote.customerNote) {
      doc.font('Helvetica').fontSize(9).fillColor('#333333')
        .text('Not:', 50, rowY, { continued: true }).font('Helvetica').text(` ${quote.customerNote}`);
      rowY += 20;
    }

    // ── Footer Notes ──────────────────────────────────────────────────────────
    rowY += 10;
    doc.font('Helvetica').fontSize(8).fillColor(grayColor)
      .text('• ' + settings.defaultWarrantyNote, 50, rowY)
      .text('• ' + settings.defaultPaymentNote, 50, rowY + 12);

    // ── Signature ─────────────────────────────────────────────────────────────
    const sigY = doc.page.height - 100;
    doc.moveTo(50, sigY).lineTo(200, sigY).strokeColor('#aaaaaa').lineWidth(0.5).stroke();
    doc.moveTo(350, sigY).lineTo(545, sigY).strokeColor('#aaaaaa').lineWidth(0.5).stroke();
    doc.fontSize(8).fillColor(grayColor)
      .text('Müşteri İmzası / Kaşe', 50, sigY + 5, { width: 150, align: 'center' })
      .text('Firma Yetkilisi', 350, sigY + 5, { width: 195, align: 'center' });

    doc.end();
    stream.on('finish', () => resolve(fileName));
    stream.on('error', reject);
  });
}
