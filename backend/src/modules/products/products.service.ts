import { Prisma } from '@prisma/client';
import prisma from '../../config/prisma';
import { AppError } from '../../middleware/error.middleware';
import { activityLogsService } from '../activity-logs/activity-logs.service';

type ProductCreateInput = {
  categoryId: string;
  name: string;
  brand?: string;
  model?: string;
  description?: string;
  purchasePrice: number;
  minSalePrice: number;
  averageSalePrice: number;
  stockQuantity?: number;
  unit?: string;
  supplierId?: string;
  productUrl?: string;
  notes?: string;
};

const productInclude = {
  category: { select: { id: true, name: true, expenseCategoryId: true } },
  supplier: { select: { id: true, name: true } },
} satisfies Prisma.ProductInclude;

export const productsService = {
  async list(filters?: { categoryId?: string; isActive?: boolean; search?: string }) {
    const where: Prisma.ProductWhereInput = {};
    if (filters?.categoryId) where.categoryId = filters.categoryId;
    if (filters?.isActive !== undefined) where.isActive = filters.isActive;
    if (filters?.search) {
      where.OR = [
        { name: { contains: filters.search } },
        { brand: { contains: filters.search } },
        { model: { contains: filters.search } },
      ];
    }
    return prisma.product.findMany({ where, include: productInclude, orderBy: [{ category: { name: 'asc' } }, { name: 'asc' }] });
  },

  async findById(id: string) {
    const product = await prisma.product.findUnique({ where: { id }, include: productInclude });
    if (!product) throw new AppError('Ürün bulunamadı', 404);
    return product;
  },

  async create(data: ProductCreateInput, userId?: string) {
    const product = await prisma.product.create({
      data: {
        ...data,
        purchasePrice: new Prisma.Decimal(data.purchasePrice),
        minSalePrice: new Prisma.Decimal(data.minSalePrice),
        averageSalePrice: new Prisma.Decimal(data.averageSalePrice),
        stockQuantity: new Prisma.Decimal(data.stockQuantity ?? 0),
      },
      include: productInclude,
    });
    await activityLogsService.log({
      actorUserId: userId,
      action: 'CREATE_PRODUCT',
      module: 'products',
      entityType: 'Product',
      entityId: product.id,
      message: `Ürün eklendi: ${product.name}`,
      metadataJson: { categoryId: product.categoryId, stockQuantity: product.stockQuantity.toString() },
    });
    return product;
  },

  async update(id: string, data: Partial<ProductCreateInput> & { isActive?: boolean }, userId?: string) {
    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) throw new AppError('Ürün bulunamadı', 404);

    const updateData: Prisma.ProductUpdateInput = { ...data };
    if (data.purchasePrice !== undefined) updateData.purchasePrice = new Prisma.Decimal(data.purchasePrice);
    if (data.minSalePrice !== undefined) updateData.minSalePrice = new Prisma.Decimal(data.minSalePrice);
    if (data.averageSalePrice !== undefined) updateData.averageSalePrice = new Prisma.Decimal(data.averageSalePrice);
    if (data.stockQuantity !== undefined) updateData.stockQuantity = new Prisma.Decimal(data.stockQuantity);

    const updated = await prisma.product.update({ where: { id }, data: updateData, include: productInclude });
    await activityLogsService.log({
      actorUserId: userId,
      action: 'UPDATE_PRODUCT',
      module: 'products',
      entityType: 'Product',
      entityId: updated.id,
      message: `Ürün düzenlendi: ${updated.name}`,
      metadataJson: { before: { name: product.name, isActive: product.isActive }, after: { name: updated.name, isActive: updated.isActive } },
    });
    return updated;
  },

  async remove(id: string, userId?: string) {
    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) throw new AppError('Ürün bulunamadı', 404);
    // Soft delete
    const updated = await prisma.product.update({ where: { id }, data: { isActive: false } });
    await activityLogsService.log({
      actorUserId: userId,
      action: 'DEACTIVATE_PRODUCT',
      module: 'products',
      entityType: 'Product',
      entityId: updated.id,
      message: `Ürün pasife alındı: ${updated.name}`,
    });
    return updated;
  },

  async getLowStock(threshold = 5) {
    return prisma.product.findMany({
      where: { isActive: true, stockQuantity: { lte: threshold } },
      include: { category: { select: { id: true, name: true } } },
      orderBy: { stockQuantity: 'asc' },
    });
  },
};
