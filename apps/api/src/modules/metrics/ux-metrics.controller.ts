import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import { UxMetricIngestSchema } from '@moto-commerce/shared';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';

interface StoredUxEvent {
  name: string;
  path: string;
  timestamp: string;
  payload: Record<string, string | number | boolean | null>;
}

const MAX_RECENT_EVENTS = 500;

@Controller('metrics/ux')
export class UxMetricsController {
  private filterEvents = 0;
  private zeroResultQueries = 0;
  private emptyStateResets = 0;
  private cardImpressions = 0;
  private cartAdditions = 0;
  private motorcycleBookings = 0;
  private checkoutStepViews: Record<string, number> = {
    cart: 0,
    fulfillment: 0,
    payment: 0,
    completed: 0,
  };
  private checkoutDropoffs: Record<string, number> = {};
  private mobileAudit: {
    hasHorizontalOverflow: boolean;
    undersizedTouchTargets: number;
    viewportWidth: number;
  } | null = null;
  private recentEvents: StoredUxEvent[] = [];

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle({ default: { ttl: 60_000, limit: 60 } })
  ingestMetric(@Body() rawBody: Record<string, unknown>) {
    const parsed = UxMetricIngestSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException('Evento UX invalido.');
    }

    const { name, path, timestamp, payload = {} } = parsed.data;

    switch (name) {
      case 'garage_filter_change':
        this.filterEvents += 1;
        break;
      case 'zero_result_query':
        this.zeroResultQueries += 1;
        break;
      case 'empty_state_reset':
        this.emptyStateResets += 1;
        break;
      case 'card_impression':
        this.cardImpressions +=
          typeof payload.count === 'number' && payload.count > 0 ? payload.count : 1;
        break;
      case 'add_to_cart':
        this.cartAdditions += 1;
        break;
      case 'motorcycle_booking_start':
        this.motorcycleBookings += 1;
        break;
      case 'checkout_step_view': {
        const step = typeof payload.step === 'string' ? payload.step : null;
        if (step && step in this.checkoutStepViews) {
          this.checkoutStepViews[step] += 1;
        }
        break;
      }
      case 'checkout_step_dropoff': {
        const step = typeof payload.step === 'string' ? payload.step : null;
        if (step) {
          this.checkoutDropoffs[step] = (this.checkoutDropoffs[step] ?? 0) + 1;
        }
        break;
      }
      case 'mobile_ergonomics_audit':
        this.mobileAudit = {
          hasHorizontalOverflow: Boolean(payload.hasHorizontalOverflow),
          undersizedTouchTargets:
            typeof payload.undersizedTouchTargets === 'number'
              ? payload.undersizedTouchTargets
              : 0,
          viewportWidth:
            typeof payload.viewportWidth === 'number' ? payload.viewportWidth : 0,
        };
        break;
    }

    this.recentEvents.unshift({
      name,
      path,
      timestamp: timestamp || new Date().toISOString(),
      payload,
    });
    if (this.recentEvents.length > MAX_RECENT_EVENTS) {
      this.recentEvents.length = MAX_RECENT_EVENTS;
    }

    return { accepted: true };
  }

  @Get('summary')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SELLER)
  getSummary() {
    const engagements = this.cartAdditions + this.motorcycleBookings;

    return {
      filterEvents: this.filterEvents,
      zeroResultQueries: this.zeroResultQueries,
      emptyStateResets: this.emptyStateResets,
      cardImpressions: this.cardImpressions,
      cartAdditions: this.cartAdditions,
      motorcycleBookings: this.motorcycleBookings,
      checkoutStepViews: { ...this.checkoutStepViews },
      checkoutDropoffs: { ...this.checkoutDropoffs },
      mobileAudit: this.mobileAudit ? { ...this.mobileAudit } : null,
      filterToEngagementRate:
        this.filterEvents > 0
          ? Number((engagements / this.filterEvents).toFixed(4))
          : 0,
      zeroResultQueryRate:
        this.filterEvents > 0
          ? Number((this.zeroResultQueries / this.filterEvents).toFixed(4))
          : 0,
      cardToConversionRate:
        this.cardImpressions > 0
          ? Number((engagements / this.cardImpressions).toFixed(4))
          : 0,
      recentEvents: this.recentEvents.slice(0, 25),
    };
  }
}
