import prisma from '../config/prisma';
import { ensureMaterialExpenseCategoryForProductCategory } from '../modules/product-categories/category-expense-mapping';

async function main() {
  const categories = await prisma.productCategory.findMany();

  for (const category of categories) {
    if (category.expenseCategoryId) continue;
    await prisma.$transaction(async (tx) => {
      const expenseCategory = await ensureMaterialExpenseCategoryForProductCategory(category.name, tx);
      if (!expenseCategory) return;
      await tx.productCategory.update({
        where: { id: category.id },
        data: { expenseCategoryId: expenseCategory.id },
      });
    });
  }

  console.log(`Backfilled ${categories.length} product category mappings.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
