import prisma from '../../config/prisma';
import { AppError } from '../../middleware/error.middleware';

type SupplierData = { name: string; phone?: string; email?: string; address?: string; notes?: string };

export const suppliersService = {
  async list() {
    return prisma.supplier.findMany({ orderBy: { name: 'asc' } });
  },

  async findById(id: string) {
    const s = await prisma.supplier.findUnique({ where: { id } });
    if (!s) throw new AppError('Tedarikçi bulunamadı', 404);
    return s;
  },

  async create(data: SupplierData) {
    return prisma.supplier.create({ data });
  },

  async update(id: string, data: Partial<SupplierData>) {
    const s = await prisma.supplier.findUnique({ where: { id } });
    if (!s) throw new AppError('Tedarikçi bulunamadı', 404);
    return prisma.supplier.update({ where: { id }, data });
  },

  async remove(id: string) {
    const count = await prisma.product.count({ where: { supplierId: id } });
    if (count > 0) throw new AppError('Bu tedarikçiye bağlı ürünler var.', 400);
    return prisma.supplier.delete({ where: { id } });
  },
};
