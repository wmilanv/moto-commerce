import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { OrderStatus, OrderType, PaymentStatus, Role } from '@prisma/client';
import {
  InitiateCheckoutSchema,
  UpdateOrderStatusSchema,
  UuidParamSchema,
  WompiWebhookSchema,
} from '@moto-commerce/shared';
import { PrismaService } from '../../common/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { CheckoutService } from './checkout.service';

interface AuthenticatedUser {
  id: string;
  email: string;
  role: Role;
}

@Controller('orders')
export class OrdersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly checkoutService: CheckoutService,
  ) {}

  @Post('checkout')
  @UseGuards(JwtAuthGuard)
  async initiateCheckout(
    @Req() req: { user: AuthenticatedUser },
    @Body() rawBody: Record<string, unknown>,
  ) {
    const parsed = InitiateCheckoutSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Datos de checkout invalidos.',
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }

    return this.checkoutService.createCheckoutOrder(req.user.id, {
      ...parsed.data,
      orderType: parsed.data.orderType as OrderType,
    });
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  async listOrders(@Req() req: { user: AuthenticatedUser }) {
    const isStaff =
      req.user.role === Role.ADMIN || req.user.role === Role.SELLER;

    return this.prisma.order.findMany({
      where: isStaff ? undefined : { userId: req.user.id },
      take: 50,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        orderNumber: true,
        userId: true,
        orderType: true,
        status: true,
        subtotal: true,
        taxTotal: true,
        shippingCost: true,
        totalAmount: true,
        paidAmount: true,
        createdAt: true,
        items: {
          select: {
            id: true,
            productId: true,
            productName: true,
            productSku: true,
            quantity: true,
            unitPrice: true,
            subtotal: true,
          },
        },
      },
    });
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  async getOrderById(
    @Req() req: { user: AuthenticatedUser },
    @Param('id') rawId: string,
  ) {
    const parsedId = UuidParamSchema.safeParse(rawId);
    if (!parsedId.success) {
      throw new BadRequestException('Identificador de orden invalido.');
    }

    const order = await this.prisma.order.findUnique({
      where: { id: parsedId.data },
      select: {
        id: true,
        orderNumber: true,
        userId: true,
        orderType: true,
        status: true,
        subtotal: true,
        taxTotal: true,
        shippingCost: true,
        totalAmount: true,
        paidAmount: true,
        shippingCarrier: true,
        trackingNumber: true,
        customerNotes: true,
        createdAt: true,
        items: {
          select: {
            id: true,
            productId: true,
            productName: true,
            productSku: true,
            quantity: true,
            unitPrice: true,
            taxRate: true,
            subtotal: true,
          },
        },
        payments: {
          select: {
            id: true,
            provider: true,
            providerReference: true,
            amount: true,
            currency: true,
            status: true,
            paymentMethod: true,
            createdAt: true,
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundException('Orden no encontrada.');
    }

    const isStaff =
      req.user.role === Role.ADMIN || req.user.role === Role.SELLER;
    if (!isStaff && order.userId !== req.user.id) {
      throw new ForbiddenException('No tienes acceso a esta orden.');
    }

    return order;
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SELLER)
  async updateOrderStatus(
    @Param('id') rawId: string,
    @Body() rawBody: Record<string, unknown>,
  ) {
    const parsedId = UuidParamSchema.safeParse(rawId);
    if (!parsedId.success) {
      throw new BadRequestException('Identificador de orden invalido.');
    }

    const parsed = UpdateOrderStatusSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Actualizacion de estado invalida.',
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }

    const existing = await this.prisma.order.findUnique({
      where: { id: parsedId.data },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Orden no encontrada.');
    }

    return this.prisma.order.update({
      where: { id: existing.id },
      data: {
        status: parsed.data.status as OrderStatus,
        ...(parsed.data.shippingCarrier !== undefined
          ? { shippingCarrier: parsed.data.shippingCarrier }
          : {}),
        ...(parsed.data.trackingNumber !== undefined
          ? { trackingNumber: parsed.data.trackingNumber }
          : {}),
        ...(parsed.data.internalNotes !== undefined
          ? { internalNotes: parsed.data.internalNotes }
          : {}),
      },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        shippingCarrier: true,
        trackingNumber: true,
        internalNotes: true,
        updatedAt: true,
      },
    });
  }

  @Post('admin/release-expired')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async releaseExpiredReservations() {
    return this.checkoutService.releaseExpiredPendingOrders(45);
  }

  @Post('webhooks/wompi')
  @HttpCode(HttpStatus.OK)
  async handleWompiWebhook(@Body() rawBody: Record<string, unknown>) {
    const parsed = WompiWebhookSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Payload de webhook Wompi invalido.',
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }

    const { data, signature, timestamp } = parsed.data;
    const isValid = this.checkoutService.verifyWompiWebhookSignature({
      timestamp,
      checksum: signature.checksum,
      properties: signature.properties,
      data: data as unknown as Record<string, unknown>,
    });

    if (!isValid) {
      throw new UnauthorizedException('Firma HMAC de Wompi invalida.');
    }

    const statusMap: Record<string, PaymentStatus> = {
      APPROVED: PaymentStatus.APPROVED,
      DECLINED: PaymentStatus.DECLINED,
      VOIDED: PaymentStatus.VOIDED,
      ERROR: PaymentStatus.ERROR,
    };

    const mappedStatus =
      statusMap[data.transaction.status.toUpperCase()] ?? PaymentStatus.PENDING;

    return this.checkoutService.confirmPayment(
      data.transaction.reference,
      mappedStatus,
      data.transaction.payment_method_type || 'WOMPI',
      parsed.data,
    );
  }
}
