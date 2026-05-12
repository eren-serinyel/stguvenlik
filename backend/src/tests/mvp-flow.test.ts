import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { Prisma } from '@prisma/client';
import prisma from '../config/prisma';
import { expensesService } from '../modules/expenses/expenses.service';
import { expenseCategoriesService } from '../modules/expense-categories/expense-categories.service';
import { productsService } from '../modules/products/products.service';
import { calcTotals, normalizeQuoteItems, quotesService } from '../modules/quotes/quotes.service';
import { generateJobCode, serviceJobsService } from '../modules/service-jobs/service-jobs.service';
import { generateQuotePdf } from '../utils/pdf';

async function testQuoteProductDefaultsAndOverrides() {
  const product = {
    id: 'product-1',
    name: 'IP Camera',
    brand: 'Acme',
    unit: 'Adet',
    averageSalePrice: new Prisma.Decimal(150),
    purchasePrice: new Prisma.Decimal(90),
    category: { name: 'Cameras' },
  };

  const client = {
    product: {
      findMany: async () => [product],
    },
  };

  const [defaulted, overridden] = await normalizeQuoteItems(
    [
      { productId: product.id, quantity: 2 },
      { productId: product.id, itemName: 'Custom camera name', quantity: 1, unitSalePrice: 175 },
    ],
    client as never,
  );

  assert.equal(defaulted.itemName, product.name);
  assert.equal(defaulted.categoryName, product.category.name);
  assert.equal(defaulted.unit, product.unit);
  assert.equal(defaulted.unitSalePrice, 150);
  assert.equal(defaulted.unitCostPrice, 90);
  assert.equal(overridden.itemName, 'Custom camera name');
  assert.equal(overridden.unitSalePrice, 175);
  assert.equal(overridden.unitCostPrice, 90);
}

async function testQuoteCalculations() {
  const totals = calcTotals(
    [
      { itemName: 'Camera', quantity: 2, unitSalePrice: 150, unitCostPrice: 90 },
      { itemName: 'Cable', quantity: 3, unitSalePrice: 20, unitCostPrice: 8 },
    ],
    10,
    50,
    25,
  );

  assert.equal(Number(totals.subtotal), 360);
  assert.equal(Number(totals.costTotal), 204);
  assert.equal(Number(totals.grandTotal), 425);
  assert.equal(Number(totals.profitTotal), 221);
}

async function testExpenseMaterialPurchaseTransaction() {
  const originalTransaction = prisma.$transaction;
  const calls: string[] = [];
  const createdExpense = { id: 'expense-1' };

  const tx = {
    expense: {
      create: async ({ data }: { data: { amount: Prisma.Decimal; expenseCategoryId: string } }) => {
        calls.push(`expense:${Number(data.amount)}:${data.expenseCategoryId}`);
        return createdExpense;
      },
    },
    expenseItem: {
      create: async ({ data }: { data: { quantity: Prisma.Decimal; unitPrice: Prisma.Decimal; totalPrice: Prisma.Decimal } }) => {
        calls.push(`item:${Number(data.quantity)}:${Number(data.unitPrice)}:${Number(data.totalPrice)}`);
      },
    },
    product: {
      update: async ({ data }: { data: { stockQuantity?: { increment: Prisma.Decimal }; purchasePrice?: Prisma.Decimal } }) => {
        if (data.stockQuantity) calls.push(`stock:${Number(data.stockQuantity.increment)}`);
        if (data.purchasePrice) calls.push(`price:${Number(data.purchasePrice)}`);
      },
    },
    stockMovement: {
      create: async ({ data }: { data: { type: string; quantity: Prisma.Decimal; referenceType: string; referenceId: string } }) => {
        calls.push(`movement:${data.type}:${Number(data.quantity)}:${data.referenceType}:${data.referenceId}`);
      },
    },
  };

  (prisma as unknown as { $transaction: (fn: (client: unknown) => Promise<unknown>) => Promise<unknown> }).$transaction =
    async (fn) => {
      calls.push('transaction:start');
      const result = await fn(tx);
      calls.push('transaction:end');
      return result;
    };

  try {
    await expensesService.create(
      {
        expenseCategoryId: 'ec-alinan-kameralar',
        amount: 999,
        paymentMethod: 'CASH',
        expenseDate: '2026-05-08',
        items: [{ productId: 'product-1', quantity: 3, unitPrice: 40, totalPrice: 120 } as never],
        updateProductPrice: true,
      },
      'user-1',
    );
  } finally {
    (prisma as unknown as { $transaction: typeof originalTransaction }).$transaction = originalTransaction;
  }

  assert.deepEqual(calls, [
    'transaction:start',
    'expense:120:ec-alinan-kameralar',
    'item:3:40:120',
    'stock:3',
    'price:40',
    'movement:IN:3:EXPENSE:expense-1',
    'transaction:end',
  ]);
}

async function testProductListingAndCreate() {
  const originalFindMany = prisma.product.findMany;
  const originalCreate = prisma.product.create;
  const calls: string[] = [];

  (prisma.product as unknown as { findMany: (args: unknown) => Promise<unknown[]> }).findMany = async (args) => {
    calls.push(`list:${JSON.stringify(args)}`);
    return [];
  };
  (prisma.product as unknown as { create: (args: { data: { name: string; averageSalePrice: Prisma.Decimal } }) => Promise<unknown> }).create = async (args) => {
    calls.push(`create:${args.data.name}:${Number(args.data.averageSalePrice)}`);
    return { id: 'product-1', ...args.data };
  };

  try {
    await productsService.list({ search: 'camera', isActive: true });
    await productsService.create({
      categoryId: 'category-1',
      name: 'Camera',
      purchasePrice: 100,
      minSalePrice: 130,
      averageSalePrice: 160,
      stockQuantity: 0,
      unit: 'Adet',
    });
  } finally {
    (prisma.product as unknown as { findMany: typeof originalFindMany }).findMany = originalFindMany;
    (prisma.product as unknown as { create: typeof originalCreate }).create = originalCreate;
  }

  assert(calls[0].includes('camera'));
  assert.equal(calls[1], 'create:Camera:160');
}

async function testExpenseCategoryDetailEndpointShape() {
  const originalFindUnique = prisma.expenseCategory.findUnique;
  const originalFindManyCategories = prisma.expenseCategory.findMany;
  const originalFindManyExpenses = prisma.expense.findMany;

  let expenseFindManyArgs: unknown;
  (prisma.expenseCategory as unknown as { findUnique: (args: unknown) => Promise<unknown> }).findUnique = async () => ({
    id: 'ec-alinan-kameralar',
    name: 'Alınan Kameralar',
    parentId: 'ec-malzeme-alimi',
    parent: { id: 'ec-malzeme-alimi', name: 'Malzeme Alımı' },
    children: [],
  });
  (prisma.expenseCategory as unknown as { findMany: (args: unknown) => Promise<unknown> }).findMany = async () => [];
  (prisma.expense as unknown as { findMany: (args: unknown) => Promise<unknown[]> }).findMany = async (args) => {
    expenseFindManyArgs = args;
    return [{
      id: 'expense-1',
      amount: new Prisma.Decimal(200),
      expenseDate: new Date('2026-05-08'),
      paymentMethod: 'CASH',
      description: 'Camera purchase',
      expenseCategory: { id: 'ec-alinan-kameralar', name: 'Alınan Kameralar', parent: { id: 'ec-malzeme-alimi', name: 'Malzeme Alımı' } },
      items: [{
        id: 'item-1',
        quantity: new Prisma.Decimal(2),
        unitPrice: new Prisma.Decimal(100),
        totalPrice: new Prisma.Decimal(200),
        product: { id: 'product-1', name: 'Camera', brand: 'Acme', model: 'MVP', unit: 'Adet' },
      }],
    }];
  };

  try {
    const result = await expenseCategoriesService.findExpensesByCategory('ec-alinan-kameralar', true) as {
      expenses: Array<{ items: unknown[] }>;
      expenseCount: number;
      totalAmount: string;
    };
    assert.equal(result.expenses.length, 1);
    assert.equal(result.expenses[0].items.length, 1);
    assert.equal(result.expenseCount, 1);
    assert.equal(result.totalAmount, '200.00');
    assert(JSON.stringify(expenseFindManyArgs).includes('ec-alinan-kameralar'));
  } finally {
    (prisma.expenseCategory as unknown as { findUnique: typeof originalFindUnique }).findUnique = originalFindUnique;
    (prisma.expenseCategory as unknown as { findMany: typeof originalFindManyCategories }).findMany = originalFindManyCategories;
    (prisma.expense as unknown as { findMany: typeof originalFindManyExpenses }).findMany = originalFindManyExpenses;
  }
}

async function testParentCategoryIncludesChildren() {
  const originalFindUnique = prisma.expenseCategory.findUnique;
  const originalFindManyCategories = prisma.expenseCategory.findMany;
  const originalFindManyExpenses = prisma.expense.findMany;

  let expenseFindManyArgs: unknown;
  (prisma.expenseCategory as unknown as { findUnique: (args: unknown) => Promise<unknown> }).findUnique = async () => ({
    id: 'ec-malzeme-alimi',
    name: 'Malzeme Alımı',
    parentId: null,
    parent: null,
    children: [
      { id: 'ec-alinan-kameralar', name: 'Alınan Kameralar', parentId: 'ec-malzeme-alimi' },
      { id: 'ec-alinan-kablolar', name: 'Alınan Kablolar', parentId: 'ec-malzeme-alimi' },
    ],
  });
  (prisma.expenseCategory as unknown as { findMany: (args: unknown) => Promise<unknown> }).findMany = async () => [];
  (prisma.expense as unknown as { findMany: (args: unknown) => Promise<unknown[]> }).findMany = async (args) => {
    expenseFindManyArgs = args;
    return [];
  };

  try {
    await expenseCategoriesService.findExpensesByCategory('ec-malzeme-alimi', true);
    const serializedArgs = JSON.stringify(expenseFindManyArgs);
    assert(serializedArgs.includes('ec-malzeme-alimi'));
    assert(serializedArgs.includes('ec-alinan-kameralar'));
    assert(serializedArgs.includes('ec-alinan-kablolar'));
  } finally {
    (prisma.expenseCategory as unknown as { findUnique: typeof originalFindUnique }).findUnique = originalFindUnique;
    (prisma.expenseCategory as unknown as { findMany: typeof originalFindManyCategories }).findMany = originalFindManyCategories;
    (prisma.expense as unknown as { findMany: typeof originalFindManyExpenses }).findMany = originalFindManyExpenses;
  }
}

async function testJobCodeGenerationUniqueness() {
  const client = {
    serviceJob: {
      findFirst: async () => ({ jobCode: `ST-${new Date().getFullYear()}-0007` }),
    },
  };
  const generated = await generateJobCode(client as never);
  assert.equal(generated, `ST-${new Date().getFullYear()}-0008`);
  assert(/^ST-\d{4}-\d{4}$/.test(generated));
}

async function testQuoteToJobConversionCreatesRecord() {
  const originalFindUnique = prisma.serviceJob.findUnique;
  const originalFindFirst = prisma.serviceJob.findFirst;
  const originalQuoteFindUnique = prisma.quote.findUnique;
  const originalCreateJob = prisma.serviceJob.create;
  const originalCreateLog = prisma.serviceJobLog.create;

  const calls: string[] = [];
  (prisma.serviceJob as unknown as { findUnique: (args: unknown) => Promise<unknown> }).findUnique = async () => null;
  (prisma.serviceJob as unknown as { findFirst: (args: unknown) => Promise<unknown> }).findFirst = async () => ({ jobCode: `ST-${new Date().getFullYear()}-0001` });
  (prisma.quote as unknown as { findUnique: (args: unknown) => Promise<unknown> }).findUnique = async () => ({
    id: 'quote-1',
    quoteNo: 'TKL-2026-0001',
    customerId: 'customer-1',
    customerNote: 'Kurulum planı',
    status: 'APPROVED',
  });
  (prisma.serviceJob as unknown as { create: (args: { data: { jobCode: string; customerId: string; quoteId: string; status: string } }) => Promise<unknown> }).create = async (args) => {
    calls.push(`job:${args.data.jobCode}:${args.data.customerId}:${args.data.quoteId}:${args.data.status}`);
    return { id: 'job-1', ...args.data };
  };
  (prisma.serviceJobLog as unknown as { create: (args: { data: { serviceJobId: string; note: string } }) => Promise<unknown> }).create = async (args) => {
    calls.push(`log:${args.data.serviceJobId}:${args.data.note}`);
    return { id: 'log-1', ...args.data };
  };

  try {
    const result = await serviceJobsService.convertFromQuote('quote-1', 'user-1') as { id: string; quoteId: string };
    assert.equal(result.id, 'job-1');
    assert.equal(result.quoteId, 'quote-1');
    assert(calls.some((c) => c.includes('job:ST-')));
    assert(calls.some((c) => c.includes('Teklif onaylandı ve iş kaydı oluşturuldu.')));
  } finally {
    (prisma.serviceJob as unknown as { findUnique: typeof originalFindUnique }).findUnique = originalFindUnique;
    (prisma.serviceJob as unknown as { findFirst: typeof originalFindFirst }).findFirst = originalFindFirst;
    (prisma.quote as unknown as { findUnique: typeof originalQuoteFindUnique }).findUnique = originalQuoteFindUnique;
    (prisma.serviceJob as unknown as { create: typeof originalCreateJob }).create = originalCreateJob;
    (prisma.serviceJobLog as unknown as { create: typeof originalCreateLog }).create = originalCreateLog;
  }
}

async function testQuoteToJobDuplicatePrevention() {
  const originalFindUnique = prisma.serviceJob.findUnique;
  (prisma.serviceJob as unknown as { findUnique: (args: unknown) => Promise<unknown> }).findUnique = async () => ({
    id: 'job-existing',
    quoteId: 'quote-1',
    jobCode: 'ST-2026-0002',
  });

  try {
    const result = await serviceJobsService.convertFromQuote('quote-1', 'user-1') as { id: string; jobCode: string };
    assert.equal(result.id, 'job-existing');
    assert.equal(result.jobCode, 'ST-2026-0002');
  } finally {
    (prisma.serviceJob as unknown as { findUnique: typeof originalFindUnique }).findUnique = originalFindUnique;
  }
}

async function testApproveQuoteCreatesScheduledJob() {
  const originalTransaction = prisma.$transaction;
  const calls: string[] = [];
  const scheduledAt = new Date('2026-05-14T10:00:00.000Z');

  const tx = {
    quote: {
      findUnique: async () => ({ id: 'quote-approve', quoteNo: 'TKL-2026-0009', customerId: 'customer-1' }),
      update: async ({ data }: { data: { status: string } }) => {
        calls.push(`quote:${data.status}`);
        return {
          id: 'quote-approve',
          quoteNo: 'TKL-2026-0009',
          status: data.status,
          serviceJob: null,
          items: [],
        };
      },
    },
    serviceJob: {
      findUnique: async () => null,
      findFirst: async () => ({ jobCode: 'ST-2026-0002' }),
      create: async ({ data }: { data: { jobCode: string; status: string; scheduledAt: Date | null; startedAt: Date | null } }) => {
        calls.push(`job:${data.jobCode}:${data.status}:${data.scheduledAt?.toISOString()}:${data.startedAt}`);
        return { id: 'job-created', ...data };
      },
    },
    serviceJobLog: {
      create: async ({ data }: { data: { note: string } }) => {
        calls.push(`log:${data.note}`);
        return { id: 'log-1', ...data };
      },
    },
  };

  (prisma as unknown as { $transaction: (fn: (client: unknown) => Promise<unknown>) => Promise<unknown> }).$transaction =
    async (fn) => fn(tx);

  try {
    const result = await quotesService.approve('quote-approve', 'user-1', {
      scheduledAt,
      initialJobNote: 'Kurulum planlandı.',
    }) as { quote: { status: string }; serviceJob: { id: string } };
    assert.equal(result.quote.status, 'APPROVED');
    assert.equal(result.serviceJob.id, 'job-created');
    assert(calls.includes('quote:APPROVED'));
    assert(calls.some((call) => call.includes('job:ST-2026-0003:PLANNED:2026-05-14T10:00:00.000Z:null')));
    assert(calls.includes('log:Kurulum planlandı.'));
  } finally {
    (prisma as unknown as { $transaction: typeof originalTransaction }).$transaction = originalTransaction;
  }
}

async function testServiceJobAddLog() {
  const originalFindUnique = prisma.serviceJob.findUnique;
  const originalCreate = prisma.serviceJobLog.create;

  (prisma.serviceJob as unknown as { findUnique: (args: unknown) => Promise<unknown> }).findUnique = async () => ({ id: 'job-1' });
  (prisma.serviceJobLog as unknown as { create: (args: { data: { serviceJobId: string; note: string; createdByUserId?: string } }) => Promise<unknown> }).create = async (args) => ({
    id: 'log-1',
    ...args.data,
  });

  try {
    const log = await serviceJobsService.addLog('job-1', 'Saha keşfi yapıldı', 'user-1') as { serviceJobId: string; note: string };
    assert.equal(log.serviceJobId, 'job-1');
    assert.equal(log.note, 'Saha keşfi yapıldı');
  } finally {
    (prisma.serviceJob as unknown as { findUnique: typeof originalFindUnique }).findUnique = originalFindUnique;
    (prisma.serviceJobLog as unknown as { create: typeof originalCreate }).create = originalCreate;
  }
}

async function testFindByJobCode() {
  const originalFindFirst = prisma.serviceJob.findFirst;
  (prisma.serviceJob as unknown as { findFirst: (args: unknown) => Promise<unknown> }).findFirst = async () => ({
    id: 'job-1',
    jobCode: 'ST-2026-0003',
  });

  try {
    const job = await serviceJobsService.findByCode('ST-2026-0003') as { jobCode: string };
    assert.equal(job.jobCode, 'ST-2026-0003');
  } finally {
    (prisma.serviceJob as unknown as { findFirst: typeof originalFindFirst }).findFirst = originalFindFirst;
  }
}

async function testManualQuoteItemRequiresSalePrice() {
  await assert.rejects(
    () => normalizeQuoteItems([{ itemName: 'Manual line', quantity: 1 }], { product: { findMany: async () => [] } } as never),
    /satış fiyatı/i,
  );
}

async function testPdfSourceDoesNotExposeInternalFields() {
  const pdfSource = fs.readFileSync(path.join(__dirname, '..', 'utils', 'pdf.ts'), 'utf8');
  const forbidden = [
    'purchasePrice',
    'costTotal',
    'profitTotal',
    'supplier',
    'productUrl',
    'internalNote',
    'unitCostPrice',
    'totalCostPrice',
  ];

  for (const term of forbidden) {
    assert.equal(pdfSource.includes(term), false, `PDF source must not reference ${term}`);
  }
}

async function testPdfLaborRenderedAsLineItem() {
  const pdfSource = fs.readFileSync(path.join(__dirname, '..', 'utils', 'pdf.ts'), 'utf8');
  assert(pdfSource.includes("itemName: 'Montaj ve İşçilik'"));
  assert(pdfSource.includes('displaySubtotal'));
  assert.equal(/totalRow\(['"]İşçilik['"]/.test(pdfSource), false);
}

async function testTurkishQuotePdfGeneration() {
  const outputDir = path.join(process.cwd(), 'uploads', 'test-pdfs');
  const fileName = await generateQuotePdf(
    {
      quoteNo: 'TKL-2026-TR',
      quoteDate: new Date('2026-05-11T00:00:00Z'),
      validUntil: new Date('2026-05-26T00:00:00Z'),
      customerNote: 'Ödeme koşulları iş bitiminde nakit/havale.',
      subtotal: new Prisma.Decimal(10000),
      discountAmount: new Prisma.Decimal(0),
      laborAmount: new Prisma.Decimal(1500),
      taxAmount: new Prisma.Decimal(0),
      grandTotal: new Prisma.Decimal(11500),
      customer: {
        name: 'Müşteri Şirketi',
        phone: '0532 000 00 00',
        address: 'Şile, İstanbul',
      },
      items: [
        {
          itemName: 'Güvenlik Kamerası',
          categoryName: 'Kamera',
          description: 'Kayıt cihazı bağlantısı ve işçilik dahil',
          quantity: new Prisma.Decimal(4),
          unit: 'Adet',
          unitSalePrice: new Prisma.Decimal(2500),
          totalSalePrice: new Prisma.Decimal(10000),
        },
      ],
    },
    {
      companyName: 'ST Güvenlik Sistemleri',
      companyPhone: '0532 111 22 33',
      companyAddress: 'Şile, İstanbul',
      companyEmail: 'info@stguvenlik.com',
      logoUrl: null,
      defaultWarrantyNote: 'Garanti süresi: 2 yıl.',
      defaultPaymentNote: 'Teklifimiz 15 gün süreyle geçerlidir.',
    },
    outputDir,
  );

  const filePath = path.join(outputDir, fileName);
  assert.equal(fs.existsSync(filePath), true);
  assert(fs.statSync(filePath).size > 1000);
  const pdfBytes = fs.readFileSync(filePath, 'utf8');
  for (const forbidden of ['purchasePrice', 'costTotal', 'profitTotal', 'productUrl', 'internalNote', 'supplier']) {
    assert.equal(pdfBytes.includes(forbidden), false, `Generated PDF must not include ${forbidden}`);
  }
  fs.unlinkSync(filePath);
}

async function testStockConsumptionDecrementsStock() {
  const originalFindUnique = prisma.serviceJob.findUnique;
  const originalTransaction = prisma.$transaction;
  const calls: { action: string; value?: number | string }[] = [];

  (prisma.serviceJob as unknown as { findUnique: (args: unknown) => Promise<unknown> }).findUnique = async () => ({
    id: 'job-1',
    jobCode: 'ST-2026-0001',
    materialsConsumedAt: null,
    quote: {
      items: [
        {
          id: 'item-1',
          quantity: new Prisma.Decimal(2),
          unitCostPrice: new Prisma.Decimal(100),
          product: { id: 'product-1', name: 'Camera', stockQuantity: new Prisma.Decimal(5) },
        },
      ],
    },
  });

  const mockTx = {
    product: {
      update: async ({ data }: { data: { stockQuantity?: { decrement: Prisma.Decimal } } }) => {
        if (data.stockQuantity?.decrement) {
          calls.push({ action: 'stock:decrement', value: Number(data.stockQuantity.decrement) });
        }
      },
    },
    stockMovement: {
      create: async ({ data }: { data: { type: string; quantity: Prisma.Decimal; referenceType: string } }) => {
        calls.push({ action: `movement:${data.type}:${data.referenceType}` });
      },
    },
    serviceJobLog: {
      create: async ({ data }: { data: { note: string } }) => {
        calls.push({ action: 'log', value: data.note });
      },
    },
    serviceJob: {
      update: async () => ({
        id: 'job-1',
        materialsConsumedAt: new Date(),
      }),
    },
  };

  (prisma as unknown as { $transaction: typeof originalTransaction }).$transaction = async (fn: any) => {
    return fn(mockTx as never);
  };

  try {
    const result = await serviceJobsService.consumeMaterials('job-1', 'user-1') as { materialsConsumedAt: Date };
    assert(result.materialsConsumedAt !== null);
    assert(calls.some((c) => c.action === 'stock:decrement' && c.value === 2));
    assert(calls.some((c) => c.action === 'movement:OUT:SERVICE_JOB'));
    assert(calls.some((c) => c.action === 'log'));
  } finally {
    (prisma.serviceJob as unknown as { findUnique: typeof originalFindUnique }).findUnique = originalFindUnique;
    (prisma as unknown as { $transaction: typeof originalTransaction }).$transaction = originalTransaction;
  }
}

async function testStockConsumptionPreventsInsufficientStock() {
  const originalFindUnique = prisma.serviceJob.findUnique;

  (prisma.serviceJob as unknown as { findUnique: (args: unknown) => Promise<unknown> }).findUnique = async () => ({
    id: 'job-1',
    jobCode: 'ST-2026-0002',
    materialsConsumedAt: null,
    quote: {
      items: [
        {
          id: 'item-1',
          quantity: new Prisma.Decimal(10),
          unitCostPrice: new Prisma.Decimal(100),
          product: { id: 'product-1', name: 'Hikvision Kamera', stockQuantity: new Prisma.Decimal(2) },
        },
      ],
    },
  });

  try {
    await assert.rejects(
      () => serviceJobsService.consumeMaterials('job-1', 'user-1'),
      /Yetersiz stok|Hikvision Kamera|gerekli 10/i,
    );
  } finally {
    (prisma.serviceJob as unknown as { findUnique: typeof originalFindUnique }).findUnique = originalFindUnique;
  }
}

async function testStockConsumptionPreventsAlreadyConsumed() {
  const originalFindUnique = prisma.serviceJob.findUnique;

  (prisma.serviceJob as unknown as { findUnique: (args: unknown) => Promise<unknown> }).findUnique = async () => ({
    id: 'job-1',
    materialsConsumedAt: new Date(),
    quote: { items: [] },
  });

  try {
    await assert.rejects(
      () => serviceJobsService.consumeMaterials('job-1', 'user-1'),
      /zaten stoktan düşülmüştür/i,
    );
  } finally {
    (prisma.serviceJob as unknown as { findUnique: typeof originalFindUnique }).findUnique = originalFindUnique;
  }
}

async function testManualServiceJobCreation() {
  const originalCreate = prisma.serviceJob.create;
  const originalLog = prisma.serviceJobLog.create;
  const originalFindUnique = prisma.customer.findUnique;
  const calls: string[] = [];

  (prisma.customer as unknown as { findUnique: (args: unknown) => Promise<unknown> }).findUnique = async () => ({
    id: 'customer-1',
    name: 'Yeni Müşteri',
  });
  (prisma.serviceJob as unknown as { create: (args: any) => Promise<unknown> }).create = async (args) => {
    calls.push(`job:${args.data.jobCode}:${args.data.customerId}:${args.data.description || 'no-desc'}`);
    return {
      id: 'job-1',
      ...args.data,
    };
  };
  (prisma.serviceJobLog as unknown as { create: (args: any) => Promise<unknown> }).create = async (args) => {
    calls.push(`log:${args.data.note}`);
    return { id: 'log-1', ...args.data };
  };

  try {
    const result = await serviceJobsService.create('customer-1', 'user-1', {
      description: 'Müşteri bakım işi',
      initialLogNote: 'Servis çağrısı alındı',
    }) as any;
    assert(result.id === 'job-1');
    assert(calls.some((c) => c.includes('job:ST-')));
    assert(calls.some((c) => c.includes('Servis çağrısı alındı')));
  } finally {
    (prisma.customer as unknown as { findUnique: typeof originalFindUnique }).findUnique = originalFindUnique;
    (prisma.serviceJob as unknown as { create: typeof originalCreate }).create = originalCreate;
    (prisma.serviceJobLog as unknown as { create: typeof originalLog }).create = originalLog;
  }
}

async function testServiceJobUpdate() {
  const originalFindUnique = prisma.serviceJob.findUnique;
  const originalUpdate = prisma.serviceJob.update;
  const originalLog = prisma.serviceJobLog.create;

  (prisma.serviceJob as unknown as { findUnique: (args: unknown) => Promise<unknown> }).findUnique = async () => ({
    id: 'job-1',
    status: 'PLANNED',
    startedAt: null,
    completedAt: null,
    customerId: 'customer-1',
    quoteId: null,
  });
  (prisma.serviceJob as unknown as { update: (args: any) => Promise<unknown> }).update = async (args) => ({
    id: 'job-1',
    ...args.data,
  });
  (prisma.serviceJobLog as unknown as { create: (args: any) => Promise<unknown> }).create = async (args) => ({
    id: 'log-1',
    note: args.data.note,
  });

  try {
    const result = await serviceJobsService.update('job-1', 'user-1', {
      description: 'Güncellenmiş açıklama',
      status: 'IN_PROGRESS',
    }) as any;
    assert(result.description === 'Güncellenmiş açıklama');
    assert(result.status === 'IN_PROGRESS');
  } finally {
    (prisma.serviceJob as unknown as { findUnique: typeof originalFindUnique }).findUnique = originalFindUnique;
    (prisma.serviceJob as unknown as { update: typeof originalUpdate }).update = originalUpdate;
    (prisma.serviceJobLog as unknown as { create: typeof originalLog }).create = originalLog;
  }
}

async function testServiceJobCancel() {
  const originalFindUnique = prisma.serviceJob.findUnique;
  const originalUpdate = prisma.serviceJob.update;
  const originalLog = prisma.serviceJobLog.create;

  (prisma.serviceJob as unknown as { findUnique: (args: unknown) => Promise<unknown> }).findUnique = async () => ({
    id: 'job-1',
    status: 'PLANNED',
  });
  (prisma.serviceJob as unknown as { update: (args: any) => Promise<unknown> }).update = async () => ({
    id: 'job-1',
    status: 'CANCELLED',
  });
  (prisma.serviceJobLog as unknown as { create: (args: any) => Promise<unknown> }).create = async (args) => ({
    id: 'log-1',
    note: args.data.note,
  });

  try {
    const result = await serviceJobsService.cancel('job-1', 'user-1') as any;
    assert(result.status === 'CANCELLED');
  } finally {
    (prisma.serviceJob as unknown as { findUnique: typeof originalFindUnique }).findUnique = originalFindUnique;
    (prisma.serviceJob as unknown as { update: typeof originalUpdate }).update = originalUpdate;
    (prisma.serviceJobLog as unknown as { create: typeof originalLog }).create = originalLog;
  }
}

async function run() {
  await testQuoteProductDefaultsAndOverrides();
  await testQuoteCalculations();
  await testProductListingAndCreate();
  await testExpenseMaterialPurchaseTransaction();
  await testExpenseCategoryDetailEndpointShape();
  await testParentCategoryIncludesChildren();
  await testManualQuoteItemRequiresSalePrice();
  await testJobCodeGenerationUniqueness();
  await testQuoteToJobConversionCreatesRecord();
  await testQuoteToJobDuplicatePrevention();
  await testApproveQuoteCreatesScheduledJob();
  await testServiceJobAddLog();
  await testFindByJobCode();
  await testStockConsumptionDecrementsStock();
  await testStockConsumptionPreventsInsufficientStock();
  await testStockConsumptionPreventsAlreadyConsumed();
  await testManualServiceJobCreation();
  await testServiceJobUpdate();
  await testServiceJobCancel();
  await testPdfSourceDoesNotExposeInternalFields();
  await testPdfLaborRenderedAsLineItem();
  await testTurkishQuotePdfGeneration();
  await prisma.$disconnect();
  console.log('MVP flow tests passed');
}

run().catch(async (error) => {
  await prisma.$disconnect();
  console.error(error);
  process.exit(1);
});
