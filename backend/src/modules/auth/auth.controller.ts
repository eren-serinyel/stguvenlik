import { Response } from 'express';
import { z } from 'zod';
import { authService } from './auth.service';
import { AuthRequest } from '../../middleware/auth.middleware';

const loginSchema = z.object({
  email: z.string().email('Geçerli e-posta girin'),
  password: z.string().min(1, 'Şifre gerekli'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6, 'Şifre en az 6 karakter olmalı'),
});

export const authController = {
  async login(req: AuthRequest, res: Response) {
    const { email, password } = loginSchema.parse(req.body);
    const result = await authService.login(email, password);
    res.json(result);
  },

  async me(req: AuthRequest, res: Response) {
    const user = await authService.me(req.userId!);
    res.json(user);
  },

  async changePassword(req: AuthRequest, res: Response) {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
    await authService.changePassword(req.userId!, currentPassword, newPassword);
    res.json({ message: 'Şifre değiştirildi' });
  },
};
