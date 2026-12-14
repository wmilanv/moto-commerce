import {
  PrismaClient,
  ProductType,
  ProductCondition,
  MotorcycleCategory,
  PartOrigin,
  Role,
} from '@prisma/client';
import * as crypto from 'crypto';

const prisma = new PrismaClient();

function hashPasswordDemo(plain: string): string {
  const salt = process.env.SEED_PASSWORD_SALT || 'motocommerce-seed-salt-2026';
  return crypto.scryptSync(plain, salt, 64).toString('hex');
}

async function main() {
  console.log('Iniciando seed de base de datos MotoCommerce...');

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@motocommerce.local' },
    update: {},
    create: {
      email: 'admin@motocommerce.local',
      passwordHash: hashPasswordDemo('AdminMoto2026!'),
      fullName: 'Administrador General',
      phone: '+573001112233',
      documentType: 'CC',
      documentNum: '1010202030',
      role: Role.ADMIN,
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { email: 'vendedor@motocommerce.local' },
    update: {},
    create: {
      email: 'vendedor@motocommerce.local',
      passwordHash: hashPasswordDemo('SellerMoto2026!'),
      fullName: 'Asesor Comercial Mostrador',
      phone: '+573004445566',
      documentType: 'CC',
      documentNum: '1020304050',
      role: Role.SELLER,
      isActive: true,
    },
  });

  const customerUser = await prisma.user.upsert({
    where: { email: 'rider@motocommerce.local' },
    update: {},
    create: {
      email: 'rider@motocommerce.local',
      passwordHash: hashPasswordDemo('RiderMoto2026!'),
      fullName: 'Carlos Restrepo',
      phone: '+573107778899',
      documentType: 'CC',
      documentNum: '1030405060',
      role: Role.CUSTOMER,
      isActive: true,
    },
  });

  const brandsData = [
    { name: 'Yamaha', slug: 'yamaha', isMoto: true, isPart: true },
    { name: 'Bajaj', slug: 'bajaj', isMoto: true, isPart: true },
    { name: 'AKT', slug: 'akt', isMoto: true, isPart: true },
    { name: 'Honda', slug: 'honda', isMoto: true, isPart: true },
    { name: 'Suzuki', slug: 'suzuki', isMoto: true, isPart: true },
    { name: 'KTM', slug: 'ktm', isMoto: true, isPart: false },
    { name: 'NGK', slug: 'ngk', isMoto: false, isPart: true },
    { name: 'Motul', slug: 'motul', isMoto: false, isPart: true },
  ];

  const brandMap = new Map<string, string>();
  for (const b of brandsData) {
    const brand = await prisma.brand.upsert({
      where: { slug: b.slug },
      update: { name: b.name, isMoto: b.isMoto, isPart: b.isPart, isActive: true },
      create: b,
    });
    brandMap.set(b.slug, brand.id);
  }

  const categoriesData = [
    { name: 'Motos Nuevas', slug: 'motos-nuevas', sortOrder: 1 },
    { name: 'Motos Usadas', slug: 'motos-usadas', sortOrder: 2 },
    { name: 'Kit de Arrastre', slug: 'kit-de-arrastre', sortOrder: 3 },
    { name: 'Frenos', slug: 'frenos', sortOrder: 4 },
    { name: 'Encendido y Bujías', slug: 'encendido-y-bujias', sortOrder: 5 },
    { name: 'Aceites y Lubricantes', slug: 'aceites-y-lubricantes', sortOrder: 6 },
    { name: 'Accesorios y Protección', slug: 'accesorios-y-proteccion', sortOrder: 7 },
  ];

  const categoryMap = new Map<string, string>();
  for (const c of categoriesData) {
    const cat = await prisma.category.upsert({
      where: { slug: c.slug },
      update: { name: c.name, sortOrder: c.sortOrder, isActive: true },
      create: c,
    });
    categoryMap.set(c.slug, cat.id);
  }

  const modelsData = [
    {
      brandSlug: 'yamaha',
      name: 'FZ 2.0',
      slug: 'yamaha-fz-2-0',
      yearFrom: 2015,
      yearTo: 2025,
      displacement: 149,
      category: MotorcycleCategory.NAKED,
    },
    {
      brandSlug: 'yamaha',
      name: 'NMAX 155',
      slug: 'yamaha-nmax-155',
      yearFrom: 2017,
      yearTo: null,
      displacement: 155,
      category: MotorcycleCategory.SCOOTER,
    },
    {
      brandSlug: 'bajaj',
      name: 'Pulsar NS 200',
      slug: 'bajaj-pulsar-ns-200',
      yearFrom: 2014,
      yearTo: null,
      displacement: 199,
      category: MotorcycleCategory.NAKED,
    },
    {
      brandSlug: 'akt',
      name: 'NKD 125',
      slug: 'akt-nkd-125',
      yearFrom: 2016,
      yearTo: null,
      displacement: 124,
      category: MotorcycleCategory.NAKED,
    },
    {
      brandSlug: 'honda',
      name: 'CB190R',
      slug: 'honda-cb190r',
      yearFrom: 2016,
      yearTo: null,
      displacement: 184,
      category: MotorcycleCategory.SPORT,
    },
    {
      brandSlug: 'suzuki',
      name: 'Gixxer 150',
      slug: 'suzuki-gixxer-150',
      yearFrom: 2015,
      yearTo: null,
      displacement: 155,
      category: MotorcycleCategory.NAKED,
    },
  ];

  const modelMap = new Map<string, string>();
  for (const m of modelsData) {
    const brandId = brandMap.get(m.brandSlug)!;
    const model = await prisma.motorcycleModel.upsert({
      where: { slug: m.slug },
      update: {
        name: m.name,
        yearFrom: m.yearFrom,
        yearTo: m.yearTo,
        displacement: m.displacement,
        category: m.category,
        isActive: true,
      },
      create: {
        brandId,
        name: m.name,
        slug: m.slug,
        yearFrom: m.yearFrom,
        yearTo: m.yearTo,
        displacement: m.displacement,
        category: m.category,
      },
    });
    modelMap.set(m.slug, model.id);
  }

  const kitArrastreFz = await prisma.product.upsert({
    where: { sku: 'REP-KDA-FZ20-428' },
    update: {},
    create: {
      sku: 'REP-KDA-FZ20-428',
      oemCode: '3C1-F5437-00',
      barcode: '7701234000101',
      name: 'Kit de Arrastre Reforzado Yamaha FZ 2.0 (Cadena 428H)',
      slug: 'kit-de-arrastre-reforzado-yamaha-fz-2-0-428h',
      description: 'Incluye pinon delantero, corona trasera y cadena reforzada de alta duracion.',
      type: ProductType.SPARE_PART,
      condition: ProductCondition.NEW,
      brandId: brandMap.get('yamaha')!,
      categoryId: categoryMap.get('kit-de-arrastre')!,
      price: '175000.00',
      compareAtPrice: '195000.00',
      costPrice: '115000.00',
      stock: 18,
      warehouseZone: 'Pasillo A - Estante 2',
      weightGrams: 2450,
      partOrigin: PartOrigin.OEM,
      isFeatured: true,
    },
  });

  const pastillasFrenoNs200 = await prisma.product.upsert({
    where: { sku: 'REP-FRN-NS200-DEL' },
    update: {},
    create: {
      sku: 'REP-FRN-NS200-DEL',
      oemCode: 'JG131812',
      barcode: '7701234000102',
      name: 'Pastillas de Freno Delanteras Pulsar NS 200',
      slug: 'pastillas-de-freno-delanteras-pulsar-ns-200',
      description: 'Compuesto de friccion estable para frenadas exigentes en ciudad y carretera.',
      type: ProductType.SPARE_PART,
      condition: ProductCondition.NEW,
      brandId: brandMap.get('bajaj')!,
      categoryId: categoryMap.get('frenos')!,
      price: '64000.00',
      costPrice: '38000.00',
      stock: 35,
      warehouseZone: 'Pasillo B - Estante 1',
      weightGrams: 280,
      partOrigin: PartOrigin.OEM,
      isFeatured: true,
    },
  });

  const bujiaIridium = await prisma.product.upsert({
    where: { sku: 'REP-NGK-CR9EIX' },
    update: {},
    create: {
      sku: 'REP-NGK-CR9EIX',
      oemCode: 'CR9EIX',
      barcode: '087295135213',
      name: 'Bujia NGK Iridium IX CR9EIX',
      slug: 'bujia-ngk-iridium-ix-cr9eix',
      description: 'Electrodo central de iridio para encendido mas estable y mejor respuesta del motor.',
      type: ProductType.SPARE_PART,
      condition: ProductCondition.NEW,
      brandId: brandMap.get('ngk')!,
      categoryId: categoryMap.get('encendido-y-bujias')!,
      price: '78000.00',
      costPrice: '49000.00',
      stock: 50,
      warehouseZone: 'Vitrina 1 - Encendido',
      weightGrams: 95,
      partOrigin: PartOrigin.PERFORMANCE,
      isFeatured: true,
    },
  });

  const aceiteMotul = await prisma.product.upsert({
    where: { sku: 'LUB-MOTUL-5100-10W40-1L' },
    update: {},
    create: {
      sku: 'LUB-MOTUL-5100-10W40-1L',
      oemCode: '104073',
      barcode: '3374650248292',
      name: 'Aceite Motul 5100 4T 10W-40 Semisintetico 1L',
      slug: 'aceite-motul-5100-4t-10w-40-semisintetico-1l',
      description: 'Lubricante semisintetico con tecnologia Ester para motores 4 tiempos y embrague humedo.',
      type: ProductType.SPARE_PART,
      condition: ProductCondition.NEW,
      brandId: brandMap.get('motul')!,
      categoryId: categoryMap.get('aceites-y-lubricantes')!,
      price: '56000.00',
      costPrice: '37500.00',
      stock: 60,
      warehouseZone: 'Pasillo C - Lubricantes',
      weightGrams: 960,
      partOrigin: PartOrigin.AFTERMARKET,
      isFeatured: false,
    },
  });

  const motoNuevaFz = await prisma.product.upsert({
    where: { sku: 'MOT-YM-FZ20-2026-01' },
    update: {},
    create: {
      sku: 'MOT-YM-FZ20-2026-01',
      name: 'Yamaha FZ 2.0 ABS Modelo 2026',
      slug: 'yamaha-fz-2-0-abs-modelo-2026',
      description: 'Motocicleta urbana agil y economica con inyeccion electronica y freno ABS delantero.',
      type: ProductType.MOTORCYCLE,
      condition: ProductCondition.NEW,
      brandId: brandMap.get('yamaha')!,
      categoryId: categoryMap.get('motos-nuevas')!,
      price: '11200000.00',
      costPrice: '10100000.00',
      stock: 4,
      warehouseZone: 'Sala Principal - Exhibicion',
      baseModelId: modelMap.get('yamaha-fz-2-0')!,
      motoYear: 2026,
      mileage: 0,
      color: 'Azul Racing',
      cityLocation: 'Bogota',
      minBookingAmount: '500000.00',
      technicalSpecs: {
        engine: '4 tiempos, SOHC, refrigerado por aire',
        displacement: '149 cc',
        fuelSystem: 'Inyeccion electronica (FI)',
        brakes: 'Disco delantero con ABS / Tambor trasero',
        tankCapacity: '12 L',
      },
      isFeatured: true,
    },
  });

  const motoPulsarNs200 = await prisma.product.upsert({
    where: { sku: 'MOT-BJ-NS200-2026-01' },
    update: {},
    create: {
      sku: 'MOT-BJ-NS200-2026-01',
      name: 'Bajaj Pulsar NS 200 FI ABS 2026',
      slug: 'bajaj-pulsar-ns-200-fi-abs-2026',
      description: 'Naked deportiva de alto torque con refrigeracion liquida, inyeccion electronica y ABS doble canal.',
      type: ProductType.MOTORCYCLE,
      condition: ProductCondition.NEW,
      brandId: brandMap.get('bajaj')!,
      categoryId: categoryMap.get('motos-nuevas')!,
      price: '13490000.00',
      costPrice: '12150000.00',
      stock: 3,
      warehouseZone: 'Sala Principal - Exhibicion',
      baseModelId: modelMap.get('bajaj-pulsar-ns-200')!,
      motoYear: 2026,
      mileage: 0,
      color: 'Grafito Volt',
      cityLocation: 'Medellin',
      minBookingAmount: '600000.00',
      technicalSpecs: {
        engine: '4 tiempos, monocilindrico DTS-i, refrigerado por liquido',
        displacement: '199 cc',
        fuelSystem: 'Inyeccion electronica (FI)',
        brakes: 'ABS doble canal',
        tankCapacity: '12 L',
      },
      isFeatured: true,
    },
  });

  const motoNmax155 = await prisma.product.upsert({
    where: { sku: 'MOT-YM-NMAX-2026-01' },
    update: {},
    create: {
      sku: 'MOT-YM-NMAX-2026-01',
      name: 'Yamaha NMAX 155 Connected 2026',
      slug: 'yamaha-nmax-155-connected-2026',
      description: 'Maxi-scooter premium con control de traccion TCS, frenos ABS doble canal y tablero conectado.',
      type: ProductType.MOTORCYCLE,
      condition: ProductCondition.NEW,
      brandId: brandMap.get('yamaha')!,
      categoryId: categoryMap.get('motos-nuevas')!,
      price: '16100000.00',
      costPrice: '14600000.00',
      stock: 2,
      warehouseZone: 'Sala Principal - Exhibicion',
      baseModelId: modelMap.get('yamaha-nmax-155')!,
      motoYear: 2026,
      mileage: 0,
      color: 'Titanio Mate',
      cityLocation: 'Bogota',
      minBookingAmount: '750000.00',
      technicalSpecs: {
        engine: '4 tiempos, SOHC VVA, refrigerado por liquido',
        displacement: '155 cc',
        fuelSystem: 'Inyeccion electronica (FI)',
        brakes: 'ABS doble canal + Control de Traccion',
        tankCapacity: '7.1 L',
      },
      isFeatured: true,
    },
  });

  const productImagesData = [
    {
      productId: motoNuevaFz.id,
      url: '/images/catalog/moto-yamaha-fz20.jpg',
      altText: 'Motocicleta Yamaha FZ 2.0 ABS Modelo 2026 en estudio oscuro',
    },
    {
      productId: motoPulsarNs200.id,
      url: '/images/catalog/moto-pulsar-ns200.jpg',
      altText: 'Motocicleta Bajaj Pulsar NS 200 FI ABS 2026 en estudio motorsport',
    },
    {
      productId: motoNmax155.id,
      url: '/images/catalog/moto-nmax-155.jpg',
      altText: 'Scooter Yamaha NMAX 155 Connected 2026 en vitrina oscura',
    },
    {
      productId: kitArrastreFz.id,
      url: '/images/catalog/part-kit-arrastre.jpg',
      altText: 'Kit de arrastre reforzado cadena 428H, pinon y corona de acero',
    },
    {
      productId: pastillasFrenoNs200.id,
      url: '/images/catalog/part-pastillas-freno.jpg',
      altText: 'Pastillas de freno ceramicas junto a disco perforado',
    },
    {
      productId: bujiaIridium.id,
      url: '/images/catalog/part-bujia-iridium.jpg',
      altText: 'Bujia NGK Iridium IX de encendido de alto rendimiento',
    },
    {
      productId: aceiteMotul.id,
      url: '/images/catalog/part-aceite-motul.jpg',
      altText: 'Lubricante semisintetico 4T 10W-40 1L para motocicleta',
    },
  ];

  for (const img of productImagesData) {
    const existingImg = await prisma.productImage.findFirst({
      where: { productId: img.productId, sortOrder: 0 },
      select: { id: true },
    });

    if (existingImg) {
      await prisma.productImage.update({
        where: { id: existingImg.id },
        data: { url: img.url, altText: img.altText, isPrimary: true },
      });
    } else {
      await prisma.productImage.create({
        data: {
          productId: img.productId,
          url: img.url,
          altText: img.altText,
          sortOrder: 0,
          isPrimary: true,
        },
      });
    }
  }

  const compatibilitiesData = [
    {
      productId: kitArrastreFz.id,
      motorcycleModelId: modelMap.get('yamaha-fz-2-0')!,
      yearFrom: 2015,
      yearTo: 2025,
      technicalNote: 'Relacion estandar para uso urbano y carretera.',
    },
    {
      productId: pastillasFrenoNs200.id,
      motorcycleModelId: modelMap.get('bajaj-pulsar-ns-200')!,
      yearFrom: 2014,
      yearTo: null,
      technicalNote: 'Aplica caliper delantero original.',
    },
    {
      productId: bujiaIridium.id,
      motorcycleModelId: modelMap.get('bajaj-pulsar-ns-200')!,
      yearFrom: 2014,
      yearTo: null,
      technicalNote: 'Recomendada para alta exigencia termica.',
    },
    {
      productId: bujiaIridium.id,
      motorcycleModelId: modelMap.get('yamaha-fz-2-0')!,
      yearFrom: 2015,
      yearTo: 2025,
      technicalNote: 'Verificar calibracion antes de instalar.',
    },
    {
      productId: aceiteMotul.id,
      motorcycleModelId: modelMap.get('yamaha-fz-2-0')!,
      yearFrom: 2015,
      yearTo: 2025,
      technicalNote: 'Capacidad aproximada de cambio: 1.0 L a 1.1 L.',
    },
    {
      productId: aceiteMotul.id,
      motorcycleModelId: modelMap.get('akt-nkd-125')!,
      yearFrom: 2016,
      yearTo: null,
      technicalNote: 'Revisar nivel con varilla sin enroscar.',
    },
  ];

  for (const comp of compatibilitiesData) {
    const existing = await prisma.partCompatibility.findFirst({
      where: {
        productId: comp.productId,
        motorcycleModelId: comp.motorcycleModelId,
        yearFrom: comp.yearFrom,
        yearTo: comp.yearTo ?? null,
      },
      select: { id: true },
    });

    if (existing) {
      await prisma.partCompatibility.update({
        where: { id: existing.id },
        data: { technicalNote: comp.technicalNote, isVerified: true },
      });
    } else {
      await prisma.partCompatibility.create({
        data: {
          ...comp,
          yearTo: comp.yearTo ?? null,
          isVerified: true,
        },
      });
    }
  }

  await prisma.userGarage.upsert({
    where: {
      userId_motorcycleModelId_year_nickname: {
        userId: customerUser.id,
        motorcycleModelId: modelMap.get('yamaha-fz-2-0')!,
        year: 2021,
        nickname: 'Mi FZ diaria',
      },
    },
    update: { isPrimary: true },
    create: {
      userId: customerUser.id,
      motorcycleModelId: modelMap.get('yamaha-fz-2-0')!,
      year: 2021,
      nickname: 'Mi FZ diaria',
      currentMileage: 28500,
      isPrimary: true,
    },
  });

  console.log('Seed completado con exito.', {
    admin: adminUser.email,
    customer: customerUser.email,
    featuredBike: motoNuevaFz.sku,
  });
}

main()
  .catch((e) => {
    console.error('Error durante el seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
