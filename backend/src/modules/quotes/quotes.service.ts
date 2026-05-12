import { Prisma, QuoteStatus } from '@prisma/client';
import prisma from '../../config/prisma';
import { AppError } from '../../middleware/error.middleware';
import { serviceJobsService } from '../service-jobs/service-jobs.service';
import { activityLogsService } from '../activity-logs/activity-logs.service';

type QuoteItemInput = {
  productId?: string;
  itemName?: string;
  categoryName?: string;
  description?: string;
  quantity: number;
  unit?: string;
  unitSalePrice?: number;
  unitCostPrice?: number;
  sortOrder?: number;
};

type QuoteCreateInput = {
  customerId: string;
  quoteDate: string;
  validUntil: string;
  discountAmount?: number;
  laborAmount?: number;
  taxAmount?: number;
  internalNote?: string;
  customerNote?: string;
  items: QuoteItemInput[];
};

const quoteInclude = {
  customer: { select: { id: true, name: true, phone: true, address: true } },
  createdBy: { select: { id: true, name: true } },
  items: { orderBy: { sortOrder: 'asc' as const } },
  serviceJob: { select: { id: true, jobCode: true, status: true, scheduledAt: true } },
  pdfs: { orderBy: { createdAt: 'desc' as const } },
} satisfies Prisma.QuoteInclude;

type PrismaTransaction = Omit<
  Prisma.TransactionClient,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
>;

async function generateQuoteNo(client: PrismaTransaction = prisma): Promise<string> {
  const year = new Date().getFullYear();
  const count = await client.quote.count({
    where: { quoteNo: { startsWith: `TKL-${year}-` } },
  });
  const seq = String(count + 1).padStart(4, '0');
  return `TKL-${year}-${seq}`;
}

type NormalizedQuoteItem = Required<Pick<QuoteItemInput, 'itemName' | 'quantity' | 'unitSalePrice' | 'unitCostPrice'>> &
  Pick<QuoteItemInput, 'productId' | 'categoryName' | 'description' | 'unit' | 'sortOrder'>;

export function calcTotals(
  items: NormalizedQuoteItem[],
  discountAmount: number,
  laborAmount: number,
  taxAmount: number,
) {
  const D = Prisma.Decimal;
  const subtotal = items.reduce(
    (sum, i) => sum.plus(new D(i.quantity).times(new D(i.unitSalePrice))),
    new D(0),
  );
  const costTotal = items.reduce(
    (sum, i) => sum.plus(new D(i.quantity).times(new D(i.unitCostPrice ?? 0))),
    new D(0),
  );
  const grandTotal = subtotal
    .plus(new D(laborAmount))
    .plus(new D(taxAmount))
    .minus(new D(discountAmount));
  const profitTotal = grandTotal.minus(costTotal);

  return { subtotal, costTotal, grandTotal, profitTotal };
}

export async function normalizeQuoteItems(
  items: QuoteItemInput[],
  client: PrismaTransaction = prisma,
): Promise<NormalizedQuoteItem[]> {
  const productIds = Array.from(new Set(items.map((item) => item.productId).filter((id): id is string => Boolean(id))));
  const products = productIds.length
    ? await client.product.findMany({
      where: { id: { in: productIds } },
      include: { category: { select: { name: true } } },
    })
    : [];
  const productById = new Map(products.map((product) => [product.id, product]));

  return items.map((item) => {
    const product = item.productId ? productById.get(item.productId) : undefined;
    if (item.productId && !product) throw new AppError('Seçilen ürün bulunamadı', 404);

    const itemName = item.itemName?.trim() || product?.name;
    if (!itemName) throw new AppError('Kalem adı gerekli', 400);
    if (item.unitSalePrice === undefined && !product) throw new AppError('Manuel kalemlerde satış fiyatı gerekli', 400);

    return {
      ...item,
      itemName,
      categoryName: item.categoryName?.trim() || product?.category.name,
      unit: item.unit || product?.unit || 'Adet',
      unitSalePrice: item.unitSalePrice ?? Number(product!.averageSalePrice),
      unitCostPrice: item.unitCostPrice ?? Number(product?.purchasePrice ?? 0),
    };
  });
}

export const quotesService = {
  async list(status?: string) {
    return prisma.quote.findMany({
      where: status ? { status: status as QuoteStatus } : undefined,
      include: { customer: { select: { id: true, name: true, phone: true } } },
      orderBy: { createdAt: 'desc' },
    });
  },

  async findById(id: string) {
    const q = await prisma.quote.findUnique({ where: { id }, include: quoteInclude });
    if (!q) throw new AppError('Teklif bulunamadı', 404);
    return q;
  },

  async create(data: QuoteCreateInput, userId: string) {
    return prisma.$transaction(async (tx) => {
      const items = await normalizeQuoteItems(data.items, tx);
      const discountAmount = data.discountAmount ?? 0;
      const laborAmount = data.laborAmount ?? 0;
      const taxAmount = data.taxAmount ?? 0;

      const { subtotal, costTotal, grandTotal, profitTotal } = calcTotals(
        items, discountAmount, laborAmount, taxAmount,
      );

      const quoteNo = await generateQuoteNo(tx);
      const D = Prisma.Decimal;

      const quote = await tx.quote.create({
        data: {
          quoteNo,
          customerId: data.customerId,
          quoteDate: new Date(data.quoteDate),
          validUntil: new Date(data.validUntil),
          discountAmount: new D(discountAmount),
          laborAmount: new D(laborAmount),
          taxAmount: new D(taxAmount),
          subtotal,
          grandTotal,
          costTotal,
          profitTotal,
          internalNote: data.internalNote,
          customerNote: data.customerNote,
          createdByUserId: userId,
          items: {
            create: items.map((item, idx) => ({
              productId: item.productId,
              itemName: item.itemName,
              categoryName: item.categoryName,
              description: item.description,
              quantity: new D(item.quantity),
              unit: item.unit,
              unitSalePrice: new D(item.unitSalePrice),
              unitCostPrice: new D(item.unitCostPrice),
              totalSalePrice: new D(item.quantity).times(new D(item.unitSalePrice)),
              totalCostPrice: new D(item.quantity).times(new D(item.unitCostPrice)),
              sortOrder: item.sortOrder ?? idx,
            })),
          },
        },
        include: quoteInclude,
      });
      await activityLogsService.log({
        actorUserId: userId,
        action: 'CREATE_QUOTE',
        module: 'quotes',
        entityType: 'Quote',
        entityId: quote.id,
        message: `Teklif oluşturuldu: ${quote.quoteNo}`,
        metadataJson: { grandTotal: quote.grandTotal.toString(), itemCount: quote.items.length },
      }, tx);
      return quote;
    });
  },

  async update(id: string, data: Partial<QuoteCreateInput> & { status?: QuoteStatus }, userId?: string) {
    const existing = await prisma.quote.findUnique({ where: { id } });
    if (!existing) throw new AppError('Teklif bulunamadı', 404);
    if (existing.status === 'CANCELLED') throw new AppError('İptal edilmiş teklif düzenlenemez', 400);

    const D = Prisma.Decimal;
    const updateData: Prisma.QuoteUpdateInput = {};

    if (data.status) updateData.status = data.status;
    if (data.customerId) updateData.customer = { connect: { id: data.customerId } };
    if (data.quoteDate) updateData.quoteDate = new Date(data.quoteDate);
    if (data.validUntil) updateData.validUntil = new Date(data.validUntil);
    if (data.internalNote !== undefined) updateData.internalNote = data.internalNote;
    if (data.customerNote !== undefined) updateData.customerNote = data.customerNote;

    if (data.items) {
      const items = await normalizeQuoteItems(data.items);
      const discountAmount = data.discountAmount ?? Number(existing.discountAmount);
      const laborAmount = data.laborAmount ?? Number(existing.laborAmount);
      const taxAmount = data.taxAmount ?? Number(existing.taxAmount);

      const { subtotal, costTotal, grandTotal, profitTotal } = calcTotals(
        items, discountAmount, laborAmount, taxAmount,
      );

      updateData.discountAmount = new D(discountAmount);
      updateData.laborAmount = new D(laborAmount);
      updateData.taxAmount = new D(taxAmount);
      updateData.subtotal = subtotal;
      updateData.grandTotal = grandTotal;
      updateData.costTotal = costTotal;
      updateData.profitTotal = profitTotal;

      // Delete old items and recreate
      await prisma.quoteItem.deleteMany({ where: { quoteId: id } });
      updateData.items = {
        create: items.map((item, idx) => ({
          productId: item.productId,
          itemName: item.itemName,
          categoryName: item.categoryName,
          description: item.description,
          quantity: new D(item.quantity),
          unit: item.unit,
          unitSalePrice: new D(item.unitSalePrice),
          unitCostPrice: new D(item.unitCostPrice),
          totalSalePrice: new D(item.quantity).times(new D(item.unitSalePrice)),
          totalCostPrice: new D(item.quantity).times(new D(item.unitCostPrice)),
          sortOrder: item.sortOrder ?? idx,
        })),
      };
    } else {
      if (data.discountAmount !== undefined) updateData.discountAmount = new D(data.discountAmount);
      if (data.laborAmount !== undefined) updateData.laborAmount = new D(data.laborAmount);
      if (data.taxAmount !== undefined) updateData.taxAmount = new D(data.taxAmount);
    }

    const updated = await prisma.quote.update({ where: { id }, data: updateData, include: quoteInclude });
    await activityLogsService.log({
      actorUserId: userId,
      action: 'UPDATE_QUOTE',
      module: 'quotes',
      entityType: 'Quote',
      entityId: updated.id,
      message: `Teklif düzenlendi: ${updated.quoteNo}`,
      metadataJson: { before: { status: existing.status }, after: { status: updated.status } },
    });
    return updated;
  },

  async updateStatus(id: string, status: QuoteStatus, userId?: string) {
    const q = await prisma.quote.findUnique({ where: { id } });
    if (!q) throw new AppError('Teklif bulunamadı', 404);
    if (status === 'APPROVED') {
      throw new AppError('Teklif onaylamak için approve metodunu kullanın', 400);
    }
    const updated = await prisma.quote.update({ where: { id }, data: { status }, include: quoteInclude });
    await activityLogsService.log({
      actorUserId: userId,
      action: 'UPDATE_QUOTE_STATUS',
      module: 'quotes',
      entityType: 'Quote',
      entityId: updated.id,
      message: `Teklif durumu değişti: ${q.status} → ${status}`,
    });
    return updated;
  },

  async approve(id: string, userId: string, options: { scheduledAt?: Date | null; initialJobNote?: string } = {}) {
    return prisma.$transaction(async (tx) => {
      const q = await tx.quote.findUnique({ where: { id } });
      if (!q) throw new AppError('Teklif bulunamadı', 404);
      const quote = await tx.quote.update({ where: { id }, data: { status: 'APPROVED' }, include: quoteInclude });
      const job = await serviceJobsService.convertFromQuote(id, userId, tx, {
        scheduledAt: options.scheduledAt ?? null,
        initialLogNote: options.initialJobNote || 'Teklif onaylandı ve iş kaydı oluşturuldu.',
        status: 'PLANNED',
      });
      await activityLogsService.log({
        actorUserId: userId,
        action: 'APPROVE_QUOTE_CREATE_JOB',
        module: 'quotes',
        entityType: 'Quote',
        entityId: quote.id,
        message: `Teklif onaylandı ve iş kaydı oluşturuldu: ${job.jobCode}`,
        metadataJson: { serviceJobId: job.id, scheduledAt: job.scheduledAt },
      }, tx);
      return { quote, serviceJob: job };
    });
  },

  async convertToJob(id: string, userId: string) {
    return prisma.$transaction(async (tx) => {
      const job = await serviceJobsService.convertFromQuote(id, userId, tx);
      await activityLogsService.log({
        actorUserId: userId,
        action: 'CONVERT_QUOTE_TO_JOB',
        module: 'quotes',
        entityType: 'Quote',
        entityId: id,
        message: `Teklif işe dönüştürüldü: ${job.jobCode}`,
        metadataJson: { serviceJobId: job.id },
      }, tx);
      return job;
    });
  },
};
