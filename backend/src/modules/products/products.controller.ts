import { Response } from 'express';
import { z } from 'zod';
import { productsService } from './products.service';
import { AuthRequest } from '../../middleware/auth.middleware';

const productSchema = z.object({
  categoryId: z.string().uuid('Geçerli kategori seçin'),
  name: z.string().min(1, 'Ürün adı gerekli'),
  brand: z.string().optional(),
  model: z.string().optional(),
  description: z.string().optional(),
  purchasePrice: z.number().min(0),
  minSalePrice: z.number().min(0),
  averageSalePrice: z.number().min(0),
  stockQuantity: z.number().min(0).optional(),
  unit: z.string().optional(),
  supplierId: z.string().uuid().optional().nullable(),
  productUrl: z.string().url().optional().nullable(),
  notes: z.string().optional(),
  isActive: z.boolean().optional(),
});

export const productsController = {
  async list(req: AuthRequest, res: Response) {
    const { categoryId, isActive, search } = req.query;
    const result = await productsService.list({
      categoryId: categoryId as string | undefined,
      isActive: isActive !== undefined ? isActive === 'true' : undefined,
      search: search as string | undefined,
    });
    res.json(result);
  },

  async findById(req: AuthRequest, res: Response) {
    res.json(await productsService.findById(req.params.id));
  },

  async create(req: AuthRequest, res: Response) {
    const data = productSchema.parse(req.body);
    res.status(201).json(await productsService.create(data as Parameters<typeof productsService.create>[0], req.userId));
  },

  async update(req: AuthRequest, res: Response) {
    const data = productSchema.partial().parse(req.body);
    res.json(await productsService.update(req.params.id, data as Parameters<typeof productsService.update>[1], req.userId));
  },

  async remove(req: AuthRequest, res: Response) {
    await productsService.remove(req.params.id, req.userId);
    res.json({ message: 'Ürün pasife alındı' });
  },
};
