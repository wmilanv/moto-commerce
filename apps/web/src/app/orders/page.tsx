'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ChevronDown,
  PackageCheck,
  RefreshCw,
  Truck,
  User,
} from 'lucide-react';
import { AuthModal, AuthUserSummary } from '@/components/AuthModal';
import { apiClient, restoreSession } from '@/lib/api-client';

interface OrderItemSummary {
  id: string;
  productName: string;
  productSku: string;
  quantity: number;
  unitPrice: string | number;
  subtotal: string | number;
}

interface OrderRecord {
  id: string;
  orderNumber: string;
  orderType: string;
  status: string;
  totalAmount: string | number;
  paidAmount: string | number;
  shippingCarrier?: string | null;
  trackingNumber?: string | null;
  createdAt: string;
  items: OrderItemSummary[];
}

function formatCop(value: string | number): string {
  return Number(value).toLocaleString('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  });
}

const STATUS_STYLE: Record<string, string> = {
  PAID: 'bg-[#C8F135] text-[#080A0D]',
  PARTIALLY_PAID: 'bg-[#C8F135]/20 text-[#C8F135]',
  PENDING_PAYMENT: 'bg-white/10 text-[#CBD5E1]',
  PROCESSING: 'bg-sky-500/20 text-sky-300',
  SHIPPED: 'bg-sky-500/20 text-sky-300',
  READY_FOR_PICKUP: 'bg-[#C8F135]/25 text-[#C8F135]',
  DELIVERED: 'bg-[#C8F135] text-[#080A0D]',
  CANCELLED: 'bg-rose-500/20 text-rose-300',
};

export default function OrdersPage() {
  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const { data } = await apiClient.get<OrderRecord[]>('/orders');
      setOrders(Array.isArray(data) ? data : []);
    } catch {
      setErrorMsg('No fue posible cargar tus pedidos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    restoreSession().then((session) => {
      if (session?.user) {
        setUser(session.user);
        loadOrders();
      } else {
        setLoading(false);
      }
    });
  }, [loadOrders]);

  const handleToggleDetail = async (orderId: string) => {
    if (expandedId === orderId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(orderId);
    try {
      const { data } = await apiClient.get<OrderRecord>(`/orders/${orderId}`);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...data } : o)));
    } catch {
      // Conservar resumen si el detalle puntual falla.
    }
  };

  return (
    <main className="min-h-screen bg-[#080A0D] text-[#F8FAFC]">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-[#11151B] px-4 py-2 text-xs font-semibold text-[#F8FAFC] transition hover:border-[#C8F135] hover:text-[#C8F135]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Volver a la vitrina</span>
          </Link>

          <div className="flex items-center gap-2">
            {user && (
              <button
                type="button"
                onClick={() => void loadOrders()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#11151B] px-3.5 py-2 text-xs font-semibold text-[#CBD5E1] hover:border-[#C8F135] hover:text-[#C8F135]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Actualizar</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C8F135] px-4 py-2 text-xs font-bold text-[#080A0D]"
            >
              <User className="h-4 w-4" />
              <span>{user ? user.fullName.split(' ')[0] : 'Ingresar'}</span>
            </button>
          </div>
        </div>

        <div className="mt-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C8F135]">
            Seguimiento
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold">
            Mis pedidos y separaciones
          </h1>
        </div>

        {loading ? (
          <div className="mt-8 rounded-2xl border border-white/10 bg-[#11151B] p-8 text-center text-sm text-[#8B95A5]">
            Cargando órdenes…
          </div>
        ) : !user ? (
          <div className="mt-8 rounded-3xl border border-white/10 bg-[#11151B] p-8 text-center">
            <PackageCheck className="mx-auto h-10 w-10 text-[#C8F135]" />
            <h2 className="mt-3 font-display text-xl font-bold">
              Inicia sesión para ver tus órdenes
            </h2>
            <p className="mt-1.5 text-sm text-[#8B95A5]">
              Consulta el estado de tus compras, abonos de motocicletas y guías de envío.
            </p>
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#C8F135] px-6 py-2.5 text-sm font-bold text-[#080A0D]"
            >
              Iniciar sesión / Crear cuenta
            </button>
          </div>
        ) : errorMsg ? (
          <div className="mt-8 rounded-2xl border border-[#C8F135]/40 bg-[#11151B] p-6 text-sm text-[#C8F135]">
            {errorMsg}
          </div>
        ) : orders.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-dashed border-white/15 bg-[#11151B] p-8 text-center">
            <h2 className="font-display text-xl font-bold">Aún no tienes órdenes</h2>
            <p className="mt-1.5 text-sm text-[#8B95A5]">
              Explora repuestos compatibles o separa una moto desde la vitrina principal.
            </p>
            <Link
              href="/#catalogo"
              className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#C8F135] px-6 py-2.5 text-sm font-bold text-[#080A0D]"
            >
              Ir al catálogo
            </Link>
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            {orders.map((order) => {
              const isOpen = expandedId === order.id;
              return (
                <article
                  key={order.id}
                  className="overflow-hidden rounded-2xl border border-white/10 bg-[#11151B]"
                >
                  <button
                    type="button"
                    onClick={() => void handleToggleDetail(order.id)}
                    className="flex w-full flex-col gap-3 p-5 text-left sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-[#F8FAFC]">
                          {order.orderNumber}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.08em] ${
                            STATUS_STYLE[order.status] ?? 'bg-white/10 text-[#CBD5E1]'
                          }`}
                        >
                          {order.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#8B95A5]">
                        {new Date(order.createdAt).toLocaleDateString('es-CO', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}{' '}
                        · {order.items.length} ítem(s)
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="text-sm font-bold tabular-nums text-[#C8F135]">
                          {formatCop(order.totalAmount)}
                        </p>
                        <p className="text-[11px] tabular-nums text-[#8B95A5]">
                          Pagado: {formatCop(order.paidAmount)}
                        </p>
                      </div>
                      <ChevronDown
                        className={`h-4 w-4 text-[#C8F135] transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-white/10 bg-[#0B0E13] px-5 py-4 text-xs">
                      {(order.shippingCarrier || order.trackingNumber) && (
                        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#11151B] px-3.5 py-2.5 text-[#CBD5E1]">
                          <Truck className="h-4 w-4 text-[#C8F135]" />
                          <span>{order.shippingCarrier || 'Entrega coordinada'}</span>
                          {order.trackingNumber && (
                            <span className="font-mono font-bold text-[#C8F135]">
                              Guía: {order.trackingNumber}
                            </span>
                          )}
                        </div>
                      )}

                      <ul className="space-y-2">
                        {order.items.map((item) => (
                          <li
                            key={item.id}
                            className="flex items-center justify-between gap-3 border-b border-white/5 pb-2 last:border-b-0 last:pb-0"
                          >
                            <span className="text-[#CBD5E1]">
                              <strong className="tabular-nums text-[#F8FAFC]">
                                {item.quantity}×
                              </strong>{' '}
                              {item.productName}{' '}
                              <span className="font-mono text-[#8B95A5]">
                                ({item.productSku})
                              </span>
                            </span>
                            <span className="font-semibold tabular-nums text-[#F8FAFC]">
                              {formatCop(item.subtotal)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      <AuthModal
        open={authOpen}
        user={user}
        onClose={() => setAuthOpen(false)}
        onAuthChange={(nextUser) => {
          setUser(nextUser);
          if (nextUser) {
            void loadOrders();
          } else {
            setOrders([]);
          }
        }}
        onNotify={(msg) => {
          setToast(msg);
          window.setTimeout(() => setToast(null), 2600);
        }}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-xl border border-[#C8F135]/40 bg-[#11151B] px-4 py-2.5 text-xs font-semibold text-[#F8FAFC]"
        >
          {toast}
        </div>
      )}
    </main>
  );
}
