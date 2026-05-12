import { Prisma } from '@prisma/client';
import prisma from '../../config/prisma';

type PrismaTransaction = Omit<
  Prisma.TransactionClient,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
>;

type ActivityLogInput = {
  actorUserId?: string | null;
  actorName?: string | null;
  action: string;
  module: string;
  entityType: string;
  entityId: string;
  message: string;
  metadataJson?: Prisma.InputJsonValue | null;
};

export const activityLogsService = {
  async log(data: ActivityLogInput, client: PrismaTransaction = prisma) {
    if (!('activityLog' in client)) return null;

    let actorName = data.actorName ?? null;
    let actorUserId = data.actorUserId ?? null;

    if (!actorName && data.actorUserId && 'user' in client) {
      const user = await client.user.findUnique({
        where: { id: data.actorUserId },
        select: { name: true },
      });
      actorName = user?.name ?? null;
      if (!user) actorUserId = null;
    }

    return client.activityLog.create({
      data: {
        actorUserId,
        actorName,
        action: data.action,
        module: data.module,
        entityType: data.entityType,
        entityId: data.entityId,
        message: data.message,
        metadataJson: data.metadataJson ?? Prisma.JsonNull,
      },
    });
  },

  async list(filters?: {
    module?: string;
    entityType?: string;
    entityId?: string;
    from?: string;
    to?: string;
  }) {
    const where: Prisma.ActivityLogWhereInput = {};
    if (filters?.module) where.module = filters.module;
    if (filters?.entityType) where.entityType = filters.entityType;
    if (filters?.entityId) where.entityId = filters.entityId;
    if (filters?.from || filters?.to) {
      where.createdAt = {};
      if (filters.from) where.createdAt.gte = new Date(filters.from);
      if (filters.to) where.createdAt.lte = new Date(filters.to);
    }

    return prisma.activityLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 300,
    });
  },
};
