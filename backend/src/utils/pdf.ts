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

const page = {
  left: 48,
  right: 547,
  top: 42,
  bottom: 790,
  width: 499,
};

function fmt(d: Decimal | number): string {
  const n = typeof d === 'number' ? d : Number(d);
  return `${n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`;
}

function fmtDate(d: Date): string {
  return new Intl.DateTimeFormat('tr-TR').format(new Date(d));
}

function findFont(candidates: string[]) {
  return candidates.find((candidate) => fs.existsSync(candidate));
}

function registerTurkishFonts(doc: PDFKit.PDFDocument) {
  const regular = findFont([
    'C:/Windows/Fonts/arial.ttf',
    'C:/Windows/Fonts/calibri.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
    '/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf',
  ]);
  const bold = findFont([
    'C:/Windows/Fonts/arialbd.ttf',
    'C:/Windows/Fonts/calibrib.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf',
  ]);

  if (regular) doc.registerFont('TR-Regular', regular);
  if (bold) doc.registerFont('TR-Bold', bold);

  return {
    regular: regular ? 'TR-Regular' : 'Helvetica',
    bold: bold ? 'TR-Bold' : 'Helvetica-Bold',
  };
}

function safeText(value?: string | null) {
  return value?.trim() || '-';
}

function ensureSpace(doc: PDFKit.PDFDocument, y: number, needed: number, fonts: { regular: string; bold: string }) {
  if (y + needed <= page.bottom) return y;
  doc.addPage();
  doc.font(fonts.regular).fontSize(9).fillColor('#111827');
  return page.top;
}

function line(doc: PDFKit.PDFDocument, y: number, color = '#d1d5db', width = 0.8) {
  doc.moveTo(page.left, y).lineTo(page.right, y).strokeColor(color).lineWidth(width).stroke();
}

function labelValue(
  doc: PDFKit.PDFDocument,
  label: string,
  value: string,
  x: number,
  y: number,
  width: number,
  fonts: { regular: string; bold: string },
) {
  doc.font(fonts.bold).fontSize(9).fillColor('#111827').text(label, x, y, { continued: true, width });
  doc.font(fonts.regular).text(` ${value}`);
}

function drawTableHeader(doc: PDFKit.PDFDocument, y: number, fonts: { regular: string; bold: string }) {
  doc.rect(page.left, y, page.width, 24).fillColor('#1e3a5f').fill();
  doc.font(fonts.bold).fontSize(8.5).fillColor('#ffffff');
  doc.text('Sıra No', page.left + 6, y + 7, { width: 42, align: 'center' });
  doc.text('Hizmet / Ürün Açıklaması', page.left + 54, y + 7, { width: 225 });
  doc.text('Adet', page.left + 287, y + 7, { width: 56, align: 'center' });
  doc.text('Birim Fiyat', page.left + 349, y + 7, { width: 70, align: 'right' });
  doc.text('Toplam', page.left + 425, y + 7, { width: 68, align: 'right' });
}

function drawFooter(doc: PDFKit.PDFDocument, fonts: { regular: string; bold: string }) {
  const y = 735;
  line(doc, y, '#9ca3af', 0.5);
  doc.font(fonts.regular).fontSize(8).fillColor('#6b7280')
    .text('Yetkili İmza / Kaşe', page.right - 160, y + 10, { width: 160, align: 'center' });
  doc.moveTo(page.right - 160, y + 8).lineTo(page.right, y + 8).strokeColor('#9ca3af').lineWidth(0.5).stroke();
}

export async function generateQuotePdf(
  quote: QuoteForPdf,
  settings: Settings,
  outputDir: string,
): Promise<string> {
  const safeQuoteNo = quote.quoteNo.replace(/[^a-zA-Z0-9-]/g, '-');
  const fileName = `teklif-${safeQuoteNo}-${Date.now()}.pdf`;
  const filePath = path.join(outputDir, fileName);

  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      margin: page.left,
      size: 'A4',
      compress: false,
      info: {
        Title: `Fiyat Teklifi ${quote.quoteNo}`,
        Author: settings.companyName || 'ST Güvenlik Sistemleri',
      },
    });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    const fonts = registerTurkishFonts(doc);
    const companyName = settings.companyName || 'ST GÜVENLİK SİSTEMLERİ';
    const companyAddress = settings.companyAddress || 'Şile, İstanbul';
    const primary = '#1e3a5f';
    const text = '#111827';

    doc.font(fonts.bold).fontSize(20).fillColor(primary)
      .text('FİYAT TEKLİFİ', page.left, page.top, { width: page.width, align: 'center' });

    let y = page.top + 38;
    doc.font(fonts.bold).fontSize(12).fillColor(text)
      .text(companyName.toLocaleUpperCase('tr-TR'), page.left, y, { width: page.width, align: 'center' });
    y += 20;

    doc.font(fonts.regular).fontSize(9).fillColor(text);
    doc.text(`Adres: ${companyAddress}`, page.left, y, { width: page.width, align: 'center' });
    y += 14;
    if (settings.companyPhone) {
      doc.text(`Telefon: ${settings.companyPhone}`, page.left, y, { width: page.width, align: 'center' });
      y += 13;
    }
    if (settings.companyEmail) {
      doc.text(`E-posta: ${settings.companyEmail}`, page.left, y, { width: page.width, align: 'center' });
      y += 13;
    }

    y += 8;
    line(doc, y, primary, 1.2);
    y += 14;

    doc.font(fonts.bold).fontSize(10).fillColor(text)
      .text('Konu: Güvenlik Sistemleri Kurulum ve Hizmet Teklifi', page.left, y, { width: page.width });
    y += 22;
    line(doc, y);
    y += 16;

    doc.font(fonts.bold).fontSize(10).fillColor(primary).text('Müşteri', page.left, y);
    doc.text('Teklif Bilgileri', page.left + 290, y);
    y += 16;

    const infoY = y;
    labelValue(doc, 'Müşteri:', safeText(quote.customer.name), page.left, infoY, 240, fonts);
    labelValue(doc, 'Telefon:', safeText(quote.customer.phone), page.left, infoY + 14, 240, fonts);
    if (quote.customer.address) labelValue(doc, 'Adres:', quote.customer.address, page.left, infoY + 28, 240, fonts);

    labelValue(doc, 'Teklif No:', quote.quoteNo, page.left + 290, infoY, 200, fonts);
    labelValue(doc, 'Teklif Tarihi:', fmtDate(quote.quoteDate), page.left + 290, infoY + 14, 200, fonts);
    labelValue(doc, 'Geçerlilik Tarihi:', fmtDate(quote.validUntil), page.left + 290, infoY + 28, 200, fonts);

    y += quote.customer.address ? 54 : 42;
    line(doc, y);
    y += 18;

    drawTableHeader(doc, y, fonts);
    y += 24;

    const displayItems = [
      ...quote.items.map((item) => ({
        itemName: item.itemName,
        description: item.description,
        quantity: item.quantity,
        unit: item.unit,
        unitSalePrice: item.unitSalePrice,
        totalSalePrice: item.totalSalePrice,
      })),
      ...(Number(quote.laborAmount) > 0
        ? [{
          itemName: 'Montaj ve İşçilik',
          description: null,
          quantity: new Decimal(1),
          unit: 'Hizmet',
          unitSalePrice: quote.laborAmount,
          totalSalePrice: quote.laborAmount,
        }]
        : []),
    ];

    displayItems.forEach((item, idx) => {
      const description = [item.itemName, item.description].filter(Boolean).join('\n');
      const descHeight = doc.heightOfString(description, { width: 225 });
      const rowHeight = Math.max(30, descHeight + 14);
      y = ensureSpace(doc, y, rowHeight + 24, fonts);
      if (y === page.top) {
        drawTableHeader(doc, y, fonts);
        y += 24;
      }

      if (idx % 2 === 1) doc.rect(page.left, y, page.width, rowHeight).fillColor('#f9fafb').fill();
      doc.rect(page.left, y, page.width, rowHeight).strokeColor('#d1d5db').lineWidth(0.5).stroke();

      doc.font(fonts.regular).fontSize(8.7).fillColor(text);
      doc.text(String(idx + 1), page.left + 6, y + 8, { width: 42, align: 'center' });
      doc.text(description, page.left + 54, y + 8, { width: 225 });
      doc.text(`${Number(item.quantity)} ${item.unit}`, page.left + 287, y + 8, { width: 56, align: 'center' });
      doc.text(fmt(item.unitSalePrice), page.left + 349, y + 8, { width: 70, align: 'right' });
      doc.text(fmt(item.totalSalePrice), page.left + 425, y + 8, { width: 68, align: 'right' });

      y += rowHeight;
    });

    y = ensureSpace(doc, y + 18, 120, fonts);
    y += 18;

    const totalsX = page.right - 190;
    const totalRow = (label: string, value: string, bold = false) => {
      doc.font(bold ? fonts.bold : fonts.regular).fontSize(bold ? 10 : 9).fillColor(bold ? primary : text);
      doc.text(label, totalsX, y, { width: 95 });
      doc.text(value, totalsX + 95, y, { width: 95, align: 'right' });
      y += bold ? 18 : 15;
    };

    const displaySubtotal = Number(quote.laborAmount) > 0
      ? quote.subtotal.plus(quote.laborAmount)
      : quote.subtotal;

    totalRow('Ara Toplam', fmt(displaySubtotal));
    if (Number(quote.discountAmount) > 0) totalRow('İndirim', `- ${fmt(quote.discountAmount)}`);
    if (Number(quote.taxAmount) > 0) totalRow('KDV', fmt(quote.taxAmount));
    line(doc, y, primary, 1);
    y += 8;
    totalRow('GENEL TOPLAM', fmt(quote.grandTotal), true);

    y = ensureSpace(doc, y + 14, 130, fonts);
    y += 14;
    doc.font(fonts.bold).fontSize(10).fillColor(primary).text('Notlar', page.left, y);
    y += 16;

    const notes = [
      quote.customerNote,
      settings.defaultPaymentNote || 'Ödeme koşulları iş bitiminde nakit/havale.',
      settings.defaultWarrantyNote || 'Garanti süresi: 2 yıl.',
    ].filter((note): note is string => Boolean(note?.trim()));

    if (notes.length === 0) {
      notes.push('Teklifimiz geçerlilik tarihi sonuna kadar geçerlidir.');
    }

    doc.font(fonts.regular).fontSize(9).fillColor(text);
    notes.forEach((note, index) => {
      const noteText = `${index + 1}. ${note}`;
      const noteHeight = doc.heightOfString(noteText, { width: page.width });
      y = ensureSpace(doc, y, noteHeight + 8, fonts);
      doc.text(noteText, page.left, y, { width: page.width });
      y += noteHeight + 6;
    });

    drawFooter(doc, fonts);

    doc.end();
    stream.on('finish', () => resolve(fileName));
    stream.on('error', reject);
  });
}
