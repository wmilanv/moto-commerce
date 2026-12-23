import { BadRequestException } from '@nestjs/common';
import { OrderType, PaymentStatus, ProductType } from '@prisma/client';
import * as crypto from 'crypto';
import { CheckoutService } from './checkout.service';

describe('CheckoutService', () => {
  it('debe rechazar separacion de moto si el abono es menor al minimo exigido', async () => {
    const mockTx = {
      product: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          id: 'moto-1',
          name: 'Yamaha FZ 2.0 ABS',
          sku: 'MOT-FZ20',
          type: ProductType.MOTORCYCLE,
          price: '11200000.00',
          taxRate: '19.00',
          minBookingAmount: '500000.00',
        }),
      },
    };

    const mockPrisma = {
      $transaction: jest.fn((cb: (tx: typeof mockTx) => unknown) => cb(mockTx)),
    } as any;

    const service = new CheckoutService(mockPrisma);

    await expect(
      service.createCheckoutOrder('user-1', {
        orderType: OrderType.MOTORCYCLE_BOOKING,
        customBookingAmount: 200000,
        items: [{ productId: 'moto-1', quantity: 1 }],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('debe evitar doble procesamiento si el webhook aprobado llega dos veces', async () => {
    const mockTx = {
      paymentTransaction: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'tx-1',
          orderId: 'ord-1',
          status: PaymentStatus.APPROVED,
          amount: '175000.00',
          order: { id: 'ord-1', items: [] },
        }),
        update: jest.fn(),
      },
      order: { update: jest.fn() },
    };

    const mockPrisma = {
      $transaction: jest.fn((cb: (tx: typeof mockTx) => unknown) => cb(mockTx)),
    } as any;

    const service = new CheckoutService(mockPrisma);
    const result = await service.confirmPayment(
      'ORD-2026-ABC123-TX1',
      PaymentStatus.APPROVED,
      'PSE',
      {},
    );

    expect(result).toEqual({ alreadyProcessed: true, orderId: 'ord-1' });
    expect(mockTx.order.update).not.toHaveBeenCalled();
  });

  it('debe evitar doble reposicion de stock si el webhook rechazado llega dos veces', async () => {
    const mockTx = {
      paymentTransaction: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'tx-2',
          orderId: 'ord-2',
          status: PaymentStatus.DECLINED,
          amount: '175000.00',
          order: {
            id: 'ord-2',
            items: [{ productId: 'prod-1', quantity: 2 }],
          },
        }),
        update: jest.fn(),
      },
      product: { update: jest.fn() },
      order: { update: jest.fn() },
    };

    const mockPrisma = {
      $transaction: jest.fn((cb: (tx: typeof mockTx) => unknown) => cb(mockTx)),
    } as any;

    const service = new CheckoutService(mockPrisma);
    const result = await service.confirmPayment(
      'ORD-2026-ABC123-TX2',
      PaymentStatus.DECLINED,
      'CARD',
      {},
    );

    expect(result).toEqual({ alreadyProcessed: true, orderId: 'ord-2' });
    expect(mockTx.product.update).not.toHaveBeenCalled();
    expect(mockTx.order.update).not.toHaveBeenCalled();
  });

  it('debe validar correctamente la firma SHA-256 del webhook de Wompi', () => {
    process.env.WOMPI_EVENTS_SECRET = 'wompi_test_events_secret_2026';
    const service = new CheckoutService({} as any);

    const payload = {
      timestamp: 1734100000,
      properties: ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'],
      data: {
        transaction: {
          id: '12345-abc',
          status: 'APPROVED',
          amount_in_cents: 17500000,
        },
      },
    };

    const validChecksum = crypto
      .createHash('sha256')
      .update('12345-abcAPPROVED175000001734100000wompi_test_events_secret_2026')
      .digest('hex');

    expect(
      service.verifyWompiWebhookSignature({
        ...payload,
        checksum: validChecksum,
      }),
    ).toBe(true);

    expect(
      service.verifyWompiWebhookSignature({
        ...payload,
        checksum: '0'.repeat(64),
      }),
    ).toBe(false);
  });

  it('debe liberar stock y cancelar ordenes PENDING_PAYMENT vencidas', async () => {
    const mockTx = {
      order: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      product: { update: jest.fn().mockResolvedValue({}) },
      paymentTransaction: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    };
    const mockPrisma = {
      order: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'ord-exp-1',
            items: [{ productId: 'prod-1', quantity: 3 }],
            payments: [],
          },
        ]),
      },
      $transaction: jest.fn((cb: (tx: typeof mockTx) => unknown) => cb(mockTx)),
    } as any;

    const service = new CheckoutService(mockPrisma);
    const result = await service.releaseExpiredPendingOrders(45);

    expect(result).toEqual({ releasedCount: 1, orderIds: ['ord-exp-1'] });
    expect(mockTx.product.update).toHaveBeenCalledWith({
      where: { id: 'prod-1' },
      data: { stock: { increment: 3 } },
    });
    expect(mockTx.paymentTransaction.updateMany).toHaveBeenCalled();
  });
});
