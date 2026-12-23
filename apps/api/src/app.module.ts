import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { PrismaService } from './common/prisma.service';
import {
  buildRedisConnectionOptions,
  isBullMqEnabled,
} from './common/redis-config';
import { AddressesController } from './modules/addresses/addresses.controller';
import { AuthController } from './modules/auth/auth.controller';
import { AuthService } from './modules/auth/auth.service';
import { JwtStrategy } from './modules/auth/jwt.strategy';
import { RolesGuard } from './modules/auth/roles.guard';
import { CatalogAdminController } from './modules/catalog/catalog-admin.controller';
import { CompatibilityImportService } from './modules/compatibility/compatibility-import.service';
import { CompatibilityController } from './modules/compatibility/compatibility.controller';
import { CompatibilityProcessor } from './modules/compatibility/compatibility.processor';
import { CompatibilityService } from './modules/compatibility/compatibility.service';
import { DocsController } from './modules/docs/docs.controller';
import { GarageController } from './modules/garage/garage.controller';
import { UxMetricsController } from './modules/metrics/ux-metrics.controller';
import { CheckoutService } from './modules/orders/checkout.service';
import { OrdersExpirationService } from './modules/orders/orders-expiration.service';
import { OrdersController } from './modules/orders/orders.controller';

const bullMqActive = isBullMqEnabled();

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      useFactory: () => {
        const secret = process.env.JWT_SECRET;
        const isTest = process.env.NODE_ENV === 'test';
        if (!secret || (!isTest && secret.length < 16)) {
          throw new Error(
            'JWT_SECRET es obligatorio y debe tener al menos 16 caracteres.',
          );
        }
        return {
          secret,
          signOptions: {
            expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as any,
          },
        };
      },
    }),
    ...(bullMqActive
      ? [
          BullModule.forRoot({
            connection: buildRedisConnectionOptions(),
          }),
          BullModule.registerQueue({
            name: 'compatibility-import',
          }),
        ]
      : []),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 120,
      },
    ]),
  ],
  controllers: [
    AppController,
    AuthController,
    AddressesController,
    CatalogAdminController,
    OrdersController,
    CompatibilityController,
    GarageController,
    UxMetricsController,
    DocsController,
  ],
  providers: [
    PrismaService,
    CompatibilityService,
    CompatibilityImportService,
    ...(bullMqActive ? [CompatibilityProcessor] : []),
    CheckoutService,
    OrdersExpirationService,
    AuthService,
    JwtStrategy,
    RolesGuard,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
