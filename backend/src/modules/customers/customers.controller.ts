import { Response } from 'express';
import { z } from 'zod';
import { customersService } from './customers.service';
import { AuthRequest } from '../../middleware/auth.middleware';

const schema = z.object({
  name: z.string().min(1, 'Müşteri adı gerekli'),
  phone: z.string().min(1, 'Telefon gerekli'),
  email: z.string().email().optional(),
  address: z.string().optional(),
  notes: z.string().optional(),
});

export const customersController = {
  async list(req: AuthRequest, res: Response) { res.json(await customersService.list(req.query.search as string)); },
  async findById(req: AuthRequest, res: Response) { res.json(await customersService.findById(req.params.id)); },
  async create(req: AuthRequest, res: Response) { res.status(201).json(await customersService.create(schema.parse(req.body), req.userId)); },
  async update(req: AuthRequest, res: Response) { res.json(await customersService.update(req.params.id, schema.partial().parse(req.body), req.userId)); },
  async remove(req: AuthRequest, res: Response) { await customersService.remove(req.params.id); res.json({ message: 'Müşteri silindi' }); },
};
