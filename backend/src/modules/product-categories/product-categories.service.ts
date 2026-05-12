import prisma from '../../config/prisma';
import { AppError } from '../../middleware/error.middleware';
import { activityLogsService } from '../activity-logs/activity-logs.service';
import { ensureMaterialExpenseCategoryForProductCategory } from './category-expense-mapping';

function sameName(a: string, b: string) {
  return a.trim().toLocaleLowerCase('tr-TR') === b.trim().toLocaleLowerCase('tr-TR');
}

const includeMapping = {
  expenseCategory: { select: { id: true, name: true, parent: { select: { id: true, name: true } } } },
};

export const productCategoriesService = {
  async list() {
    return prisma.productCategory.findMany({
      include: includeMapping,
      orderBy: { name: 'asc' },
    });
  },

  async create(data: { name: string; description?: string }, userId?: string) {
    const categories = await prisma.productCategory.findMany({ select: { id: true, name: true } });
    const existing = categories.find((cat) => sameName(cat.name, data.name));
    if (existing) throw new AppError('Bu kategori adı zaten mevcut', 400);

    return prisma.$transaction(async (tx) => {
      const expenseCategory = await ensureMaterialExpenseCategoryForProductCategory(data.name, tx, userId);
      const category = await tx.productCategory.create({
        data: {
          ...data,
          expenseCategoryId: expenseCategory?.id,
        },
        include: includeMapping,
      });

      await activityLogsService.log({
        actorUserId: userId,
        action: 'CREATE_PRODUCT_CATEGORY',
        module: 'product-categories',
        entityType: 'ProductCategory',
        entityId: category.id,
        message: `Ürün kategorisi oluşturuldu: ${category.name}`,
        metadataJson: { expenseCategoryId: category.expenseCategoryId },
      }, tx);

      return category;
    });
  },

  async update(id: string, data: { name?: string; description?: string; isActive?: boolean }, userId?: string) {
    const cat = await prisma.productCategory.findUnique({ where: { id } });
    if (!cat) throw new AppError('Kategori bulunamadı', 404);

    if (data.name && !sameName(data.name, cat.name)) {
      const categories = await prisma.productCategory.findMany({ select: { id: true, name: true } });
      const existing = categories.find((item) => item.id !== id && sameName(item.name, data.name!));
      if (existing) throw new AppError('Bu kategori adı zaten mevcut', 400);
    }

    return prisma.$transaction(async (tx) => {
      let expenseCategoryId = cat.expenseCategoryId;
      if (data.name && !sameName(data.name, cat.name)) {
        const expenseCategory = await ensureMaterialExpenseCategoryForProductCategory(data.name, tx, userId);
        expenseCategoryId = expenseCategory?.id ?? expenseCategoryId;
      }

      const updated = await tx.productCategory.update({
        where: { id },
        data: { ...data, expenseCategoryId },
        include: includeMapping,
      });

      await activityLogsService.log({
        actorUserId: userId,
        action: 'UPDATE_PRODUCT_CATEGORY',
        module: 'product-categories',
        entityType: 'ProductCategory',
        entityId: updated.id,
        message: `Ürün kategorisi güncellendi: ${updated.name}`,
        metadataJson: { expenseCategoryId: updated.expenseCategoryId },
      }, tx);

      return updated;
    });
  },

  async remove(id: string) {
    const count = await prisma.product.count({ where: { categoryId: id } });
    if (count > 0) throw new AppError('Bu kategoriye ait ürünler var. Önce ürünleri taşıyın.', 400);
    return prisma.productCategory.delete({ where: { id } });
  },
};
