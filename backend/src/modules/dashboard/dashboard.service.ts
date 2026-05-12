import { Prisma } from '@prisma/client';
import prisma from '../../config/prisma';

export const dashboardService = {
  async getSummary() {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const [
      monthExpenses,
      monthSales,
      pendingQuotes,
      approvedQuotes,
      recentExpenses,
      recentQuotes,
      products,
      lowStockProducts,
    ] = await Promise.all([
      // This month expenses
      prisma.expense.aggregate({
        where: { expenseDate: { gte: startOfMonth, lte: endOfMonth } },
        _sum: { amount: true },
      }),
      // This month approved quote totals
      prisma.quote.aggregate({
        where: {
          status: 'APPROVED',
          quoteDate: { gte: startOfMonth, lte: endOfMonth },
        },
        _sum: { grandTotal: true },
      }),
      // Pending quotes count
      prisma.quote.count({ where: { status: { in: ['DRAFT', 'SENT'] } } }),
      // Approved quotes count this month
      prisma.quote.count({ where: { status: 'APPROVED', quoteDate: { gte: startOfMonth, lte: endOfMonth } } }),
      // Recent expenses
      prisma.expense.findMany({
        take: 5,
        orderBy: { expenseDate: 'desc' },
        include: {
          expenseCategory: { select: { name: true, parent: { select: { name: true } } } },
        },
      }),
      // Recent quotes
      prisma.quote.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: { customer: { select: { name: true } } },
      }),
      // Stock value
      prisma.product.findMany({
        where: { isActive: true },
        select: { stockQuantity: true, averageSalePrice: true },
      }),
      // Low stock
      prisma.product.findMany({
        where: { isActive: true, stockQuantity: { lte: new Prisma.Decimal(5) } },
        include: { category: { select: { name: true } } },
        orderBy: { stockQuantity: 'asc' },
        take: 10,
      }),
    ]);

    const totalStockValue = products.reduce((sum, p) => {
      return sum + Number(p.stockQuantity) * Number(p.averageSalePrice);
    }, 0);

    const monthExpenseTotal = Number(monthExpenses._sum.amount ?? 0);
    const monthSaleTotal = Number(monthSales._sum.grandTotal ?? 0);
    const netProfit = monthSaleTotal - monthExpenseTotal;

    return {
      month: {
        expenses: monthExpenseTotal,
        sales: monthSaleTotal,
        netProfit,
      },
      quotes: {
        pending: pendingQuotes,
        approvedThisMonth: approvedQuotes,
      },
      stock: {
        totalValue: totalStockValue,
        lowStockProducts,
      },
      recentExpenses,
      recentQuotes,
    };
  },
};
