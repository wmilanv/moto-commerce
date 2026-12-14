'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { CheckoutStep, trackCatalogEvent } from '../lib/ux-metrics';

export interface CartLineItem {
  id: string;
  kind: 'SPARE_PART' | 'MOTORCYCLE' | 'ACCESSORY';
  name: string;
  sku: string;
  priceCop: number;
  minBookingAmountCop?: number;
  stock: number;
  quantity: number;
}

export interface CheckoutDrawerProps {
  open: boolean;
  items: CartLineItem[];
  onClose: () => void;
  onUpdateQuantity: (id: string, quantity: number) => void;
  onRemoveItem: (id: string) => void;
  onClear: () => void;
  formatCop: (value: number) => string;
}

type FulfillmentMethod = 'delivery' | 'pickup';

const STEP_LABELS: Record<Exclude<CheckoutStep, 'completed'>, string> = {
  cart: '1. Resumen',
  fulfillment: '2. Entrega',
  payment: '3. Confirmación',
};

export function CheckoutDrawer({
  open,
  items,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClear,
  formatCop,
}: CheckoutDrawerProps) {
  const titleId = useId();
  const [step, setStep] = useState<CheckoutStep>('cart');
  const [fulfillment, setFulfillment] = useState<FulfillmentMethod>('delivery');
  const [customerNotes, setCustomerNotes] = useState<string>('');
  const [confirmedRef, setConfirmedRef] = useState<{
    code: string;
    payableNowCop: number;
    fulfillment: FulfillmentMethod;
    itemCount: number;
  } | null>(null);

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const lastTrackedStepRef = useRef<CheckoutStep | null>(null);

  const totals = useMemo(() => {
    let catalogTotalCop = 0;
    let payableNowCop = 0;
    let hasMotorcycle = false;
    let itemCount = 0;

    for (const item of items) {
      const lineCatalog = item.priceCop * item.quantity;
      const unitPayable =
        item.kind === 'MOTORCYCLE' && item.minBookingAmountCop
          ? item.minBookingAmountCop
          : item.priceCop;
      catalogTotalCop += lineCatalog;
      payableNowCop += unitPayable * item.quantity;
      itemCount += item.quantity;
      if (item.kind === 'MOTORCYCLE') {
        hasMotorcycle = true;
      }
    }

    return {
      catalogTotalCop,
      payableNowCop,
      balanceLaterCop: Math.max(0, catalogTotalCop - payableNowCop),
      hasMotorcycle,
      itemCount,
    };
  }, [items]);

  useEffect(() => {
    if (!open) {
      lastTrackedStepRef.current = null;
      return;
    }

    if (step === 'completed' && items.length > 0) {
      setStep('cart');
      setConfirmedRef(null);
    }
  }, [open, step, items.length]);

  useEffect(() => {
    if (!open) return;
    if (lastTrackedStepRef.current === step) return;
    lastTrackedStepRef.current = step;

    trackCatalogEvent('checkout_step_view', {
      step,
      itemCount: totals.itemCount,
      payableNowCop: totals.payableNowCop,
      hasMotorcycle: totals.hasMotorcycle,
    });
  }, [open, step, totals.itemCount, totals.payableNowCop, totals.hasMotorcycle]);

  const handleRequestClose = () => {
    if (step !== 'completed' && items.length > 0) {
      trackCatalogEvent('checkout_step_dropoff', {
        step,
        itemCount: totals.itemCount,
        payableNowCop: totals.payableNowCop,
      });
    }
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (step !== 'completed' && items.length > 0) {
          trackCatalogEvent('checkout_step_dropoff', {
            step,
            itemCount: totals.itemCount,
            payableNowCop: totals.payableNowCop,
          });
        }
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, step, items.length, totals.itemCount, totals.payableNowCop]);

  const handleConfirmOrder = () => {
    const code = `MC-${Date.now().toString().slice(-6)}`;
    setConfirmedRef({
      code,
      payableNowCop: totals.payableNowCop,
      fulfillment,
      itemCount: totals.itemCount,
    });
    setStep('completed');
    onClear();
  };

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        aria-hidden="true"
        onClick={handleRequestClose}
        className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#0B0E13] text-[#F8FAFC] shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/10 bg-[#11151B] px-5 py-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C8F135]">
              Resumen de compra y separación
            </p>
            <h2
              id={titleId}
              className="mt-0.5 font-display text-xl font-bold text-[#F8FAFC]"
            >
              {step === 'completed' ? 'Solicitud registrada' : 'Tu selección'}
            </h2>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={handleRequestClose}
            aria-label="Cerrar panel de carrito"
            data-ux-target="drawer-close"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-[#080A0D] text-[#F8FAFC] transition hover:border-[#C8F135] hover:text-[#C8F135] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {step !== 'completed' && items.length > 0 && (
          <nav
            aria-label="Pasos del checkout"
            className="grid grid-cols-3 gap-1.5 border-b border-white/10 bg-[#0E1218] px-5 py-2.5 text-xs"
          >
            {(['cart', 'fulfillment', 'payment'] as const).map((stepKey) => {
              const isCurrent = step === stepKey;
              return (
                <div
                  key={stepKey}
                  className={`truncate rounded-lg px-2 py-1.5 text-center font-medium transition ${
                    isCurrent
                      ? 'border border-[#C8F135]/60 bg-[#C8F135]/15 font-semibold text-[#C8F135]'
                      : 'text-[#8B95A5]'
                  }`}
                >
                  {STEP_LABELS[stepKey]}
                </div>
              );
            })}
          </nav>
        )}

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {step === 'completed' && confirmedRef ? (
            <div className="rounded-2xl border border-white/10 bg-[#11151B] p-6">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#C8F135]/15 text-[#C8F135]">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-display text-xl font-bold text-[#F8FAFC]">
                Orden {confirmedRef.code} confirmada
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#8B95A5]">
                Registramos {confirmedRef.itemCount}{' '}
                {confirmedRef.itemCount === 1 ? 'unidad' : 'unidades'} bajo modalidad de{' '}
                <strong className="font-semibold text-[#F8FAFC]">
                  {confirmedRef.fulfillment === 'delivery'
                    ? 'envío a domicilio'
                    : 'recogida en sala'}
                </strong>
                .
              </p>

              <div className="mt-5 rounded-xl border border-white/10 bg-[#080A0D] p-4">
                <div className="flex items-center justify-between text-xs text-[#8B95A5]">
                  <span>Monto de orden / separación</span>
                  <span className="font-bold tabular-nums text-[#C8F135]">
                    {formatCop(confirmedRef.payableNowCop)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setStep('cart');
                  setConfirmedRef(null);
                  onClose();
                }}
                data-ux-target="drawer-finish"
                className="mt-6 flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#C8F135] px-4 py-2.5 text-sm font-bold text-[#080A0D] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
              >
                Volver a la vitrina
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-[#11151B] px-6 py-12 text-center">
              <ShoppingBag className="h-8 w-8 text-[#8B95A5]" />
              <h3 className="mt-4 font-display text-lg font-bold text-[#F8FAFC]">
                Tu carrito está vacío
              </h3>
              <p className="mt-1.5 text-sm text-[#8B95A5]">
                Añade repuestos compatibles con tu moto o separa una motocicleta de vitrina.
              </p>
              <button
                type="button"
                onClick={handleRequestClose}
                data-ux-target="drawer-empty-close"
                className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-white/20 px-4 py-2 text-sm font-semibold text-[#F8FAFC] transition hover:border-[#C8F135] hover:text-[#C8F135] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
              >
                Explorar catálogo
              </button>
            </div>
          ) : step === 'cart' ? (
            <div className="space-y-3">
              {items.map((item) => {
                const isMotoBooking =
                  item.kind === 'MOTORCYCLE' && Boolean(item.minBookingAmountCop);
                const unitToCharge = isMotoBooking
                  ? item.minBookingAmountCop!
                  : item.priceCop;

                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-white/10 bg-[#11151B] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8B95A5]">
                          {item.kind === 'MOTORCYCLE' ? 'Separación de moto' : 'Repuesto'} ·{' '}
                          <span className="tabular-nums text-[#C8F135]">{item.sku}</span>
                        </span>
                        <h3 className="mt-1 font-display text-base font-bold leading-snug text-[#F8FAFC]">
                          {item.name}
                        </h3>
                        {isMotoBooking && (
                          <p className="mt-1 text-xs text-[#8B95A5]">
                            Valor total:{' '}
                            <span className="tabular-nums font-medium text-[#F8FAFC]">
                              {formatCop(item.priceCop)}
                            </span>{' '}
                            · Abono:{' '}
                            <span className="tabular-nums font-bold text-[#C8F135]">
                              {formatCop(item.minBookingAmountCop!)}
                            </span>
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        aria-label={`Quitar ${item.name} del carrito`}
                        data-ux-target="drawer-remove"
                        className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#8B95A5] transition hover:bg-white/5 hover:text-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
                      <div className="inline-flex items-center rounded-xl border border-white/10 bg-[#080A0D]">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
                          aria-label={`Disminuir cantidad de ${item.name}`}
                          data-ux-target="drawer-qty-dec"
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[#F8FAFC] transition hover:text-[#C8F135] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span
                          aria-label="Cantidad"
                          className="min-w-[2.25rem] text-center text-sm font-bold tabular-nums text-[#F8FAFC]"
                        >
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQuantity(
                              item.id,
                              Math.min(item.stock, item.quantity + 1),
                            )
                          }
                          disabled={item.quantity >= item.stock}
                          aria-label={`Aumentar cantidad de ${item.name}`}
                          data-ux-target="drawer-qty-inc"
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[#F8FAFC] transition hover:text-[#C8F135] disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="text-right">
                        <p className="text-sm font-bold tabular-nums text-[#C8F135]">
                          {formatCop(unitToCharge * item.quantity)}
                        </p>
                        <p className="text-[11px] tabular-nums text-[#8B95A5]">
                          Disp.: {item.stock} und.
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : step === 'fulfillment' ? (
            <div className="space-y-4">
              <p className="text-sm text-[#8B95A5]">
                Elige cómo recibir tus repuestos o coordinar la entrega de tu motocicleta.
              </p>

              <div className="space-y-2.5">
                <button
                  type="button"
                  aria-pressed={fulfillment === 'delivery'}
                  onClick={() => setFulfillment('delivery')}
                  data-ux-target="drawer-fulfillment-delivery"
                  className={`flex min-h-[44px] w-full items-start gap-3 rounded-2xl border p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135] ${
                    fulfillment === 'delivery'
                      ? 'border-[#C8F135] bg-[#161C24]'
                      : 'border-white/10 bg-[#11151B] hover:border-white/25'
                  }`}
                >
                  <Truck className="mt-0.5 h-5 w-5 shrink-0 text-[#C8F135]" />
                  <div>
                    <p className="text-sm font-semibold text-[#F8FAFC]">
                      Envío nacional certificado
                    </p>
                    <p className="mt-0.5 text-xs text-[#8B95A5]">
                      Despacho de repuestos desde bodega con guía y trazabilidad.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  aria-pressed={fulfillment === 'pickup'}
                  onClick={() => setFulfillment('pickup')}
                  data-ux-target="drawer-fulfillment-pickup"
                  className={`flex min-h-[44px] w-full items-start gap-3 rounded-2xl border p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135] ${
                    fulfillment === 'pickup'
                      ? 'border-[#C8F135] bg-[#161C24]'
                      : 'border-white/10 bg-[#11151B] hover:border-white/25'
                  }`}
                >
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#C8F135]" />
                  <div>
                    <p className="text-sm font-semibold text-[#F8FAFC]">
                      Recogida / Alistamiento en sala
                    </p>
                    <p className="mt-0.5 text-xs text-[#8B95A5]">
                      Ideal para entrega de motocicleta o retiro inmediato en mostrador.
                    </p>
                  </div>
                </button>
              </div>

              <div>
                <label
                  htmlFor="checkout-notes"
                  className="block text-xs font-semibold uppercase tracking-[0.08em] text-[#8B95A5]"
                >
                  Notas de entrega o asesoría (opcional)
                </label>
                <textarea
                  id="checkout-notes"
                  rows={3}
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="Ej. Ciudad, horario preferido o consulta sobre instalación..."
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#11151B] p-3 text-sm text-[#F8FAFC] placeholder-[#647080] focus:border-[#C8F135] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl border border-white/10 bg-[#11151B] p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#C8F135]">
                  Detalle final
                </p>
                <ul className="mt-3 space-y-2 border-b border-white/10 pb-3 text-sm">
                  {items.map((item) => {
                    const unit =
                      item.kind === 'MOTORCYCLE' && item.minBookingAmountCop
                        ? item.minBookingAmountCop
                        : item.priceCop;
                    return (
                      <li key={item.id} className="flex items-baseline justify-between gap-3">
                        <span className="truncate text-[#8B95A5]">
                          <span className="tabular-nums font-semibold text-[#F8FAFC]">
                            {item.quantity}×
                          </span>{' '}
                          {item.name}
                        </span>
                        <span className="shrink-0 font-semibold tabular-nums text-[#F8FAFC]">
                          {formatCop(unit * item.quantity)}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                <dl className="mt-3 space-y-1.5 text-sm">
                  <div className="flex items-center justify-between text-[#8B95A5]">
                    <dt>Modalidad</dt>
                    <dd className="font-medium text-[#F8FAFC]">
                      {fulfillment === 'delivery' ? 'Envío a domicilio' : 'Recogida en sala'}
                    </dd>
                  </div>
                  {totals.balanceLaterCop > 0 && (
                    <div className="flex items-center justify-between text-[#8B95A5]">
                      <dt>Saldo restante moto</dt>
                      <dd className="tabular-nums">{formatCop(totals.balanceLaterCop)}</dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between border-t border-white/10 pt-2 text-base font-bold text-[#F8FAFC]">
                    <dt>
                      {totals.hasMotorcycle ? 'Total a pagar / separar' : 'Total a pagar'}
                    </dt>
                    <dd className="tabular-nums text-[#C8F135]">
                      {formatCop(totals.payableNowCop)}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="flex items-start gap-2.5 rounded-2xl border border-white/10 bg-[#11151B] p-3.5 text-xs text-[#8B95A5]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#C8F135]" />
                <span>
                  Compatibilidad verificada antes del despacho. No realizaremos ningún cargo
                  automático sin tu validación final.
                </span>
              </div>
            </div>
          )}
        </div>

        {step !== 'completed' && items.length > 0 && (
          <div className="border-t border-white/10 bg-[#11151B] px-5 py-4">
            <div className="mb-3 flex items-baseline justify-between">
              <span className="text-xs font-medium uppercase tracking-[0.08em] text-[#8B95A5]">
                {totals.hasMotorcycle ? 'Subtotal / Separación' : 'Subtotal'}
              </span>
              <span className="text-lg font-bold tabular-nums text-[#C8F135]">
                {formatCop(totals.payableNowCop)}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              {step !== 'cart' && (
                <button
                  type="button"
                  onClick={() => setStep(step === 'payment' ? 'fulfillment' : 'cart')}
                  data-ux-target="drawer-back"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#080A0D] px-4 py-2.5 text-sm font-semibold text-[#F8FAFC] transition hover:border-[#C8F135] hover:text-[#C8F135] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Atrás
                </button>
              )}

              {step === 'cart' && (
                <button
                  type="button"
                  onClick={() => setStep('fulfillment')}
                  data-ux-target="drawer-next-fulfillment"
                  className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#C8F135] px-4 py-2.5 text-sm font-bold text-[#080A0D] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
                >
                  Continuar a entrega
                </button>
              )}

              {step === 'fulfillment' && (
                <button
                  type="button"
                  onClick={() => setStep('payment')}
                  data-ux-target="drawer-next-payment"
                  className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#C8F135] px-4 py-2.5 text-sm font-bold text-[#080A0D] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
                >
                  Revisar confirmación
                </button>
              )}

              {step === 'payment' && (
                <button
                  type="button"
                  onClick={handleConfirmOrder}
                  data-ux-target="drawer-confirm"
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#C8F135] px-4 py-2.5 text-sm font-bold text-[#080A0D] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Confirmar solicitud
                </button>
              )}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
