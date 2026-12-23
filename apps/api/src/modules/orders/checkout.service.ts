import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import {
  OrderStatus,
  OrderType,
  PaymentProvider,
  PaymentStatus,
  ProductType,
} from '@prisma/client';
import * as crypto from 'crypto';
import { PrismaService } from '../../common/prisma.service';

export interface InitiateCheckoutDto {
  addressId?: string;
  orderType: OrderType;
  shippingCarrier?: string;
  customerNotes?: string;
  customBookingAmount?: number;
  items: Array<{
    productId: string;
    quantity: number;
  }>;
}

@Injectable()
export class CheckoutService {
  constructor(private readonly prisma: PrismaService) {}

  async createCheckoutOrder(userId: string, dto: InitiateCheckoutDto) {
    if (!dto.items?.length) {
      throw new BadRequestException('El carrito esta vacio.');
    }

    return this.prisma.$transaction(async (tx) => {
      const isStorePickup = dto.shippingCarrier === 'Recogida en Tienda';
      if (
        dto.orderType === OrderType.DIRECT_PURCHASE &&
        !dto.addressId &&
        !isStorePickup
      ) {
        throw new BadRequestException('Debes seleccionar una direccion de envio.');
      }

      if (dto.addressId) {
        const address = await tx.address.findUnique({
          where: { id: dto.addressId },
          select: { userId: true },
        });
        if (!address || address.userId !== userId) {
          throw new ForbiddenException('Direccion de envio no valida.');
        }
      }

      let subtotal = 0;
      let taxTotal = 0;
      let totalWeightGrams = 0;
      let minRequiredBooking = 0;
      let hasMotorcycle = false;

      const lineItems: Array<{
        productId: string;
        productName: string;
        productSku: string;
        quantity: number;
        unitPrice: number;
        taxRate: number;
        lineSubtotal: number;
      }> = [];

      // Deduplicar ítems repetidos por productId sumando cantidades antes de descontar inventario.
      const mergedQuantities = new Map<string, number>();
      for (const item of dto.items) {
        if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
          throw new BadRequestException('Cantidad invalida en el carrito.');
        }
        mergedQuantities.set(
          item.productId,
          (mergedQuantities.get(item.productId) ?? 0) + item.quantity,
        );
      }

      for (const [productId, quantity] of mergedQuantities.entries()) {
        const updated = await tx.product.updateMany({
          where: {
            id: productId,
            isActive: true,
            stock: { gte: quantity },
          },
          data: {
            stock: { decrement: quantity },
          },
        });

        if (updated.count === 0) {
          throw new BadRequestException(
            `Inventario insuficiente para el producto ${productId}.`,
          );
        }

        const product = await tx.product.findUniqueOrThrow({
          where: { id: productId },
        });

        if (product.type === ProductType.MOTORCYCLE) {
          hasMotorcycle = true;
          const bookingMin = Number(product.minBookingAmount ?? 500000);
          minRequiredBooking += bookingMin * quantity;
        } else {
          totalWeightGrams += (product.weightGrams ?? 500) * quantity;
        }

        const unitPrice = Number(product.price);
        const taxRate = Number(product.taxRate);
        const lineSubtotal = unitPrice * quantity;
        const lineTax = (lineSubtotal * taxRate) / 100;

        subtotal += lineSubtotal;
        taxTotal += lineTax;

        lineItems.push({
          productId: product.id,
          productName: product.name,
          productSku: product.sku,
          quantity,
          unitPrice,
          taxRate,
          lineSubtotal,
        });
      }

      if (dto.orderType === OrderType.MOTORCYCLE_BOOKING && !hasMotorcycle) {
        throw new BadRequestException(
          'La modalidad de separacion con abono solo aplica a motocicletas.',
        );
      }

      const shippingCost =
        hasMotorcycle || isStorePickup
          ? 0
          : this.calculateShippingCost(totalWeightGrams, subtotal);

      const totalAmount = Math.round(subtotal + taxTotal + shippingCost);

      let amountToChargeNow = totalAmount;
      if (dto.orderType === OrderType.MOTORCYCLE_BOOKING) {
        const requested = dto.customBookingAmount ?? minRequiredBooking;
        if (requested < minRequiredBooking || requested > totalAmount) {
          throw new BadRequestException(
            `El abono debe estar entre $${minRequiredBooking.toLocaleString('es-CO')} y $${totalAmount.toLocaleString('es-CO')}.`,
          );
        }
        amountToChargeNow = Math.round(requested);
      }

      const orderNumber = `ORD-${new Date().getFullYear()}-${crypto
        .randomBytes(3)
        .toString('hex')
        .toUpperCase()}`;

      const order = await tx.order.create({
        data: {
          orderNumber,
          userId,
          addressId: dto.addressId,
          orderType: dto.orderType,
          status: OrderStatus.PENDING_PAYMENT,
          subtotal,
          taxTotal,
          shippingCost,
          totalAmount,
          paidAmount: 0,
          shippingCarrier: dto.shippingCarrier || (hasMotorcycle ? 'Recogida en Tienda' : 'Coordinadora'),
          customerNotes: dto.customerNotes,
          items: {
            create: lineItems.map((li) => ({
              productId: li.productId,
              productName: li.productName,
              productSku: li.productSku,
              quantity: li.quantity,
              unitPrice: li.unitPrice,
              taxRate: li.taxRate,
              subtotal: li.lineSubtotal,
            })),
          },
        },
        include: { items: true },
      });

      const reference = `${order.orderNumber}-TX1`;
      const amountInCents = amountToChargeNow * 100;
      const currency = 'COP';
      const integritySecret = process.env.WOMPI_INTEGRITY_SECRET;
      if (!integritySecret && process.env.NODE_ENV !== 'test') {
        throw new InternalServerErrorException(
          'WOMPI_INTEGRITY_SECRET no configurado en el entorno.',
        );
      }

      const integritySignature = crypto
        .createHash('sha256')
        .update(
          `${reference}${amountInCents}${currency}${integritySecret || 'test_integrity_secret'}`,
        )
        .digest('hex');

      await tx.paymentTransaction.create({
        data: {
          orderId: order.id,
          provider: PaymentProvider.WOMPI,
          providerReference: reference,
          amount: amountToChargeNow,
          currency,
          status: PaymentStatus.PENDING,
        },
      });

      return {
        order,
        paymentSession: {
          provider: 'WOMPI',
          publicKey: process.env.WOMPI_PUBLIC_KEY,
          reference,
          amountInCents,
          currency,
          integritySignature,
        },
      };
    });
  }

  async confirmPayment(
    providerReference: string,
    status: PaymentStatus,
    paymentMethod: string,
    rawPayload: unknown,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const transaction = await tx.paymentTransaction.findUnique({
        where: { providerReference },
        include: { order: { include: { items: true } } },
      });

      if (!transaction) {
        throw new NotFoundException(`Referencia de pago ${providerReference} no encontrada.`);
      }

      if (
        transaction.status === PaymentStatus.APPROVED ||
        transaction.status === PaymentStatus.DECLINED ||
        transaction.status === PaymentStatus.VOIDED ||
        transaction.status === PaymentStatus.ERROR
      ) {
        return { alreadyProcessed: true, orderId: transaction.orderId };
      }

      await tx.paymentTransaction.update({
        where: { id: transaction.id },
        data: {
          status,
          paymentMethod,
          rawWebhookPayload: rawPayload as any,
        },
      });

      if (status === PaymentStatus.APPROVED) {
        const newPaidAmount =
          Number(transaction.order.paidAmount) + Number(transaction.amount);
        const isFullyPaid = newPaidAmount >= Number(transaction.order.totalAmount);

        await tx.order.update({
          where: { id: transaction.orderId },
          data: {
            paidAmount: newPaidAmount,
            status: isFullyPaid ? OrderStatus.PAID : OrderStatus.PARTIALLY_PAID,
          },
        });
      } else if (
        status === PaymentStatus.DECLINED ||
        status === PaymentStatus.VOIDED ||
        status === PaymentStatus.ERROR
      ) {
        for (const item of transaction.order.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
          });
        }

        await tx.order.update({
          where: { id: transaction.orderId },
          data: { status: OrderStatus.CANCELLED },
        });
      }

      return { processed: true, orderId: transaction.orderId, status };
    });
  }

  verifyWompiWebhookSignature(payload: {
    timestamp: string | number;
    checksum: string;
    properties: string[];
    data: Record<string, unknown>;
  }): boolean {
    const eventsSecret = process.env.WOMPI_EVENTS_SECRET;
    if (!eventsSecret && process.env.NODE_ENV !== 'test') {
      throw new InternalServerErrorException(
        'WOMPI_EVENTS_SECRET no configurado en el entorno.',
      );
    }

    if (
      !payload ||
      !Array.isArray(payload.properties) ||
      typeof payload.checksum !== 'string' ||
      !/^[a-f0-9]{64}$/i.test(payload.checksum)
    ) {
      return false;
    }

    const propertyValues = payload.properties
      .map((path) => {
        const value = path
          .split('.')
          .reduce<unknown>(
            (acc, key) =>
              acc !== null && typeof acc === 'object'
                ? (acc as Record<string, unknown>)[key]
                : undefined,
            payload.data,
          );
        return value !== undefined && value !== null ? String(value) : '';
      })
      .join('');

    const expectedHex = crypto
      .createHash('sha256')
      .update(
        `${propertyValues}${String(payload.timestamp)}${eventsSecret || 'test_events_secret'}`,
      )
      .digest('hex');

    const providedBuf = Buffer.from(payload.checksum.toLowerCase(), 'utf8');
    const expectedBuf = Buffer.from(expectedHex.toLowerCase(), 'utf8');

    if (providedBuf.length !== expectedBuf.length) {
      return false;
    }

    return crypto.timingSafeEqual(providedBuf, expectedBuf);
  }

  async releaseExpiredPendingOrders(ttlMinutes = 45): Promise<{
    releasedCount: number;
    orderIds: string[];
  }> {
    const cutoff = new Date(Date.now() - ttlMinutes * 60_000);
    const expiredOrders = await this.prisma.order.findMany({
      where: {
        status: OrderStatus.PENDING_PAYMENT,
        createdAt: { lt: cutoff },
      },
      include: {
        items: true,
        payments: true,
      },
      take: 50,
    });

    const releasedIds: string[] = [];

    for (const order of expiredOrders) {
      await this.prisma.$transaction(async (tx) => {
        const updatedOrder = await tx.order.updateMany({
          where: {
            id: order.id,
            status: OrderStatus.PENDING_PAYMENT,
          },
          data: {
            status: OrderStatus.CANCELLED,
            internalNotes: 'Cancelada automaticamente por pago vencido.',
          },
        });

        if (updatedOrder.count === 0) {
          return;
        }

        for (const item of order.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
          });
        }

        await tx.paymentTransaction.updateMany({
          where: {
            orderId: order.id,
            status: PaymentStatus.PENDING,
          },
          data: {
            status: PaymentStatus.VOIDED,
          },
        });

        releasedIds.push(order.id);
      });
    }

    return {
      releasedCount: releasedIds.length,
      orderIds: releasedIds,
    };
  }

  private calculateShippingCost(weightGrams: number, subtotal: number): number {
    if (subtotal >= 250000) return 0;
    const baseRate = 12000;
    const extraKg = Math.max(0, Math.ceil((weightGrams - 1000) / 1000));
    return baseRate + extraKg * 3500;
  }
}
