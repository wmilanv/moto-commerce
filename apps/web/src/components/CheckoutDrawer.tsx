'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  MapPin,
  Minus,
  PackageCheck,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import { apiClient } from '../lib/api-client';
import { CheckoutStep, trackCatalogEvent } from '../lib/ux-metrics';
import { buildWompiCheckoutUrl, WompiPaymentSession } from '../lib/whatsapp';
import type { AuthUserSummary } from './AuthModal';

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
  authUser?: AuthUserSummary | null;
  onRequireAuth?: () => void;
  onOrderCreated?: (orderNumber: string) => void;
  onClose: () => void;
  onUpdateQuantity: (id: string, quantity: number) => void;
  onRemoveItem: (id: string) => void;
  onClear: () => void;
  formatCop: (value: number) => string;
}

interface SavedAddress {
  id: string;
  label: string;
  department: string;
  city: string;
  streetLine1: string;
  receiverName: string;
  receiverPhone: string;
  isDefault: boolean;
}

type FulfillmentMethod = 'delivery' | 'pickup';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const STEP_LABELS: Record<Exclude<CheckoutStep, 'completed'>, string> = {
  cart: '1. Resumen',
  fulfillment: '2. Entrega',
  payment: '3. Confirmación',
};

export function CheckoutDrawer({
  open,
  items,
  authUser = null,
  onRequireAuth,
  onOrderCreated,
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
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState('Casa');
  const [addrDepartment, setAddrDepartment] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrReceiver, setAddrReceiver] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [savingAddr, setSavingAddr] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);

  const [confirmedRef, setConfirmedRef] = useState<{
    code: string;
    payableNowCop: number;
    fulfillment: FulfillmentMethod;
    itemCount: number;
    status: string;
    isDemo: boolean;
    wompiUrl: string | null;
    paymentReference?: string;
  } | null>(null);

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const lastTrackedStepRef = useRef<CheckoutStep | null>(null);

  const allItemsHaveUuid = useMemo(
    () => items.length > 0 && items.every((item) => UUID_REGEX.test(item.id)),
    [items],
  );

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
      setOrderError(null);
      return;
    }

    if (step === 'completed' && items.length > 0) {
      setStep('cart');
      setConfirmedRef(null);
    }
  }, [open, step, items.length]);

  useEffect(() => {
    if (!open || !authUser || fulfillment !== 'delivery') return;

    let cancelled = false;
    apiClient
      .get<SavedAddress[]>('/addresses')
      .then(({ data }) => {
        if (cancelled) return;
        const list = Array.isArray(data) ? data : [];
        setAddresses(list);
        if (list.length > 0 && !list.some((a) => a.id === selectedAddressId)) {
          setSelectedAddressId(list[0].id);
        }
        if (list.length === 0) {
          setShowAddressForm(true);
        }
      })
      .catch(() => {
        // El usuario puede crear una dirección manualmente.
      });

    return () => {
      cancelled = true;
    };
  }, [open, authUser, fulfillment, selectedAddressId]);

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

  const handleCreateAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAddr(true);
    setOrderError(null);
    try {
      const { data } = await apiClient.post<SavedAddress>('/addresses', {
        label: addrLabel.trim() || 'Casa',
        department: addrDepartment.trim(),
        city: addrCity.trim(),
        streetLine1: addrStreet.trim(),
        receiverName: addrReceiver.trim(),
        receiverPhone: addrPhone.trim(),
        isDefault: addresses.length === 0,
      });
      setAddresses((prev) => [data, ...prev]);
      setSelectedAddressId(data.id);
      setShowAddressForm(false);
    } catch {
      setOrderError('No pudimos guardar la dirección. Verifica los campos.');
    } finally {
      setSavingAddr(false);
    }
  };

  const handleConfirmOrder = async () => {
    setOrderError(null);

    if (!allItemsHaveUuid) {
      const code = `DEMO-${Date.now().toString().slice(-6)}`;
      setConfirmedRef({
        code,
        payableNowCop: totals.payableNowCop,
        fulfillment,
        itemCount: totals.itemCount,
        status: 'MODO_DEMO',
        isDemo: true,
        wompiUrl: null,
      });
      setStep('completed');
      onClear();
      return;
    }

    if (!authUser) {
      onRequireAuth?.();
      return;
    }

    const needsAddress = !totals.hasMotorcycle && fulfillment === 'delivery';
    if (needsAddress && !selectedAddressId) {
      setOrderError('Selecciona o crea una dirección de envío en el paso anterior.');
      setStep('fulfillment');
      return;
    }

    setSubmittingOrder(true);
    try {
      const { data } = await apiClient.post<{
        order: {
          orderNumber: string;
          status: string;
          totalAmount: string | number;
        };
        paymentSession: WompiPaymentSession;
      }>('/orders/checkout', {
        orderType: totals.hasMotorcycle ? 'MOTORCYCLE_BOOKING' : 'DIRECT_PURCHASE',
        addressId: needsAddress ? selectedAddressId : undefined,
        shippingCarrier:
          totals.hasMotorcycle || fulfillment === 'pickup'
            ? 'Recogida en Tienda'
            : 'Coordinadora',
        customerNotes: customerNotes.trim() || undefined,
        items: items.map((item) => ({
          productId: item.id,
          quantity: item.quantity,
        })),
      });

      const redirectUrl =
        typeof window !== 'undefined' ? `${window.location.origin}/orders` : undefined;
      const wompiUrl = buildWompiCheckoutUrl(data.paymentSession, redirectUrl);

      setConfirmedRef({
        code: data.order.orderNumber,
        payableNowCop: data.paymentSession.amountInCents / 100,
        fulfillment,
        itemCount: totals.itemCount,
        status: data.order.status,
        isDemo: false,
        wompiUrl,
        paymentReference: data.paymentSession.reference,
      });
      setStep('completed');
      onClear();
      onOrderCreated?.(data.order.orderNumber);
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        const apiMsg = (err.response?.data as { message?: string } | undefined)?.message;
        setOrderError(
          typeof apiMsg === 'string'
            ? apiMsg
            : 'No fue posible registrar la orden. Intenta nuevamente.',
        );
      } else {
        setOrderError('Error inesperado al crear la orden.');
      }
    } finally {
      setSubmittingOrder(false);
    }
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
                Orden {confirmedRef.code} creada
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

              <div className="mt-4 space-y-2 rounded-xl border border-white/10 bg-[#080A0D] p-4 text-xs">
                <div className="flex items-center justify-between text-[#8B95A5]">
                  <span>Estado</span>
                  <span className="font-bold text-[#C8F135]">{confirmedRef.status}</span>
                </div>
                {confirmedRef.paymentReference && (
                  <div className="flex items-center justify-between text-[#8B95A5]">
                    <span>Referencia de pago</span>
                    <span className="font-mono text-[#F8FAFC]">
                      {confirmedRef.paymentReference}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-white/10 pt-2 text-[#8B95A5]">
                  <span>Monto a pagar / separación</span>
                  <span className="text-sm font-bold tabular-nums text-[#C8F135]">
                    {formatCop(confirmedRef.payableNowCop)}
                  </span>
                </div>
              </div>

              {confirmedRef.isDemo && (
                <p className="mt-3 rounded-xl border border-white/10 bg-[#080A0D] p-3 text-xs text-[#94A3B8]">
                  Modo demostración local: esta orden no se envió a la base de datos.
                </p>
              )}

              {confirmedRef.wompiUrl && (
                <a
                  href={confirmedRef.wompiUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#C8F135] px-4 py-2.5 text-sm font-bold text-[#080A0D] transition hover:brightness-105"
                >
                  <CreditCard className="h-4 w-4" />
                  <span>Pagar con Wompi</span>
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}

              {!confirmedRef.isDemo && !confirmedRef.wompiUrl && (
                <p className="mt-3 rounded-xl border border-[#C8F135]/30 bg-[#C8F135]/10 p-3 text-xs text-[#CBD5E1]">
                  Tu stock quedó reservado por 45 minutos. Configura{' '}
                  <code className="text-[#C8F135]">WOMPI_PUBLIC_KEY</code> para habilitar
                  el botón de pago en línea.
                </p>
              )}

              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {!confirmedRef.isDemo && (
                  <Link
                    href="/orders"
                    onClick={onClose}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#080A0D] px-3 py-2 text-xs font-semibold text-[#F8FAFC] transition hover:border-[#C8F135] hover:text-[#C8F135]"
                  >
                    <PackageCheck className="h-4 w-4 text-[#C8F135]" />
                    <span>Ver mis pedidos</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setStep('cart');
                    setConfirmedRef(null);
                    onClose();
                  }}
                  data-ux-target="drawer-finish"
                  className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#C8F135] px-4 py-2.5 text-xs font-bold text-[#080A0D] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
                >
                  Volver a la vitrina
                </button>
              </div>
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
                      Sin costo de envío; ideal para entrega de moto o retiro en mostrador.
                    </p>
                  </div>
                </button>
              </div>

              {fulfillment === 'delivery' && !totals.hasMotorcycle && allItemsHaveUuid && (
                <div className="rounded-2xl border border-white/10 bg-[#11151B] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-[0.08em] text-[#C8F135]">
                      Dirección de envío
                    </p>
                    {authUser && (
                      <button
                        type="button"
                        onClick={() => setShowAddressForm((v) => !v)}
                        className="text-xs font-semibold text-[#94A3B8] hover:text-[#C8F135]"
                      >
                        {showAddressForm ? 'Cancelar' : '+ Nueva'}
                      </button>
                    )}
                  </div>

                  {!authUser ? (
                    <p className="mt-2 text-xs text-[#94A3B8]">
                      Inicia sesión en el siguiente paso para seleccionar o guardar tu dirección.
                    </p>
                  ) : showAddressForm ? (
                    <form onSubmit={handleCreateAddress} className="mt-3 space-y-2.5">
                      <input
                        type="text"
                        required
                        placeholder="Etiqueta (Casa, Taller...)"
                        value={addrLabel}
                        onChange={(e) => setAddrLabel(e.target.value)}
                        className="min-h-[40px] w-full rounded-lg border border-white/15 bg-[#080A0D] px-3 text-xs text-[#F8FAFC]"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          placeholder="Departamento"
                          value={addrDepartment}
                          onChange={(e) => setAddrDepartment(e.target.value)}
                          className="min-h-[40px] w-full rounded-lg border border-white/15 bg-[#080A0D] px-3 text-xs text-[#F8FAFC]"
                        />
                        <input
                          type="text"
                          required
                          placeholder="Ciudad"
                          value={addrCity}
                          onChange={(e) => setAddrCity(e.target.value)}
                          className="min-h-[40px] w-full rounded-lg border border-white/15 bg-[#080A0D] px-3 text-xs text-[#F8FAFC]"
                        />
                      </div>
                      <input
                        type="text"
                        required
                        placeholder="Dirección completa"
                        value={addrStreet}
                        onChange={(e) => setAddrStreet(e.target.value)}
                        className="min-h-[40px] w-full rounded-lg border border-white/15 bg-[#080A0D] px-3 text-xs text-[#F8FAFC]"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          placeholder="Quien recibe"
                          value={addrReceiver}
                          onChange={(e) => setAddrReceiver(e.target.value)}
                          className="min-h-[40px] w-full rounded-lg border border-white/15 bg-[#080A0D] px-3 text-xs text-[#F8FAFC]"
                        />
                        <input
                          type="tel"
                          required
                          placeholder="Teléfono"
                          value={addrPhone}
                          onChange={(e) => setAddrPhone(e.target.value)}
                          className="min-h-[40px] w-full rounded-lg border border-white/15 bg-[#080A0D] px-3 text-xs text-[#F8FAFC]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={savingAddr}
                        className="min-h-[44px] w-full rounded-xl bg-[#C8F135] px-3 text-xs font-bold text-[#080A0D] disabled:opacity-50"
                      >
                        {savingAddr ? 'Guardando…' : 'Guardar dirección'}
                      </button>
                    </form>
                  ) : (
                    <div className="mt-2.5 space-y-2">
                      {addresses.map((addr) => (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => setSelectedAddressId(addr.id)}
                          className={`w-full rounded-xl border p-3 text-left text-xs transition ${
                            selectedAddressId === addr.id
                              ? 'border-[#C8F135] bg-[#161C24] text-[#F8FAFC]'
                              : 'border-white/10 bg-[#080A0D] text-[#94A3B8]'
                          }`}
                        >
                          <p className="font-bold text-[#F8FAFC]">
                            {addr.label} · {addr.city}
                          </p>
                          <p className="mt-0.5">{addr.streetLine1}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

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
              {!authUser && allItemsHaveUuid && (
                <div className="rounded-2xl border border-[#C8F135]/40 bg-[#C8F135]/10 p-4 text-xs">
                  <div className="flex items-start gap-2.5">
                    <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#C8F135]" />
                    <div>
                      <p className="font-bold text-[#F8FAFC]">
                        Inicia sesión para confirmar tu orden
                      </p>
                      <p className="mt-1 text-[#CBD5E1]">
                        Necesitamos tu cuenta para reservar inventario real y guardar el
                        seguimiento de tu pedido.
                      </p>
                      <button
                        type="button"
                        onClick={() => onRequireAuth?.()}
                        className="mt-3 min-h-[44px] rounded-xl bg-[#C8F135] px-4 py-2 text-xs font-bold text-[#080A0D]"
                      >
                        Iniciar sesión / Crear cuenta
                      </button>
                    </div>
                  </div>
                </div>
              )}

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
                      {totals.hasMotorcycle ? 'Total a pagar / separar' : 'Total estimado'}
                    </dt>
                    <dd className="tabular-nums text-[#C8F135]">
                      {formatCop(totals.payableNowCop)}
                    </dd>
                  </div>
                </dl>
              </div>

              {orderError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-[#C8F135]/40 bg-[#11151B] p-3 text-xs text-[#C8F135]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{orderError}</span>
                </div>
              )}

              <div className="flex items-start gap-2.5 rounded-2xl border border-white/10 bg-[#11151B] p-3.5 text-xs text-[#8B95A5]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#C8F135]" />
                <span>
                  El servidor recalcula impuestos y envío atómicamente antes de generar la
                  referencia Wompi.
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
                  disabled={submittingOrder}
                  onClick={() => void handleConfirmOrder()}
                  data-ux-target="drawer-confirm"
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#C8F135] px-4 py-2.5 text-sm font-bold text-[#080A0D] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>
                    {submittingOrder
                      ? 'Creando orden…'
                      : !authUser && allItemsHaveUuid
                        ? 'Ingresar para confirmar'
                        : 'Confirmar orden'}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
