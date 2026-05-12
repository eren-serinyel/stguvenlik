import { Prisma, ServiceJobStatus } from '@prisma/client';
import prisma from '../../config/prisma';
import { AppError } from '../../middleware/error.middleware';
import { activityLogsService } from '../activity-logs/activity-logs.service';

type PrismaTransaction = Omit<
  Prisma.TransactionClient,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
>;

export async function generateJobCode(client: PrismaTransaction = prisma): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `ST-${year}-`;
  const latest = await client.serviceJob.findFirst({
    where: { jobCode: { startsWith: prefix } },
    orderBy: { jobCode: 'desc' },
    select: { jobCode: true },
  });

  const lastSeq = latest ? Number(latest.jobCode.slice(prefix.length)) : 0;
  return `${prefix}${String(lastSeq + 1).padStart(4, '0')}`;
}

export const serviceJobsService = {
  async list(filters?: { from?: string; to?: string }) {
    const where: Prisma.ServiceJobWhereInput = {};
    if (filters?.from || filters?.to) {
      where.scheduledAt = {};
      if (filters.from) where.scheduledAt.gte = new Date(filters.from);
      if (filters.to) where.scheduledAt.lte = new Date(filters.to);
    }
    return prisma.serviceJob.findMany({
      where: filters?.from || filters?.to ? { ...where, status: { in: ['PLANNED', 'IN_PROGRESS'] } } : where,
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        quote: { select: { id: true, quoteNo: true } },
      },
      orderBy: [{ scheduledAt: 'asc' }, { createdAt: 'desc' }],
    });
  },

  async upcoming(days = 7) {
    const now = new Date();
    const until = new Date(now);
    until.setDate(until.getDate() + days);
    return prisma.serviceJob.findMany({
      where: {
        status: { in: ['PLANNED', 'IN_PROGRESS'] },
        scheduledAt: { lte: until },
      },
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        quote: { select: { id: true, quoteNo: true } },
      },
      orderBy: { scheduledAt: 'asc' },
    });
  },

  async findById(id: string) {
    const job = await prisma.serviceJob.findUnique({
      where: { id },
      include: {
        customer: { select: { id: true, name: true, phone: true, email: true, address: true } },
        quote: {
          select: {
            id: true,
            quoteNo: true,
            quoteDate: true,
            grandTotal: true,
            laborAmount: true,
            status: true,
            items: { orderBy: { sortOrder: 'asc' } },
          },
        },
        logs: {
          include: { createdBy: { select: { id: true, name: true } } },
          orderBy: [{ actionDate: 'desc' }, { createdAt: 'desc' }],
        },
      },
    });
    if (!job) throw new AppError('İş kaydı bulunamadı', 404);
    return job;
  },

  async findByCode(jobCode: string) {
    const job = await prisma.serviceJob.findFirst({
      where: { jobCode },
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        quote: { select: { id: true, quoteNo: true } },
      },
    });
    if (!job) throw new AppError('İş kodu bulunamadı', 404);
    return job;
  },

  async addLog(id: string, note: string, userId?: string) {
    const job = await prisma.serviceJob.findUnique({ where: { id }, select: { id: true } });
    if (!job) throw new AppError('İş kaydı bulunamadı', 404);

    const log = await prisma.serviceJobLog.create({
      data: {
        serviceJobId: id,
        note,
        actionDate: new Date(),
        createdByUserId: userId,
      },
      include: { createdBy: { select: { id: true, name: true } } },
    });
    await activityLogsService.log({
      actorUserId: userId,
      action: 'CREATE_SERVICE_JOB_LOG',
      module: 'service-jobs',
      entityType: 'ServiceJob',
      entityId: id,
      message: 'İş logu eklendi',
      metadataJson: { note },
    });
    return log;
  },

  async updateStatus(id: string, status: ServiceJobStatus, userId?: string) {
    const job = await prisma.serviceJob.findUnique({ where: { id } });
    if (!job) throw new AppError('İş kaydı bulunamadı', 404);

    const data: Prisma.ServiceJobUpdateInput = { status };
    if (status === 'IN_PROGRESS' && !job.startedAt) data.startedAt = new Date();
    if (status === 'COMPLETED' && !job.completedAt) data.completedAt = new Date();

    const updated = await prisma.serviceJob.update({ where: { id }, data });
    await this.addLog(id, `Durum güncellendi: ${status}`, userId);
    await activityLogsService.log({
      actorUserId: userId,
      action: 'UPDATE_SERVICE_JOB_STATUS',
      module: 'service-jobs',
      entityType: 'ServiceJob',
      entityId: id,
      message: `İş durumu değişti: ${job.status} → ${status}`,
    });
    return updated;
  },

  async convertFromQuote(
    quoteId: string,
    userId: string,
    client: PrismaTransaction = prisma,
    options: { scheduledAt?: Date | null; initialLogNote?: string; status?: ServiceJobStatus } = {},
  ) {
    const existing = await client.serviceJob.findUnique({
      where: { quoteId },
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        quote: { select: { id: true, quoteNo: true } },
      },
    });
    if (existing) {
      if (options.scheduledAt !== undefined) {
        return client.serviceJob.update({
          where: { id: existing.id },
          data: { scheduledAt: options.scheduledAt },
          include: {
            customer: { select: { id: true, name: true, phone: true } },
            quote: { select: { id: true, quoteNo: true } },
          },
        });
      }
      return existing;
    }

    const quote = await client.quote.findUnique({
      where: { id: quoteId },
      select: { id: true, quoteNo: true, customerId: true, customerNote: true, status: true },
    });
    if (!quote) throw new AppError('Teklif bulunamadı', 404);

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const jobCode = await generateJobCode(client);
      try {
        const job = await client.serviceJob.create({
          data: {
            jobCode,
            customerId: quote.customerId,
            quoteId: quote.id,
            status: options.status || 'PLANNED',
            scheduledAt: options.scheduledAt ?? null,
            description: quote.customerNote || `Teklif ${quote.quoteNo} için iş kaydı`,
            startedAt: null,
          },
          include: {
            customer: { select: { id: true, name: true, phone: true } },
            quote: { select: { id: true, quoteNo: true } },
          },
        });

        await client.serviceJobLog.create({
          data: {
            serviceJobId: job.id,
            note: options.initialLogNote || 'Teklif onaylandı ve iş kaydı oluşturuldu.',
            actionDate: new Date(),
            createdByUserId: userId,
          },
        });

        await activityLogsService.log({
          actorUserId: userId,
          action: 'CREATE_SERVICE_JOB',
          module: 'service-jobs',
          entityType: 'ServiceJob',
          entityId: job.id,
          message: `İş kaydı oluşturuldu: ${job.jobCode}`,
        }, client);

        return job;
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError
          && error.code === 'P2002'
          && Array.isArray(error.meta?.target)
          && error.meta?.target.includes('job_code')
        ) {
          continue;
        }
        throw error;
      }
    }

    throw new AppError('İş kodu oluşturulamadı, lütfen tekrar deneyin.', 500);
  },

  async consumeMaterials(jobId: string, userId: string) {
    const job = await prisma.serviceJob.findUnique({
      where: { id: jobId },
      include: {
        quote: {
          include: {
            items: {
              where: { productId: { not: null } },
              include: { product: true },
            },
          },
        },
      },
    });

    if (!job) throw new AppError('İş kaydı bulunamadı', 404);
    if (!job.quote) throw new AppError('İşle ilişkili teklif bulunamadı', 404);
    if (job.materialsConsumedAt) {
      throw new AppError('Bu iş için malzemeler zaten stoktan düşülmüştür', 409);
    }

    const quoteItems = job.quote.items || [];
    if (quoteItems.length === 0) {
      throw new AppError('Teklif kalemleri bulunmamaktadır', 400);
    }

    // Validate stock availability
    const insufficientProducts: string[] = [];
    for (const item of quoteItems) {
      if (!item.product) continue;
      if (item.product.stockQuantity.lessThan(item.quantity)) {
        insufficientProducts.push(
          `${item.product.name}: stok ${item.product.stockQuantity}, gerekli ${item.quantity}`
        );
      }
    }

    if (insufficientProducts.length > 0) {
      throw new AppError(
        `Yetersiz stok:\n${insufficientProducts.join('\n')}`,
        400
      );
    }

    // Consume materials in a transaction
    return prisma.$transaction(async (tx) => {
      // Decrement stock and create movements
      for (const item of quoteItems) {
        if (!item.product) continue;

        await tx.product.update({
          where: { id: item.product.id },
          data: {
            stockQuantity: {
              decrement: item.quantity,
            },
          },
        });

        await tx.stockMovement.create({
          data: {
            productId: item.product.id,
            type: 'OUT',
            quantity: item.quantity,
            unitPrice: item.unitCostPrice,
            referenceType: 'SERVICE_JOB',
            referenceId: jobId,
            note: `İş için stoktan düşüldü: ${job.jobCode}`,
            createdByUserId: userId,
          },
        });
        await activityLogsService.log({
          actorUserId: userId,
          action: 'CREATE_STOCK_MOVEMENT',
          module: 'stock',
          entityType: 'StockMovement',
          entityId: item.product.id,
          message: `Stoktan düşüldü: ${item.product.name} (${item.quantity})`,
          metadataJson: { productId: item.product.id, serviceJobId: jobId, quantity: item.quantity.toString() },
        }, tx);
      }

      // Create log entry
      await tx.serviceJobLog.create({
        data: {
          serviceJobId: jobId,
          note: 'Teklif kalemleri stoktan düşüldü.',
          actionDate: new Date(),
          createdByUserId: userId,
        },
      });

      // Update job
      const updated = await tx.serviceJob.update({
        where: { id: jobId },
        data: {
          materialsConsumedAt: new Date(),
          materialsConsumedByUserId: userId,
        },
        include: {
          customer: { select: { id: true, name: true, phone: true, email: true } },
          quote: { select: { id: true, quoteNo: true, quoteDate: true, grandTotal: true } },
          logs: {
            include: { createdBy: { select: { id: true, name: true } } },
            orderBy: [{ actionDate: 'desc' }, { createdAt: 'desc' }],
          },
        },
      });

      return updated;
    });
  },

  async create(
    customerId: string,
    userId: string,
    data: {
      quoteId?: string | null;
      description?: string;
      status?: ServiceJobStatus;
      scheduledAt?: Date | null;
      startedAt?: Date;
      completedAt?: Date;
      initialLogNote?: string;
    } = {}
  ) {
    const customer = await prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) throw new AppError('Müşteri bulunamadı', 404);

    let quoteData: unknown = undefined;
    if (data.quoteId) {
      const existingJob = await prisma.serviceJob.findFirst({
        where: { quoteId: data.quoteId },
        select: { id: true, jobCode: true },
      });
      if (existingJob) {
        throw new AppError(`Bu teklif için zaten bir iş kaydı var: ${existingJob.jobCode}`, 409);
      }

      quoteData = await prisma.quote.findUnique({
        where: { id: data.quoteId },
        select: { id: true, quoteNo: true, customerId: true },
      });
      if (!quoteData) throw new AppError('Teklif bulunamadı', 404);
      const quote = quoteData as { customerId: string };
      if (quote.customerId !== customerId) {
        throw new AppError('Seçilen teklif bu müşteriye ait değil', 400);
      }
    }

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const jobCode = await generateJobCode();
      try {
        const job = await prisma.serviceJob.create({
          data: {
            jobCode,
            customerId,
            quoteId: data.quoteId || undefined,
            status: data.status || 'PLANNED',
            description: data.description,
            scheduledAt: data.scheduledAt,
            startedAt: data.startedAt,
            completedAt: data.completedAt,
          },
          include: {
            customer: { select: { id: true, name: true, phone: true, email: true, address: true } },
            quote: { select: { id: true, quoteNo: true, quoteDate: true, grandTotal: true, status: true } },
            logs: {
              include: { createdBy: { select: { id: true, name: true } } },
              orderBy: [{ actionDate: 'desc' }, { createdAt: 'desc' }],
            },
          },
        });

        const logNote = data.initialLogNote || 'İş kaydı oluşturuldu.';
        await prisma.serviceJobLog.create({
          data: {
            serviceJobId: job.id,
            note: logNote,
            actionDate: new Date(),
            createdByUserId: userId,
          },
        });

        await activityLogsService.log({
          actorUserId: userId,
          action: 'CREATE_SERVICE_JOB',
          module: 'service-jobs',
          entityType: 'ServiceJob',
          entityId: job.id,
          message: `İş kaydı oluşturuldu: ${job.jobCode}`,
        });

        return job;
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError
          && error.code === 'P2002'
          && Array.isArray(error.meta?.target)
          && error.meta?.target.includes('job_code')
        ) {
          continue;
        }
        throw error;
      }
    }

    throw new AppError('İş kodu oluşturulamadı, lütfen tekrar deneyin.', 500);
  },

  async update(
    id: string,
    userId: string,
    data: {
      customerId?: string;
      description?: string;
      status?: ServiceJobStatus;
      scheduledAt?: Date | null;
      startedAt?: Date | null;
      completedAt?: Date | null;
    }
  ) {
    const job = await prisma.serviceJob.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        startedAt: true,
        completedAt: true,
        scheduledAt: true,
        customerId: true,
        quoteId: true,
      },
    });
    if (!job) throw new AppError('İş kaydı bulunamadı', 404);

    if (data.customerId && data.customerId !== job.customerId) {
      const customer = await prisma.customer.findUnique({ where: { id: data.customerId } });
      if (!customer) throw new AppError('Yeni müşteri bulunamadı', 404);
    }

    const updateData: Prisma.ServiceJobUpdateInput = {};
    if (data.customerId !== undefined) updateData.customer = { connect: { id: data.customerId } };
    if (data.description !== undefined) updateData.description = data.description;
    if (data.scheduledAt !== undefined) updateData.scheduledAt = data.scheduledAt;
    if (data.status !== undefined) {
      updateData.status = data.status;
      if (data.status === 'COMPLETED' && !job.completedAt && data.completedAt === undefined) {
        updateData.completedAt = new Date();
      }
    }
    if (data.startedAt !== undefined) updateData.startedAt = data.startedAt;
    if (data.completedAt !== undefined) updateData.completedAt = data.completedAt;

    const updated = await prisma.serviceJob.update({
      where: { id },
      data: updateData,
      include: {
        customer: { select: { id: true, name: true, phone: true, email: true, address: true } },
        quote: { select: { id: true, quoteNo: true, quoteDate: true, grandTotal: true, status: true } },
        logs: {
          include: { createdBy: { select: { id: true, name: true } } },
          orderBy: [{ actionDate: 'desc' }, { createdAt: 'desc' }],
        },
      },
    });

    if (data.status !== undefined && data.status !== job.status) {
      await prisma.serviceJobLog.create({
        data: {
          serviceJobId: id,
          note: `Durum güncellendi: ${job.status} → ${data.status}`,
          actionDate: new Date(),
          createdByUserId: userId,
        },
      });
    }

    await activityLogsService.log({
      actorUserId: userId,
      action: 'UPDATE_SERVICE_JOB',
      module: 'service-jobs',
      entityType: 'ServiceJob',
      entityId: updated.id,
      message: `İş kaydı güncellendi: ${updated.jobCode}`,
      metadataJson: {
        before: { status: job.status, scheduledAt: job.scheduledAt },
        after: { status: updated.status, scheduledAt: updated.scheduledAt },
      },
    });

    return updated;
  },

  async cancel(id: string, userId: string) {
    const job = await prisma.serviceJob.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!job) throw new AppError('İş kaydı bulunamadı', 404);

    const updated = await prisma.serviceJob.update({
      where: { id },
      data: { status: 'CANCELLED' },
      include: {
        customer: { select: { id: true, name: true, phone: true, email: true, address: true } },
        quote: { select: { id: true, quoteNo: true, quoteDate: true, grandTotal: true, status: true } },
        logs: {
          include: { createdBy: { select: { id: true, name: true } } },
          orderBy: [{ actionDate: 'desc' }, { createdAt: 'desc' }],
        },
      },
    });

    await prisma.serviceJobLog.create({
      data: {
        serviceJobId: id,
        note: 'İş kaydı iptal edildi.',
        actionDate: new Date(),
        createdByUserId: userId,
      },
    });

    await activityLogsService.log({
      actorUserId: userId,
      action: 'CANCEL_SERVICE_JOB',
      module: 'service-jobs',
      entityType: 'ServiceJob',
      entityId: updated.id,
      message: `İş kaydı iptal edildi: ${updated.jobCode}`,
    });

    return updated;
  },
};
