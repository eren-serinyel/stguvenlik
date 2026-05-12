import { Prisma } from '@prisma/client';
import prisma from '../../config/prisma';
import { AppError } from '../../middleware/error.middleware';
import { activityLogsService } from '../activity-logs/activity-logs.service';

type ExpenseItemInput = {
  productId: string;
  quantity: number;
  unitPrice: number;
};

type ExpenseCreateInput = {
  expenseCategoryId: string;
  supplierId?: string;
  amount: number;
  paymentMethod: 'CASH' | 'CREDIT_CARD' | 'BANK_TRANSFER' | 'EFT' | 'OTHER';
  expenseDate: string;
  description?: string;
  items?: ExpenseItemInput[];
  updateProductPrice?: boolean;
};

type ExpenseUpdateInput = Partial<Pick<
  ExpenseCreateInput,
  'expenseCategoryId' | 'amount' | 'paymentMethod' | 'expenseDate' | 'description'
>>;

export const expensesService = {
  async list(filters?: { from?: string; to?: string; categoryId?: string }) {
    const where: Prisma.ExpenseWhereInput = {};
    if (filters?.categoryId) where.expenseCategoryId = filters.categoryId;
    if (filters?.from || filters?.to) {
      where.expenseDate = {};
      if (filters.from) where.expenseDate.gte = new Date(filters.from);
      if (filters.to) where.expenseDate.lte = new Date(filters.to);
    }
    return prisma.expense.findMany({
      where,
      include: {
        expenseCategory: { select: { id: true, name: true, parent: { select: { id: true, name: true } } } },
        supplier: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
        items: { include: { product: { select: { id: true, name: true, unit: true, category: { select: { id: true, name: true, expenseCategoryId: true } } } } } },
      },
      orderBy: { expenseDate: 'desc' },
    });
  },

  async findById(id: string) {
    const e = await prisma.expense.findUnique({
      where: { id },
      include: {
        expenseCategory: { select: { id: true, name: true, parent: { select: { id: true, name: true } } } },
        supplier: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
        items: { include: { product: { select: { id: true, name: true, unit: true, category: { select: { id: true, name: true, expenseCategoryId: true } } } } } },
      },
    });
    if (!e) throw new AppError('Gider bulunamadı', 404);
    return e;
  },

  async create(data: ExpenseCreateInput, userId: string) {
    return prisma.$transaction(async (tx) => {
      // Compute amount from items if items given
      let amount = new Prisma.Decimal(data.amount);
      if (data.items && data.items.length > 0) {
        const itemTotal = data.items.reduce(
          (sum, i) => sum.plus(new Prisma.Decimal(i.quantity).times(new Prisma.Decimal(i.unitPrice))),
          new Prisma.Decimal(0),
        );
        amount = itemTotal;
      }

      const expense = await tx.expense.create({
        data: {
          expenseCategoryId: data.expenseCategoryId,
          supplierId: data.supplierId,
          amount,
          paymentMethod: data.paymentMethod,
          expenseDate: new Date(data.expenseDate),
          description: data.description,
          createdByUserId: userId,
        },
      });

      if (data.items && data.items.length > 0) {
        for (const item of data.items) {
          const qty = new Prisma.Decimal(item.quantity);
          const unitPrice = new Prisma.Decimal(item.unitPrice);
          const total = qty.times(unitPrice);

          await tx.expenseItem.create({
            data: {
              expenseId: expense.id,
              productId: item.productId,
              quantity: qty,
              unitPrice,
              totalPrice: total,
            },
          });

          // Increase stock
          await tx.product.update({
            where: { id: item.productId },
            data: { stockQuantity: { increment: qty } },
          });

          // Optionally update purchase price
          if (data.updateProductPrice) {
            await tx.product.update({
              where: { id: item.productId },
              data: { purchasePrice: unitPrice },
            });
          }

          // Stock movement
          await tx.stockMovement.create({
            data: {
              productId: item.productId,
              type: 'IN',
              quantity: qty,
              unitPrice,
              referenceType: 'EXPENSE',
              referenceId: expense.id,
              note: `Malzeme alımı - Gider #${expense.id.slice(0, 8)}`,
              createdByUserId: userId,
            },
          });
        }
      }

      await activityLogsService.log({
        actorUserId: userId,
        action: 'CREATE_EXPENSE',
        module: 'expenses',
        entityType: 'Expense',
        entityId: expense.id,
        message: `Gider oluşturuldu: ${amount.toFixed(2)} ₺`,
        metadataJson: { expenseCategoryId: data.expenseCategoryId, hasItems: Boolean(data.items?.length) },
      }, tx);

      return expense;
    });
  },

  async update(id: string, data: ExpenseUpdateInput, userId: string) {
    const existing = await prisma.expense.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!existing) throw new AppError('Gider bulunamadı', 404);

    if (data.expenseCategoryId) {
      const category = await prisma.expenseCategory.findUnique({ where: { id: data.expenseCategoryId } });
      if (!category) throw new AppError('Geçerli kategori seçin', 400);
    }

    return prisma.$transaction(async (tx) => {
      const hasStockItems = existing.items.length > 0;
      const updateData: Prisma.ExpenseUpdateInput = {};

      if (data.expenseCategoryId !== undefined) updateData.expenseCategory = { connect: { id: data.expenseCategoryId } };
      if (data.paymentMethod !== undefined) updateData.paymentMethod = data.paymentMethod;
      if (data.expenseDate !== undefined) updateData.expenseDate = new Date(data.expenseDate);
      if (data.description !== undefined) updateData.description = data.description;
      if (!hasStockItems && data.amount !== undefined) updateData.amount = new Prisma.Decimal(data.amount);

      const updated = await tx.expense.update({
        where: { id },
        data: updateData,
        include: {
          expenseCategory: { select: { id: true, name: true, parent: { select: { id: true, name: true } } } },
          supplier: { select: { id: true, name: true } },
          createdBy: { select: { id: true, name: true } },
          items: { include: { product: { select: { id: true, name: true, unit: true } } } },
        },
      });

      await activityLogsService.log({
        actorUserId: userId,
        action: 'UPDATE_EXPENSE',
        module: 'expenses',
        entityType: 'Expense',
        entityId: existing.id,
        message: hasStockItems
          ? 'Gider güncellendi. Stok etkili ürün kalemleri korunmuştur.'
          : `Gider güncellendi: ${Number(existing.amount).toFixed(2)} ₺ → ${Number(updated.amount).toFixed(2)} ₺`,
        metadataJson: {
          before: {
            expenseCategoryId: existing.expenseCategoryId,
            paymentMethod: existing.paymentMethod,
            expenseDate: existing.expenseDate,
            description: existing.description,
            amount: existing.amount.toString(),
          },
          after: {
            expenseCategoryId: updated.expenseCategoryId,
            paymentMethod: updated.paymentMethod,
            expenseDate: updated.expenseDate,
            description: updated.description,
            amount: updated.amount.toString(),
          },
          stockItemsLocked: hasStockItems,
        },
      }, tx);

      return updated;
    });
  },

  async remove(id: string, userId?: string) {
    const expense = await prisma.expense.findUnique({ where: { id }, include: { items: true } });
    if (!expense) throw new AppError('Gider bulunamadı', 404);

    return prisma.$transaction(async (tx) => {
      // Reverse stock if items exist
      for (const item of expense.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stockQuantity: { decrement: item.quantity } },
        });
        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            type: 'ADJUSTMENT',
            quantity: item.quantity.negated(),
            referenceType: 'EXPENSE',
            referenceId: expense.id,
            note: 'Gider silindi - stok iptali',
            createdByUserId: expense.createdByUserId,
          },
        });
      }
      await activityLogsService.log({
        actorUserId: userId ?? expense.createdByUserId,
        action: 'DELETE_EXPENSE',
        module: 'expenses',
        entityType: 'Expense',
        entityId: expense.id,
        message: `Gider silindi: ${Number(expense.amount).toFixed(2)} ₺`,
        metadataJson: { amount: expense.amount.toString(), reversedStockItemCount: expense.items.length },
      }, tx);
      await tx.expense.delete({ where: { id } });
    });
  },
};
