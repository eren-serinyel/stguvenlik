import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { expenseCategoryNameForProductCategory } from '../src/modules/product-categories/category-expense-mapping';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // ── Users ────────────────────────────────────────────────────────────────
  const hash = await bcrypt.hash('MeMo3090*', 12);

  await prisma.user.upsert({
    where: { email: 'admin@stguvenlik.com' },
    update: { passwordHash: hash },
    create: { name: 'Admin Kullanıcı', email: 'admin@stguvenlik.com', passwordHash: hash },
  });

  await prisma.user.upsert({
    where: { email: 'eren@stguvenlik.com' },
    update: { passwordHash: hash },
    create: { name: 'Eren Serinyel', email: 'eren@stguvenlik.com', passwordHash: hash },
  });

  console.log('✅ Users created');

  // ── Product Categories ───────────────────────────────────────────────────
  const productCategories = [
    { name: 'Kamera', description: 'Dome, bullet, IP, analog kameralar' },
    { name: 'Kayıt Cihazı', description: 'NVR, DVR sistemleri' },
    { name: 'Hard Disk', description: 'Güvenlik sistemi hard diskleri' },
    { name: 'Kablo', description: 'CAT6, fiber, koaksiyel kablolar' },
    { name: 'Switch', description: 'Network switchleri' },
    { name: 'PoE Switch', description: 'Power over Ethernet switchleri' },
    { name: 'Adaptör', description: 'Güç adaptörleri' },
    { name: 'Konnektör', description: 'BNC, RJ45 konnektörler' },
    { name: 'Monitör', description: 'Güvenlik monitörleri' },
    { name: 'Montaj Malzemesi', description: 'Bağlantı elemanları, braketler' },
    { name: 'İşçilik', description: 'Montaj ve kurulum işçiliği' },
    { name: 'Servis', description: 'Servis ve bakım hizmetleri' },
    { name: 'Diğer', description: 'Diğer ürün ve malzemeler' },
  ];

  for (const cat of productCategories) {
    await prisma.productCategory.upsert({
      where: { name: cat.name },
      update: {},
      create: cat,
    });
  }

  console.log('✅ Product categories created');

  // ── Expense Categories ───────────────────────────────────────────────────
  const malzemeAlimi = await prisma.expenseCategory.upsert({
    where: { id: 'ec-malzeme-alimi' },
    update: { name: 'Malzeme Alımı' },
    create: { id: 'ec-malzeme-alimi', name: 'Malzeme Alımı' },
  });

  const expenseSubCats = [
    'Alınan Kameralar', 'Alınan Kayıt Cihazları', 'Alınan Hard Diskler',
    'Alınan Kablolar', 'Alınan Switchler', 'Alınan PoE Switchler',
    'Alınan Adaptörler', 'Alınan Konnektörler', 'Diğer Alınanlar',
  ];

  for (const name of expenseSubCats) {
    const id = `ec-${name.toLowerCase().replace(/\s+/g, '-').replace(/[ğ]/g, 'g').replace(/[ı]/g, 'i').replace(/[ö]/g, 'o').replace(/[ü]/g, 'u').replace(/[ş]/g, 's').replace(/[ç]/g, 'c').replace(/[â]/g, 'a')}`;
    await prisma.expenseCategory.upsert({
      where: { id },
      update: { name, parentId: malzemeAlimi.id },
      create: { id, name, parentId: malzemeAlimi.id },
    });
  }

  const topLevelExpenseCats = [
    'Yakıt', 'Yemek', 'Personel', 'Araç', 'Kargo',
    'Reklam', 'Kira', 'Telefon / İnternet', 'Vergi / Harç', 'Diğer',
  ];

  for (const name of topLevelExpenseCats) {
    const id = `ec-${name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')}`;
    await prisma.expenseCategory.upsert({
      where: { id },
      update: { name },
      create: { id, name },
    });
  }

  console.log('✅ Expense categories created');

  const allProductCategories = await prisma.productCategory.findMany();
  for (const productCategory of allProductCategories) {
    const expenseName = expenseCategoryNameForProductCategory(productCategory.name);
    const expenseCategory = await prisma.expenseCategory.findFirst({
      where: { parentId: malzemeAlimi.id, name: expenseName },
    }) ?? await prisma.expenseCategory.create({
      data: { name: expenseName, parentId: malzemeAlimi.id },
    });
    await prisma.productCategory.update({
      where: { id: productCategory.id },
      data: { expenseCategoryId: expenseCategory.id },
    });
  }

  console.log('✅ Product/expense category mappings created');

  // ── Settings ─────────────────────────────────────────────────────────────
  const existingSettings = await prisma.setting.findFirst();
  if (!existingSettings) {
    await prisma.setting.create({
      data: {
        companyName: 'ST Güvenlik Sistemleri',
        companyPhone: '0532 000 00 00',
        companyAddress: 'İstanbul, Türkiye',
        companyEmail: 'info@stguvenlik.com',
        defaultQuoteValidityDays: 7,
        defaultTaxRate: 0,
        defaultWarrantyNote: 'Ürünler 2 yıl garanti kapsamındadır. Kurulum sonrası sistem çalışır halde teslim edilir.',
        defaultPaymentNote: 'Teklif geçerlilik süresi 7 gündür. Ödeme nakit veya banka havalesi ile yapılabilir.',
      },
    });
  }

  console.log('✅ Settings created');
  console.log('');
  console.log('🎉 Seed tamamlandı!');
  console.log('');
  console.log('📧 Login bilgileri:');
  console.log('   admin@stguvenlik.com / MeMo3090*');
  console.log('   eren@stguvenlik.com  / MeMo3090*');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
