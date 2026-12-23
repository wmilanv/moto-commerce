import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  BarcodeParamSchema,
  CompatibilityFilterSchema,
} from '@moto-commerce/shared';
import { PrismaService } from './common/prisma.service';
import { CompatibilityService } from './modules/compatibility/compatibility.service';

@Controller()
export class AppController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly compatibilityService: CompatibilityService,
  ) {}

  @Get('health')
  healthCheck() {
    return {
      status: 'ok',
      service: 'moto-commerce-api',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('health/ready')
  async readinessCheck() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return {
        status: 'ready',
        database: 'up',
        timestamp: new Date().toISOString(),
      };
    } catch {
      throw new ServiceUnavailableException({
        status: 'degraded',
        database: 'down',
        timestamp: new Date().toISOString(),
      });
    }
  }

  @Get('catalog/compatible-parts')
  async getCompatibleParts(@Query() rawQuery: Record<string, unknown>) {
    const parsed = CompatibilityFilterSchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Parametros de filtro invalidos.',
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }
    return this.compatibilityService.searchCompatibleParts(parsed.data);
  }

  @Get('catalog/featured')
  async getFeaturedCatalog() {
    return this.prisma.product.findMany({
      where: { isActive: true },
      take: 12,
      select: {
        id: true,
        sku: true,
        oemCode: true,
        barcode: true,
        name: true,
        slug: true,
        description: true,
        type: true,
        condition: true,
        price: true,
        compareAtPrice: true,
        taxRate: true,
        stock: true,
        partOrigin: true,
        motoYear: true,
        mileage: true,
        color: true,
        cityLocation: true,
        technicalSpecs: true,
        minBookingAmount: true,
        isFeatured: true,
        brand: { select: { name: true, slug: true } },
        category: { select: { name: true, slug: true } },
        images: {
          orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
          take: 3,
          select: { id: true, url: true, altText: true, isPrimary: true },
        },
        compatibilities: {
          select: {
            yearFrom: true,
            yearTo: true,
            technicalNote: true,
            motorcycleModel: { select: { id: true, name: true, displacement: true } },
          },
        },
      },
      orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
    });
  }

  @Get('catalog/models')
  async getMotorcycleModels() {
    return this.prisma.motorcycleModel.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        slug: true,
        yearFrom: true,
        yearTo: true,
        displacement: true,
        brand: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: [{ brand: { name: 'asc' } }, { name: 'asc' }],
    });
  }

  @Get('catalog/meta')
  async getCatalogMeta() {
    const [brands, categories, models] = await Promise.all([
      this.prisma.brand.findMany({
        where: { isActive: true },
        select: { id: true, name: true, slug: true, isMoto: true, isPart: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.category.findMany({
        where: { isActive: true },
        select: { id: true, name: true, slug: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.motorcycleModel.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          slug: true,
          yearFrom: true,
          yearTo: true,
          displacement: true,
          brand: { select: { id: true, name: true } },
        },
        orderBy: [{ brand: { name: 'asc' } }, { name: 'asc' }],
      }),
    ]);

    return { brands, categories, models };
  }

  @Get('catalog/products/:slug')
  async getProductBySlug(@Param('slug') slug: string) {
    const clean = slug.trim();
    if (!clean || clean.length > 180) {
      throw new BadRequestException('Identificador de producto invalido.');
    }

    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clean);

    const product = await this.prisma.product.findFirst({
      where: {
        isActive: true,
        ...(isUuid ? { OR: [{ slug: clean }, { id: clean }] } : { slug: clean }),
      },
      select: {
        id: true,
        sku: true,
        oemCode: true,
        barcode: true,
        name: true,
        slug: true,
        description: true,
        type: true,
        condition: true,
        price: true,
        compareAtPrice: true,
        taxRate: true,
        stock: true,
        partOrigin: true,
        motoYear: true,
        mileage: true,
        color: true,
        cityLocation: true,
        technicalSpecs: true,
        minBookingAmount: true,
        isFeatured: true,
        brand: { select: { id: true, name: true, slug: true } },
        category: { select: { id: true, name: true, slug: true } },
        images: {
          orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
          select: { id: true, url: true, altText: true, isPrimary: true },
        },
        compatibilities: {
          select: {
            yearFrom: true,
            yearTo: true,
            technicalNote: true,
            motorcycleModel: { select: { id: true, name: true, displacement: true } },
          },
        },
      },
    });

    if (!product) {
      throw new NotFoundException('Producto no encontrado.');
    }

    return product;
  }

  @Get('products/barcode/:code')
  async getProductByBarcode(@Param('code') rawCode: string) {
    const parsedCode = BarcodeParamSchema.safeParse(rawCode);
    if (!parsedCode.success) {
      throw new BadRequestException('Codigo de barras o SKU invalido.');
    }

    const code = parsedCode.data;
    const product = await this.prisma.product.findFirst({
      where: {
        isActive: true,
        OR: [{ barcode: code }, { sku: code }],
      },
      select: {
        id: true,
        name: true,
        sku: true,
        oemCode: true,
        barcode: true,
        price: true,
        stock: true,
        type: true,
        partOrigin: true,
        brand: { select: { name: true, slug: true } },
        category: { select: { name: true, slug: true } },
        images: {
          where: { isPrimary: true },
          take: 1,
          select: { url: true, altText: true },
        },
        compatibilities: {
          select: {
            yearFrom: true,
            yearTo: true,
            motorcycleModel: {
              select: {
                id: true,
                name: true,
                displacement: true,
              },
            },
          },
        },
      },
    });

    if (!product) {
      throw new NotFoundException('Repuesto no registrado en el catalogo.');
    }

    return product;
  }
}
