import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AddressCreateSchema, UuidParamSchema } from '@moto-commerce/shared';
import { PrismaService } from '../../common/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

interface AuthenticatedUser {
  id: string;
}

@Controller('addresses')
@UseGuards(JwtAuthGuard)
export class AddressesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  listMyAddresses(@Req() req: { user: AuthenticatedUser }) {
    return this.prisma.address.findMany({
      where: { userId: req.user.id },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        label: true,
        department: true,
        city: true,
        streetLine1: true,
        streetLine2: true,
        postalCode: true,
        receiverName: true,
        receiverPhone: true,
        isDefault: true,
        createdAt: true,
      },
    });
  }

  @Post()
  async createAddress(
    @Req() req: { user: AuthenticatedUser },
    @Body() rawBody: Record<string, unknown>,
  ) {
    const parsed = AddressCreateSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Direccion de envio invalida.',
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }

    return this.prisma.$transaction(async (tx) => {
      if (parsed.data.isDefault) {
        await tx.address.updateMany({
          where: { userId: req.user.id, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.address.create({
        data: {
          userId: req.user.id,
          label: parsed.data.label,
          department: parsed.data.department,
          city: parsed.data.city,
          streetLine1: parsed.data.streetLine1,
          streetLine2: parsed.data.streetLine2,
          postalCode: parsed.data.postalCode,
          receiverName: parsed.data.receiverName,
          receiverPhone: parsed.data.receiverPhone,
          isDefault: Boolean(parsed.data.isDefault),
        },
        select: {
          id: true,
          label: true,
          department: true,
          city: true,
          streetLine1: true,
          streetLine2: true,
          postalCode: true,
          receiverName: true,
          receiverPhone: true,
          isDefault: true,
          createdAt: true,
        },
      });
    });
  }

  @Delete(':id')
  async deleteAddress(
    @Req() req: { user: AuthenticatedUser },
    @Param('id') rawId: string,
  ) {
    const parsedId = UuidParamSchema.safeParse(rawId);
    if (!parsedId.success) {
      throw new BadRequestException('Identificador de direccion invalido.');
    }

    const address = await this.prisma.address.findUnique({
      where: { id: parsedId.data },
      select: { id: true, userId: true },
    });

    if (!address) {
      throw new NotFoundException('Direccion no encontrada.');
    }
    if (address.userId !== req.user.id) {
      throw new ForbiddenException('No tienes permiso para eliminar esta direccion.');
    }

    await this.prisma.address.delete({ where: { id: address.id } });
    return { deleted: true, id: address.id };
  }
}
