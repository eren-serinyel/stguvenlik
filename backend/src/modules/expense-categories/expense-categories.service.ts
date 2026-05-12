import prisma from '../../config/prisma';
import { AppError } from '../../middleware/error.middleware';

export const expenseCategoriesService = {
  async list() {
    const categories = await prisma.expenseCategory.findMany({
      include: { children: { orderBy: { name: 'asc' } } },
      where: { parentId: null },
      orderBy: { name: 'asc' },
    });
    return categories;
  },

  async listFlat() {
    return prisma.expenseCategory.findMany({
      include: { parent: { select: { id: true, name: true } } },
      orderBy: [{ parent: { name: 'asc' } }, { name: 'asc' }],
    });
  },

  async findById(id: string) {
    const category = await prisma.expenseCategory.findUnique({
      where: { id },
      include: {
        parent: { select: { id: true, name: true } },
        children: { orderBy: { name: 'asc' } },
      },
    });
    if (!category) throw new AppError('Kategori bulunamadı', 404);
    return category;
  },

  async findExpensesByCategory(id: string, includeChildren: boolean) {
    const category = await prisma.expenseCategory.findUnique({
      where: { id },
      include: {
        parent: { select: { id: true, name: true } },
        children: { select: { id: true, name: true, parentId: true }, orderBy: { name: 'asc' } },
      },
    });
    if (!category) throw new AppError('Kategori bulunamadı', 404);

    const shouldIncludeChildren = !category.parentId;
    const categoryIds = [category.id];

    if (shouldIncludeChildren && category.children.length > 0) {
      categoryIds.push(...category.children.map((child) => child.id));
    }

    const expenses = await prisma.expense.findMany({
      where: { expenseCategoryId: { in: categoryIds } },
      include: {
        expenseCategory: { select: { id: true, name: true, parent: { select: { id: true, name: true } } } },
        supplier: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
        items: {
          include: {
            product: { select: { id: true, name: true, brand: true, model: true, unit: true } },
          },
        },
      },
      orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
    });

    const totalAmount = expenses
      .reduce((sum, expense) => sum + Number(expense.amount), 0)
      .toFixed(2);

    return {
      category: {
        id: category.id,
        name: category.name,
        parent: category.parent,
      },
      includeChildren: shouldIncludeChildren,
      childCategories: category.children,
      expenseCount: expenses.length,
      totalAmount,
      expenses,
    };
  },

  async findByIdWithExpenses(id: string) {
    return this.findExpensesByCategory(id, false);
  },

  async create(data: { name: string; parentId?: string }) {
    if (data.parentId) {
      const parent = await prisma.expenseCategory.findUnique({ where: { id: data.parentId } });
      if (!parent) throw new AppError('Üst kategori bulunamadı', 404);
      if (parent.parentId) throw new AppError('İki seviyeden fazla kategori oluşturulamaz', 400);
    }
    return prisma.expenseCategory.create({ data });
  },

  async update(id: string, data: { name?: string; isActive?: boolean }) {
    const cat = await prisma.expenseCategory.findUnique({ where: { id } });
    if (!cat) throw new AppError('Kategori bulunamadı', 404);
    return prisma.expenseCategory.update({ where: { id }, data });
  },

  async remove(id: string) {
    const expenseCount = await prisma.expense.count({ where: { expenseCategoryId: id } });
    if (expenseCount > 0) throw new AppError('Bu kategoriye ait giderler var.', 400);
    const childCount = await prisma.expenseCategory.count({ where: { parentId: id } });
    if (childCount > 0) throw new AppError('Bu kategorinin alt kategorileri var.', 400);
    return prisma.expenseCategory.delete({ where: { id } });
  },
};
