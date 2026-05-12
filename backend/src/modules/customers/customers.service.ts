import prisma from '../../config/prisma';
import { AppError } from '../../middleware/error.middleware';
import { activityLogsService } from '../activity-logs/activity-logs.service';

type CustomerData = { name: string; phone: string; email?: string; address?: string; notes?: string };

export const customersService = {
  async list(search?: string) {
    return prisma.customer.findMany({
      where: search ? {
        OR: [
          { name: { contains: search } },
          { phone: { contains: search } },
        ],
      } : undefined,
      orderBy: { name: 'asc' },
    });
  },

  async findById(id: string) {
    const c = await prisma.customer.findUnique({
      where: { id },
      include: {
        quotes: {
          select: { id: true, quoteNo: true, status: true, grandTotal: true, quoteDate: true },
          orderBy: { quoteDate: 'desc' },
          take: 10,
        },
      },
    });
    if (!c) throw new AppError('Müşteri bulunamadı', 404);
    return c;
  },

  async create(data: CustomerData, userId?: string) {
    const customer = await prisma.customer.create({ data });
    await activityLogsService.log({
      actorUserId: userId,
      action: 'CREATE_CUSTOMER',
      module: 'customers',
      entityType: 'Customer',
      entityId: customer.id,
      message: `Müşteri eklendi: ${customer.name}`,
    });
    return customer;
  },

  async update(id: string, data: Partial<CustomerData>, userId?: string) {
    const c = await prisma.customer.findUnique({ where: { id } });
    if (!c) throw new AppError('Müşteri bulunamadı', 404);
    const updated = await prisma.customer.update({ where: { id }, data });
    await activityLogsService.log({
      actorUserId: userId,
      action: 'UPDATE_CUSTOMER',
      module: 'customers',
      entityType: 'Customer',
      entityId: updated.id,
      message: `Müşteri düzenlendi: ${updated.name}`,
      metadataJson: { before: { name: c.name, phone: c.phone }, after: { name: updated.name, phone: updated.phone } },
    });
    return updated;
  },

  async remove(id: string) {
    const count = await prisma.quote.count({ where: { customerId: id } });
    if (count > 0) throw new AppError('Bu müşteriye ait teklifler var.', 400);
    return prisma.customer.delete({ where: { id } });
  },
};
