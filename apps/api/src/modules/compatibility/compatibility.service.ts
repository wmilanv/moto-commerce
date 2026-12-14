import { Injectable } from '@nestjs/common';
import { Prisma, ProductType } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { CompatibilityFilterDto } from '@moto-commerce/shared';

@Injectable()
export class CompatibilityService {
  constructor(private readonly prisma: PrismaService) {}

  async searchCompatibleParts(filters: CompatibilityFilterDto) {
    const skip = (filters.page - 1) * filters.limit;

    const where: Prisma.ProductWhereInput = {
      isActive: true,
      type: { in: [ProductType.SPARE_PART, ProductType.ACCESSORY] },
      ...(filters.inStockOnly ? { stock: { gt: 0 } } : {}),
      ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
      ...(filters.partOrigin ? { partOrigin: filters.partOrigin } : {}),
      ...(filters.query
        ? {
            OR: [
              { name: { contains: filters.query, mode: 'insensitive' } },
              { sku: { contains: filters.query, mode: 'insensitive' } },
              { oemCode: { contains: filters.query, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(filters.modelId || filters.brandId || filters.year
        ? {
            compatibilities: {
              some: {
                AND: [
                  filters.modelId ? { motorcycleModelId: filters.modelId } : {},
                  filters.brandId
                    ? { motorcycleModel: { brandId: filters.brandId } }
                    : {},
                  filters.year
                    ? {
                        yearFrom: { lte: filters.year },
                        OR: [{ yearTo: null }, { yearTo: { gte: filters.year } }],
                      }
                    : {},
                ],
              },
            },
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        skip,
        take: filters.limit,
        orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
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
            take: 3,
            select: { id: true, url: true, altText: true, isPrimary: true },
          },
          compatibilities: {
            select: {
              yearFrom: true,
              yearTo: true,
              technicalNote: true,
              motorcycleModel: {
                select: { id: true, name: true, displacement: true },
              },
            },
          },
        },
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      data: items,
      meta: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.ceil(total / filters.limit),
      },
    };
  }
}
