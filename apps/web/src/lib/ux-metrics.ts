'use client';

/**
 * Helper de analítica UX no bloqueante para el catálogo de MotoCommerce.
 *
 * Instrumentación de las 5 métricas UX clave del flujo:
 * 1. **Filter-to-Engagement Rate**: relación entre cambios de filtro o garaje
 *    (`garage_filter_change`) y acciones posteriores sobre productos
 *    (`add_to_cart`, `motorcycle_booking_start`).
 * 2. **Zero-Result Query Rate**: proporción de consultas/filtros que devuelven
 *    0 coincidencias (`zero_result_query`) frente al total de consultas, junto con
 *    recuperaciones mediante `empty_state_reset`.
 * 3. **Card-to-Cart / Inquiry Rate**: conversión desde tarjetas renderizadas
 *    (`card_impression`) hacia añadir al carrito (`add_to_cart`) o iniciar
 *    separación/cotización de motocicleta (`motorcycle_booking_start`).
 * 4. **Checkout Drop-Off by Step**: avance por pasos del flujo de compra/separación
 *    (`checkout_step_view`: `'cart' | 'fulfillment' | 'payment' | 'completed'`)
 *    y abandonos registrados antes de completar (`checkout_step_dropoff`).
 * 5. **Mobile Ergonomics**: auditoría pasiva (`mobile_ergonomics_audit`) ejecutada
 *    por `observeMobileErgonomics()` que verifica ausencia de desborde horizontal
 *    (`scrollWidth > innerWidth`) y objetivos táctiles mínimos de 44px en `[data-ux-target]`.
 */

export type CheckoutStep = 'cart' | 'fulfillment' | 'payment' | 'completed';

export type CatalogUxEventName =
  | 'garage_filter_change'
  | 'zero_result_query'
  | 'empty_state_reset'
  | 'card_impression'
  | 'add_to_cart'
  | 'motorcycle_booking_start'
  | 'checkout_step_view'
  | 'checkout_step_dropoff'
  | 'mobile_ergonomics_audit';

export type UxMetricPayload = Record<string, string | number | boolean | null | undefined>;

export interface UxMetricEvent {
  name: CatalogUxEventName;
  timestamp: string;
  path: string;
  payload: UxMetricPayload;
}

export interface UxMetricsSnapshot {
  filterEvents: number;
  zeroResultQueries: number;
  emptyStateResets: number;
  cardImpressions: number;
  cartAdditions: number;
  motorcycleBookings: number;
  checkoutStepViews: Record<CheckoutStep, number>;
  checkoutDropoffs: Partial<Record<CheckoutStep, number>>;
  mobileAudit: {
    hasHorizontalOverflow: boolean;
    undersizedTouchTargets: number;
    viewportWidth: number;
  } | null;
  filterToEngagementRate: number;
  zeroResultQueryRate: number;
  cardToConversionRate: number;
}

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown>>;
    __motoUxMetrics?: UxMetricsSnapshot;
  }
}

const sessionState: {
  filterEvents: number;
  zeroResultQueries: number;
  emptyStateResets: number;
  cardImpressions: number;
  cartAdditions: number;
  motorcycleBookings: number;
  checkoutStepViews: Record<CheckoutStep, number>;
  checkoutDropoffs: Partial<Record<CheckoutStep, number>>;
  mobileAudit: UxMetricsSnapshot['mobileAudit'];
} = {
  filterEvents: 0,
  zeroResultQueries: 0,
  emptyStateResets: 0,
  cardImpressions: 0,
  cartAdditions: 0,
  motorcycleBookings: 0,
  checkoutStepViews: {
    cart: 0,
    fulfillment: 0,
    payment: 0,
    completed: 0,
  },
  checkoutDropoffs: {},
  mobileAudit: null,
};

function computeSnapshot(): UxMetricsSnapshot {
  const engagements = sessionState.cartAdditions + sessionState.motorcycleBookings;
  const filterToEngagementRate =
    sessionState.filterEvents > 0
      ? Number((engagements / sessionState.filterEvents).toFixed(4))
      : 0;
  const zeroResultQueryRate =
    sessionState.filterEvents > 0
      ? Number((sessionState.zeroResultQueries / sessionState.filterEvents).toFixed(4))
      : 0;
  const cardToConversionRate =
    sessionState.cardImpressions > 0
      ? Number((engagements / sessionState.cardImpressions).toFixed(4))
      : 0;

  return {
    filterEvents: sessionState.filterEvents,
    zeroResultQueries: sessionState.zeroResultQueries,
    emptyStateResets: sessionState.emptyStateResets,
    cardImpressions: sessionState.cardImpressions,
    cartAdditions: sessionState.cartAdditions,
    motorcycleBookings: sessionState.motorcycleBookings,
    checkoutStepViews: { ...sessionState.checkoutStepViews },
    checkoutDropoffs: { ...sessionState.checkoutDropoffs },
    mobileAudit: sessionState.mobileAudit ? { ...sessionState.mobileAudit } : null,
    filterToEngagementRate,
    zeroResultQueryRate,
    cardToConversionRate,
  };
}

function updateSessionCounters(name: CatalogUxEventName, payload: UxMetricPayload) {
  switch (name) {
    case 'garage_filter_change':
      sessionState.filterEvents += 1;
      break;
    case 'zero_result_query':
      sessionState.zeroResultQueries += 1;
      break;
    case 'empty_state_reset':
      sessionState.emptyStateResets += 1;
      break;
    case 'card_impression': {
      const count = typeof payload.count === 'number' ? payload.count : 1;
      sessionState.cardImpressions += count;
      break;
    }
    case 'add_to_cart':
      sessionState.cartAdditions += 1;
      break;
    case 'motorcycle_booking_start':
      sessionState.motorcycleBookings += 1;
      break;
    case 'checkout_step_view': {
      const step = payload.step as CheckoutStep | undefined;
      if (step && step in sessionState.checkoutStepViews) {
        sessionState.checkoutStepViews[step] += 1;
      }
      break;
    }
    case 'checkout_step_dropoff': {
      const step = payload.step as CheckoutStep | undefined;
      if (step) {
        sessionState.checkoutDropoffs[step] = (sessionState.checkoutDropoffs[step] ?? 0) + 1;
      }
      break;
    }
    case 'mobile_ergonomics_audit':
      sessionState.mobileAudit = {
        hasHorizontalOverflow: Boolean(payload.hasHorizontalOverflow),
        undersizedTouchTargets:
          typeof payload.undersizedTouchTargets === 'number' ? payload.undersizedTouchTargets : 0,
        viewportWidth: typeof payload.viewportWidth === 'number' ? payload.viewportWidth : 0,
      };
      break;
  }
}

export function getUxMetricsSnapshot(): UxMetricsSnapshot {
  return computeSnapshot();
}

export function trackCatalogEvent(
  name: CatalogUxEventName,
  payload: UxMetricPayload = {},
): void {
  try {
    updateSessionCounters(name, payload);

    if (typeof window === 'undefined') {
      return;
    }

    const event: UxMetricEvent = {
      name,
      timestamp: new Date().toISOString(),
      path: window.location?.pathname || '/',
      payload,
    };

    window.__motoUxMetrics = computeSnapshot();

    window.dispatchEvent(
      new CustomEvent<UxMetricEvent>('motocommerce:ux-metric', {
        detail: event,
      }),
    );

    if (Array.isArray(window.dataLayer)) {
      window.dataLayer.push({
        event: `motocommerce_${name}`,
        ...payload,
        uxTimestamp: event.timestamp,
      });
    }

    const defaultApiBase = (
      process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1'
    ).replace(/\/+$/, '');
    const endpoint =
      process.env.NEXT_PUBLIC_UX_METRICS_ENDPOINT || `${defaultApiBase}/metrics/ux`;
    if (endpoint && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const body = new Blob([JSON.stringify(event)], { type: 'application/json' });
      navigator.sendBeacon(endpoint, body);
    }
  } catch {
    // La telemetría UX nunca debe bloquear la interacción del usuario.
  }
}

export function observeMobileErgonomics(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  let rafId = 0;

  const runAudit = () => {
    try {
      const viewportWidth = window.innerWidth;
      const scrollWidth = document.documentElement.scrollWidth;
      const hasHorizontalOverflow = scrollWidth > viewportWidth + 1;

      const targets = document.querySelectorAll<HTMLElement>('[data-ux-target]');
      let undersizedTouchTargets = 0;
      targets.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0 && (rect.width < 44 || rect.height < 44)) {
          undersizedTouchTargets += 1;
        }
      });

      trackCatalogEvent('mobile_ergonomics_audit', {
        viewportWidth,
        scrollWidth,
        hasHorizontalOverflow,
        undersizedTouchTargets,
        auditedTargets: targets.length,
      });
    } catch {
      // Ignorar errores de medición en entornos restringidos.
    }
  };

  const scheduleAudit = () => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
    }
    rafId = window.requestAnimationFrame(runAudit);
  };

  scheduleAudit();
  window.addEventListener('resize', scheduleAudit, { passive: true });

  return () => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
    }
    window.removeEventListener('resize', scheduleAudit);
  };
}
