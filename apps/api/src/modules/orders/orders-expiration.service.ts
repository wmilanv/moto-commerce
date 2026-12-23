import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { CheckoutService } from './checkout.service';

const CHECK_INTERVAL_MS = 10 * 60 * 1000;
const RESERVATION_TTL_MINUTES = 45;

@Injectable()
export class OrdersExpirationService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OrdersExpirationService.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly checkoutService: CheckoutService) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') {
      return;
    }

    this.timer = setInterval(() => {
      this.checkoutService
        .releaseExpiredPendingOrders(RESERVATION_TTL_MINUTES)
        .then((result) => {
          if (result.releasedCount > 0) {
            this.logger.log(
              `Liberadas ${result.releasedCount} ordenes pendientes vencidas.`,
            );
          }
        })
        .catch((err: unknown) => {
          const message = err instanceof Error ? err.message : String(err);
          this.logger.warn(`Error liberando reservas vencidas: ${message}`);
        });
    }, CHECK_INTERVAL_MS);

    if (typeof this.timer.unref === 'function') {
      this.timer.unref();
    }
  }

  onModuleDestroy() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
