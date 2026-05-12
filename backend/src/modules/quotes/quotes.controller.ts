import { Response } from 'express';
import { z } from 'zod';
import { quotesService } from './quotes.service';
import { AuthRequest } from '../../middleware/auth.middleware';
import { generateQuotePdf } from '../../utils/pdf';
import prisma from '../../config/prisma';
import { env } from '../../config/env';
import path from 'path';
import fs from 'fs';
import { activityLogsService } from '../activity-logs/activity-logs.service';

const itemSchema = z.object({
  productId: z.string().uuid().optional().nullable(),
  itemName: z.string().min(1, 'Kalem adı gerekli').optional(),
  categoryName: z.string().optional(),
  description: z.string().optional(),
  quantity: z.number().positive('Adet pozitif olmalı'),
  unit: z.string().optional(),
  unitSalePrice: z.number().min(0).optional(),
  unitCostPrice: z.number().min(0).optional(),
  sortOrder: z.number().optional(),
});

const createSchema = z.object({
  customerId: z.string().uuid('Müşteri seçin'),
  quoteDate: z.string().min(1),
  validUntil: z.string().min(1),
  discountAmount: z.number().min(0).optional(),
  laborAmount: z.number().min(0).optional(),
  taxAmount: z.number().min(0).optional(),
  internalNote: z.string().optional(),
  customerNote: z.string().optional(),
  items: z.array(itemSchema).min(1, 'En az bir kalem ekleyin'),
});

const updateStatusSchema = z.object({
  status: z.enum(['DRAFT', 'SENT', 'APPROVED', 'REJECTED', 'CANCELLED']),
});

const approveSchema = z.object({
  scheduledAt: z.string().datetime().optional().nullable(),
  initialJobNote: z.string().optional(),
});

export const quotesController = {
  async list(req: AuthRequest, res: Response) {
    res.json(await quotesService.list(req.query.status as string));
  },

  async findById(req: AuthRequest, res: Response) {
    res.json(await quotesService.findById(req.params.id));
  },

  async create(req: AuthRequest, res: Response) {
    const data = createSchema.parse(req.body);
    res.status(201).json(await quotesService.create(data as Parameters<typeof quotesService.create>[0], req.userId!));
  },

  async update(req: AuthRequest, res: Response) {
    const data = createSchema.partial().parse(req.body);
    res.json(await quotesService.update(req.params.id, data as Parameters<typeof quotesService.update>[1], req.userId));
  },

  async updateStatus(req: AuthRequest, res: Response) {
    const { status } = updateStatusSchema.parse(req.body);
    if (status === 'APPROVED') {
      const parsed = approveSchema.parse(req.body);
      res.json(await quotesService.approve(req.params.id, req.userId!, {
        scheduledAt: parsed.scheduledAt ? new Date(parsed.scheduledAt) : null,
        initialJobNote: parsed.initialJobNote,
      }));
      return;
    }
    res.json(await quotesService.updateStatus(req.params.id, status, req.userId));
  },

  async approve(req: AuthRequest, res: Response) {
    const parsed = approveSchema.parse(req.body);
    res.json(await quotesService.approve(req.params.id, req.userId!, {
      scheduledAt: parsed.scheduledAt ? new Date(parsed.scheduledAt) : null,
      initialJobNote: parsed.initialJobNote,
    }));
  },

  async convertToJob(req: AuthRequest, res: Response) {
    res.json(await quotesService.convertToJob(req.params.id, req.userId!));
  },

  async generatePdf(req: AuthRequest, res: Response) {
    const quote = await quotesService.findById(req.params.id);
    const settings = await prisma.setting.findFirst() ?? {
      companyName: '', companyPhone: '', companyAddress: '',
      companyEmail: '', logoUrl: null,
      defaultWarrantyNote: 'Ürünler 2 yıl garanti kapsamındadır.',
      defaultPaymentNote: 'Teklif geçerlilik süresi 7 gündür.',
    };

    const outputDir = path.join(process.cwd(), env.UPLOAD_DIR, 'pdfs');
    const fileName = await generateQuotePdf(quote, settings, outputDir);
    const fileUrl = `/uploads/pdfs/${fileName}`;

    await prisma.quotePdf.create({ data: { quoteId: quote.id, fileUrl } });
    await activityLogsService.log({
      actorUserId: req.userId,
      action: 'CREATE_QUOTE_PDF',
      module: 'quotes',
      entityType: 'Quote',
      entityId: quote.id,
      message: `Teklif PDF oluşturuldu: ${quote.quoteNo}`,
      metadataJson: { fileUrl },
    });

    res.json({ fileUrl, fileName });
  },

  async downloadPdf(req: AuthRequest, res: Response) {
    const pdf = await prisma.quotePdf.findUnique({ where: { id: req.params.pdfId } });
    if (!pdf) { res.status(404).json({ message: 'PDF bulunamadı' }); return; }

    const filePath = path.join(process.cwd(), pdf.fileUrl.replace('/uploads/', env.UPLOAD_DIR + '/'));
    if (!fs.existsSync(filePath)) { res.status(404).json({ message: 'Dosya bulunamadı' }); return; }

    res.download(filePath);
  },
};
