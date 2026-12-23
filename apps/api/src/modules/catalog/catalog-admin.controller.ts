import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Prisma, ProductCondition, ProductType, PartOrigin, Role } from '@prisma/client';
import {
  CreateProductSchema,
  UpdateProductSchema,
  UuidParamSchema,
} from '@moto-commerce/shared';
import * as crypto from 'crypto';
import { PrismaService } from '../../common/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';

function toSlug(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

@Controller('catalog/products')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.SELLER)
export class CatalogAdminController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('admin')
  async listAllProducts() {
    return this.prisma.product.findMany({
      take: 100,
      orderBy: [{ updatedAt: 'desc' }],
      select: {
        id: true,
        sku: true,
        oemCode: true,
        name: true,
        slug: true,
        description: true,
        type: true,
        condition: true,
        price: true,
        compareAtPrice: true,
        stock: true,
        partOrigin: true,
        motoYear: true,
        mileage: true,
        cityLocation: true,
        minBookingAmount: true,
        isFeatured: true,
        isActive: true,
        brandId: true,
        categoryId: true,
        brand: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
        images: {
          orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
          take: 1,
          select: { id: true, url: true, altText: true, isPrimary: true },
        },
        updatedAt: true,
      },
    });
  }

  @Post()
  async createProduct(@Body() rawBody: Record<string, unknown>) {
    const parsed = CreateProductSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Datos de producto invalidos.',
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }

    const existingSku = await this.prisma.product.findUnique({
      where: { sku: parsed.data.sku },
      select: { id: true },
    });
    if (existingSku) {
      throw new ConflictException(`Ya existe un producto con SKU ${parsed.data.sku}.`);
    }

    const baseSlug = toSlug(parsed.data.name) || 'producto';
    const existingSlug = await this.prisma.product.findUnique({
      where: { slug: baseSlug },
      select: { id: true },
    });
    const slug = existingSlug
      ? `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`
      : baseSlug;

    const { imageUrl, technicalSpecs, ...fields } = parsed.data;

    return this.prisma.product.create({
      data: {
        sku: fields.sku,
        name: fields.name,
        slug,
        description: fields.description,
        type: fields.type as ProductType,
        condition: (fields.condition as ProductCondition) ?? ProductCondition.NEW,
        brandId: fields.brandId,
        categoryId: fields.categoryId,
        price: fields.price,
        compareAtPrice: fields.compareAtPrice,
        stock: fields.stock,
        oemCode: fields.oemCode,
        partOrigin: fields.partOrigin as PartOrigin | undefined,
        motoYear: fields.motoYear,
        mileage: fields.mileage,
        cityLocation: fields.cityLocation,
        minBookingAmount: fields.minBookingAmount,
        isFeatured: Boolean(fields.isFeatured),
        isActive: fields.isActive ?? true,
        technicalSpecs: technicalSpecs as Prisma.InputJsonValue | undefined,
        ...(imageUrl
          ? {
              images: {
                create: {
                  url: imageUrl,
                  altText: fields.name,
                  isPrimary: true,
                  sortOrder: 0,
                },
              },
            }
          : {}),
      },
      include: {
        brand: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
        images: true,
      },
    });
  }

  @Patch(':id')
  async updateProduct(
    @Param('id') rawId: string,
    @Body() rawBody: Record<string, unknown>,
  ) {
    const parsedId = UuidParamSchema.safeParse(rawId);
    if (!parsedId.success) {
      throw new BadRequestException('Identificador de producto invalido.');
    }

    const parsed = UpdateProductSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Actualizacion de producto invalida.',
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }

    const existing = await this.prisma.product.findUnique({
      where: { id: parsedId.data },
      select: { id: true, name: true },
    });
    if (!existing) {
      throw new NotFoundException('Producto no encontrado.');
    }

    const { imageUrl, technicalSpecs, type, condition, partOrigin, ...rest } =
      parsed.data;

    return this.prisma.$transaction(async (tx) => {
      if (imageUrl) {
        const primary = await tx.productImage.findFirst({
          where: { productId: existing.id, isPrimary: true },
          select: { id: true },
        });
        if (primary) {
          await tx.productImage.update({
            where: { id: primary.id },
            data: { url: imageUrl },
          });
        } else {
          await tx.productImage.create({
            data: {
              productId: existing.id,
              url: imageUrl,
              altText: rest.name ?? existing.name,
              isPrimary: true,
              sortOrder: 0,
            },
          });
        }
      }

      return tx.product.update({
        where: { id: existing.id },
        data: {
          ...rest,
          ...(type ? { type: type as ProductType } : {}),
          ...(condition ? { condition: condition as ProductCondition } : {}),
          ...(partOrigin ? { partOrigin: partOrigin as PartOrigin } : {}),
          ...(technicalSpecs !== undefined
            ? { technicalSpecs: technicalSpecs as Prisma.InputJsonValue }
            : {}),
        },
        include: {
          brand: { select: { id: true, name: true } },
          category: { select: { id: true, name: true } },
          images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1 },
        },
      });
    });
  }

  @Delete(':id')
  async deactivateProduct(@Param('id') rawId: string) {
    const parsedId = UuidParamSchema.safeParse(rawId);
    if (!parsedId.success) {
      throw new BadRequestException('Identificador de producto invalido.');
    }

    const existing = await this.prisma.product.findUnique({
      where: { id: parsedId.data },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Producto no encontrado.');
    }

    await this.prisma.product.update({
      where: { id: existing.id },
      data: { isActive: false },
    });

    return { deactivated: true, id: existing.id };
  }
}
