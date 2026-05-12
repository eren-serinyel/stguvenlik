import { Response } from 'express';
import { z } from 'zod';
import { expenseCategoriesService } from './expense-categories.service';
import { AuthRequest } from '../../middleware/auth.middleware';

const schema = z.object({
  name: z.string().min(1, 'Kategori adı gerekli'),
  parentId: z.string().min(1).optional().nullable(),
  isActive: z.boolean().optional(),
});

export const expenseCategoriesController = {
  async list(_req: AuthRequest, res: Response) { res.json(await expenseCategoriesService.list()); },
  async listFlat(_req: AuthRequest, res: Response) { res.json(await expenseCategoriesService.listFlat()); },
  async findById(req: AuthRequest, res: Response) {
    res.json(await expenseCategoriesService.findById(req.params.id));
  },
  async expenses(req: AuthRequest, res: Response) {
    const includeChildren = String(req.query.includeChildren).toLowerCase() === 'true';
    res.json(await expenseCategoriesService.findExpensesByCategory(req.params.id, includeChildren));
  },
  async create(req: AuthRequest, res: Response) {
    const { name, parentId } = schema.parse(req.body);
    res.status(201).json(await expenseCategoriesService.create({ name, parentId: parentId ?? undefined }));
  },
  async update(req: AuthRequest, res: Response) {
    res.json(await expenseCategoriesService.update(req.params.id, schema.partial().parse(req.body)));
  },
  async remove(req: AuthRequest, res: Response) {
    await expenseCategoriesService.remove(req.params.id);
    res.json({ message: 'Kategori silindi' });
  },
};
