import { Response } from 'express';
import { z } from 'zod';
import { productCategoriesService } from './product-categories.service';
import { AuthRequest } from '../../middleware/auth.middleware';

const schema = z.object({
  name: z.string().min(1, 'Kategori adı gerekli'),
  description: z.string().optional(),
  isActive: z.boolean().optional(),
});

export const productCategoriesController = {
  async list(_req: AuthRequest, res: Response) {
    res.json(await productCategoriesService.list());
  },
  async create(req: AuthRequest, res: Response) {
    const data = schema.parse(req.body);
    res.status(201).json(await productCategoriesService.create(data, req.userId));
  },
  async update(req: AuthRequest, res: Response) {
    const data = schema.partial().parse(req.body);
    res.json(await productCategoriesService.update(req.params.id, data, req.userId));
  },
  async remove(req: AuthRequest, res: Response) {
    await productCategoriesService.remove(req.params.id);
    res.json({ message: 'Kategori silindi' });
  },
};
