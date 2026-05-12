import { Prisma } from '@prisma/client';
import { activityLogsService } from '../activity-logs/activity-logs.service';

type PrismaTransaction = Omit<
  Prisma.TransactionClient,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
>;

const explicitExpenseNames: Record<string, string> = {
  kamera: 'Alınan Kameralar',
  kablo: 'Alınan Kablolar',
  'adaptör': 'Alınan Adaptörler',
  adaptor: 'Alınan Adaptörler',
  'hard disk': 'Alınan Hard Diskler',
  'kayıt cihazı': 'Alınan Kayıt Cihazları',
  'kayit cihazi': 'Alınan Kayıt Cihazları',
  'poe switch': 'Alınan PoE Switchler',
  switch: 'Alınan Switchler',
  'diğer': 'Diğer Alınanlar',
  diger: 'Diğer Alınanlar',
};

function normalizeName(name: string) {
  return name.trim().toLocaleLowerCase('tr-TR');
}

export function expenseCategoryNameForProductCategory(name: string) {
  const normalized = normalizeName(name);
  return explicitExpenseNames[normalized] ?? `Alınan ${name.trim()}`;
}

export async function ensureMaterialExpenseCategoryForProductCategory(
  productCategoryName: string,
  client: PrismaTransaction,
  actorUserId?: string,
) {
  const materialParent = await client.expenseCategory.findFirst({
    where: { parentId: null, name: 'Malzeme Alımı' },
  });
  if (!materialParent) return null;

  const childName = expenseCategoryNameForProductCategory(productCategoryName);
  const siblings = await client.expenseCategory.findMany({
    where: { parentId: materialParent.id },
  });
  const existing = siblings.find((cat) => normalizeName(cat.name) === normalizeName(childName));

  const expenseCategory = existing ?? await client.expenseCategory.create({
    data: {
      name: childName,
      parentId: materialParent.id,
    },
  });

  await activityLogsService.log({
    actorUserId,
    action: existing ? 'MAP_EXPENSE_CATEGORY' : 'CREATE_EXPENSE_CATEGORY_MAPPING',
    module: 'product-categories',
    entityType: 'ExpenseCategory',
    entityId: expenseCategory.id,
    message: `Gider alt kategorisi eşleştirildi: ${materialParent.name} > ${expenseCategory.name}`,
    metadataJson: { productCategoryName },
  }, client);

  return expenseCategory;
}
