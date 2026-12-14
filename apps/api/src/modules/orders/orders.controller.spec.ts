import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CheckoutService } from './checkout.service';
import { OrdersController } from './orders.controller';

describe('OrdersController', () => {
  it('debe rechazar con UnauthorizedException un webhook Wompi con firma HMAC invalida', async () => {
    process.env.WOMPI_EVENTS_SECRET = 'wompi_test_events_secret_2026';
    const checkoutService = new CheckoutService({} as any);
    const controller = new OrdersController({} as any, checkoutService);

    await expect(
      controller.handleWompiWebhook({
        event: 'transaction.updated',
        timestamp: 1734100000,
        signature: {
          checksum: 'a'.repeat(64),
          properties: ['transaction.id', 'transaction.status'],
        },
        data: {
          transaction: {
            id: 'tx-123',
            reference: 'ORD-2026-XYZ-TX1',
            status: 'APPROVED',
          },
        },
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('debe impedir con ForbiddenException el acceso de un CUSTOMER a una orden ajena', async () => {
    const mockPrisma = {
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: '11111111-1111-4111-8111-111111111111',
          userId: 'other-user-id',
          items: [],
          payments: [],
        }),
      },
    } as any;

    const controller = new OrdersController(mockPrisma, {} as any);

    await expect(
      controller.getOrderById(
        {
          user: {
            id: 'current-user-id',
            email: 'rider@motocommerce.local',
            role: Role.CUSTOMER,
          },
        },
        '11111111-1111-4111-8111-111111111111',
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
