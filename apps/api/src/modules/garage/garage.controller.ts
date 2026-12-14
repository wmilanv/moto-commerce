import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  GarageBulkSyncSchema,
  GarageEntryCreateSchema,
} from '@moto-commerce/shared';
import { PrismaService } from '../../common/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface GarageEntryResponse {
  id: string;
  motorcycleModelId: string;
  brandName: string;
  modelName: string;
  year: number;
  displacement: number;
  isPrimary: boolean;
}

@Controller('garage')
@UseGuards(JwtAuthGuard)
export class GarageController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getUserGarage(
    @Req() req: { user: { id: string } },
  ): Promise<GarageEntryResponse[]> {
    const entries = await this.prisma.userGarage.findMany({
      where: { userId: req.user.id },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
      include: {
        motorcycleModel: {
          select: {
            id: true,
            name: true,
            displacement: true,
            brand: { select: { name: true } },
          },
        },
      },
    });

    return entries.map((entry) => ({
      id: entry.id,
      motorcycleModelId: entry.motorcycleModelId,
      brandName: entry.motorcycleModel.brand.name,
      modelName: entry.motorcycleModel.name,
      year: entry.year,
      displacement: entry.motorcycleModel.displacement,
      isPrimary: entry.isPrimary,
    }));
  }

  @Post()
  async addGarageBike(
    @Req() req: { user: { id: string } },
    @Body() rawBody: Record<string, unknown>,
  ): Promise<GarageEntryResponse> {
    const parsed = GarageEntryCreateSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Datos de motocicleta invalidos.',
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }

    const input = parsed.data;
    const motoModel = await this.resolveModel(input.motorcycleModelId);
    if (!motoModel) {
      throw new BadRequestException('Modelo de motocicleta no encontrado.');
    }

    const saved = await this.prisma.$transaction(async (tx) => {
      if (input.isPrimary) {
        await tx.userGarage.updateMany({
          where: { userId: req.user.id },
          data: { isPrimary: false },
        });
      }

      const existing = await tx.userGarage.findFirst({
        where: {
          userId: req.user.id,
          motorcycleModelId: motoModel.id,
          year: input.year,
          nickname: input.nickname ?? null,
        },
        select: { id: true },
      });

      if (existing) {
        return tx.userGarage.update({
          where: { id: existing.id },
          data: { isPrimary: Boolean(input.isPrimary) },
          include: {
            motorcycleModel: {
              select: {
                id: true,
                name: true,
                displacement: true,
                brand: { select: { name: true } },
              },
            },
          },
        });
      }

      return tx.userGarage.create({
        data: {
          userId: req.user.id,
          motorcycleModelId: motoModel.id,
          year: input.year,
          nickname: input.nickname ?? null,
          isPrimary: Boolean(input.isPrimary),
        },
        include: {
          motorcycleModel: {
            select: {
              id: true,
              name: true,
              displacement: true,
              brand: { select: { name: true } },
            },
          },
        },
      });
    });

    return {
      id: saved.id,
      motorcycleModelId: saved.motorcycleModelId,
      brandName: saved.motorcycleModel.brand.name,
      modelName: saved.motorcycleModel.name,
      year: saved.year,
      displacement: saved.motorcycleModel.displacement,
      isPrimary: saved.isPrimary,
    };
  }

  @Post('bulk-sync')
  async bulkSyncGarage(
    @Req() req: { user: { id: string } },
    @Body() rawBody: Record<string, unknown>,
  ): Promise<GarageEntryResponse[]> {
    const parsed = GarageBulkSyncSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Lista de motocicletas invalida para sincronizacion.',
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }

    for (const bike of parsed.data.bikes) {
      const motoModel = await this.resolveModel(bike.motorcycleModelId);
      if (!motoModel) continue;

      const existing = await this.prisma.userGarage.findFirst({
        where: {
          userId: req.user.id,
          motorcycleModelId: motoModel.id,
          year: bike.year,
          nickname: bike.nickname ?? null,
        },
        select: { id: true },
      });

      if (!existing) {
        await this.prisma.userGarage.create({
          data: {
            userId: req.user.id,
            motorcycleModelId: motoModel.id,
            year: bike.year,
            nickname: bike.nickname ?? null,
            isPrimary: Boolean(bike.isPrimary),
          },
        });
      }
    }

    return this.getUserGarage(req);
  }

  private async resolveModel(identifier: string) {
    if (UUID_REGEX.test(identifier)) {
      return this.prisma.motorcycleModel.findUnique({
        where: { id: identifier },
        select: { id: true },
      });
    }
    return this.prisma.motorcycleModel.findUnique({
      where: { slug: identifier },
      select: { id: true },
    });
  }
}
