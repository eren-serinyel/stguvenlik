import { Response } from 'express';
import { z } from 'zod';
import { settingsService } from './settings.service';
import { AuthRequest } from '../../middleware/auth.middleware';
import multer from 'multer';
import path from 'path';
import { env } from '../../config/env';
import fs from 'fs';

const logoDir = path.join(process.cwd(), env.UPLOAD_DIR, 'logos');
if (!fs.existsSync(logoDir)) fs.mkdirSync(logoDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, logoDir),
  filename: (_req, file, cb) => cb(null, `logo-${Date.now()}${path.extname(file.originalname)}`),
});

export const logoUpload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Sadece resim dosyası yüklenebilir'));
  },
});

const updateSchema = z.object({
  companyName: z.string().optional(),
  companyPhone: z.string().optional(),
  companyAddress: z.string().optional(),
  companyEmail: z.string().email().optional().or(z.literal('')),
  defaultQuoteValidityDays: z.number().int().min(1).optional(),
  defaultTaxRate: z.number().min(0).max(100).optional(),
  defaultWarrantyNote: z.string().optional(),
  defaultPaymentNote: z.string().optional(),
});

export const settingsController = {
  async get(_req: AuthRequest, res: Response) {
    res.json(await settingsService.get());
  },

  async update(req: AuthRequest, res: Response) {
    const data = updateSchema.parse(req.body);
    res.json(await settingsService.update(data, req.userId));
  },

  async uploadLogo(req: AuthRequest, res: Response) {
    if (!req.file) { res.status(400).json({ message: 'Dosya seçin' }); return; }
    const logoUrl = `/uploads/logos/${req.file.filename}`;
    res.json(await settingsService.update({ logoUrl }, req.userId));
  },
};
