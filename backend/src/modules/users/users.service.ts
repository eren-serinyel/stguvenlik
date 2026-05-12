import bcrypt from 'bcryptjs';
import prisma from '../../config/prisma';
import { AppError } from '../../middleware/error.middleware';

export const usersService = {
  async list() {
    return prisma.user.findMany({
      select: { id: true, name: true, email: true, isActive: true, createdAt: true },
      orderBy: { name: 'asc' },
    });
  },

  async update(id: string, data: { name?: string; email?: string; isActive?: boolean }) {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw new AppError('Kullanıcı bulunamadı', 404);

    if (data.email && data.email !== user.email) {
      const existing = await prisma.user.findUnique({ where: { email: data.email } });
      if (existing) throw new AppError('Bu e-posta zaten kullanımda', 400);
    }

    return prisma.user.update({
      where: { id },
      data,
      select: { id: true, name: true, email: true, isActive: true, updatedAt: true },
    });
  },

  async resetPassword(id: string, newPassword: string) {
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({ where: { id }, data: { passwordHash } });
  },
};
