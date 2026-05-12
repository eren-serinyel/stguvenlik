import { Response } from 'express';
import { z } from 'zod';
import { usersService } from './users.service';
import { AuthRequest } from '../../middleware/auth.middleware';

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email().optional(),
  isActive: z.boolean().optional(),
});

const resetPasswordSchema = z.object({
  newPassword: z.string().min(6, 'Şifre en az 6 karakter olmalı'),
});

export const usersController = {
  async list(_req: AuthRequest, res: Response) {
    res.json(await usersService.list());
  },

  async update(req: AuthRequest, res: Response) {
    const data = updateSchema.parse(req.body);
    res.json(await usersService.update(req.params.id, data));
  },

  async resetPassword(req: AuthRequest, res: Response) {
    const { newPassword } = resetPasswordSchema.parse(req.body);
    await usersService.resetPassword(req.params.id, newPassword);
    res.json({ message: 'Şifre sıfırlandı' });
  },
};
