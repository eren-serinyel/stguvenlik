import { Response } from 'express';
import { z } from 'zod';
import { expensesService } from './expenses.service';
import { AuthRequest } from '../../middleware/auth.middleware';

const itemSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().positive(),
  unitPrice: z.number().min(0),
});

const createSchema = z.object({
  expenseCategoryId: z.string().min(1, 'Geçerli kategori seçin'),
  supplierId: z.string().uuid().optional().nullable(),
  amount: z.number().min(0),
  paymentMethod: z.enum(['CASH', 'CREDIT_CARD', 'BANK_TRANSFER', 'EFT', 'OTHER']),
  expenseDate: z.string().min(1, 'Tarih gerekli'),
  description: z.string().optional(),
  items: z.array(itemSchema).optional(),
  updateProductPrice: z.boolean().optional(),
});

const updateSchema = z.object({
  expenseCategoryId: z.string().min(1, 'Geçerli kategori seçin').optional(),
  amount: z.number().min(0).optional(),
  paymentMethod: z.enum(['CASH', 'CREDIT_CARD', 'BANK_TRANSFER', 'EFT', 'OTHER']).optional(),
  expenseDate: z.string().min(1, 'Tarih gerekli').optional(),
  description: z.string().optional(),
});

export const expensesController = {
  async list(req: AuthRequest, res: Response) {
    const { from, to, categoryId } = req.query;
    res.json(await expensesService.list({
      from: from as string,
      to: to as string,
      categoryId: categoryId as string,
    }));
  },

  async findById(req: AuthRequest, res: Response) {
    res.json(await expensesService.findById(req.params.id));
  },

  async create(req: AuthRequest, res: Response) {
    const data = createSchema.parse(req.body);
    res.status(201).json(await expensesService.create(
      { ...data, supplierId: data.supplierId ?? undefined } as Parameters<typeof expensesService.create>[0],
      req.userId!,
    ));
  },

  async update(req: AuthRequest, res: Response) {
    const data = updateSchema.parse(req.body);
    res.json(await expensesService.update(req.params.id, data, req.userId!));
  },

  async remove(req: AuthRequest, res: Response) {
    await expensesService.remove(req.params.id, req.userId);
    res.json({ message: 'Gider silindi' });
  },
};
