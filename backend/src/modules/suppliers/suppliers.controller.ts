import { Response } from 'express';
import { z } from 'zod';
import { suppliersService } from './suppliers.service';
import { AuthRequest } from '../../middleware/auth.middleware';

const schema = z.object({
  name: z.string().min(1, 'Tedarikçi adı gerekli'),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  address: z.string().optional(),
  notes: z.string().optional(),
});

export const suppliersController = {
  async list(_req: AuthRequest, res: Response) { res.json(await suppliersService.list()); },
  async findById(req: AuthRequest, res: Response) { res.json(await suppliersService.findById(req.params.id)); },
  async create(req: AuthRequest, res: Response) { res.status(201).json(await suppliersService.create(schema.parse(req.body))); },
  async update(req: AuthRequest, res: Response) { res.json(await suppliersService.update(req.params.id, schema.partial().parse(req.body))); },
  async remove(req: AuthRequest, res: Response) { await suppliersService.remove(req.params.id); res.json({ message: 'Tedarikçi silindi' }); },
};
