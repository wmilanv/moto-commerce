'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowLeft,
  Box,
  FileSpreadsheet,
  PackageCheck,
  RefreshCw,
  ShieldAlert,
  Trash2,
  User,
} from 'lucide-react';
import { AuthModal, AuthUserSummary } from '@/components/AuthModal';
import { apiClient, restoreSession } from '@/lib/api-client';

type AdminTab = 'products' | 'orders' | 'csv' | 'metrics';

interface MetaOption {
  id: string;
  name: string;
}

interface AdminProduct {
  id: string;
  sku: string;
  name: string;
  type: 'MOTORCYCLE' | 'SPARE_PART' | 'ACCESSORY';
  price: string | number;
  stock: number;
  isActive: boolean;
  brand?: { name: string };
  category?: { name: string };
}

interface AdminOrder {
  id: string;
  orderNumber: string;
  status: string;
  totalAmount: string | number;
  paidAmount: string | number;
  shippingCarrier?: string | null;
  trackingNumber?: string | null;
  createdAt: string;
}

interface UxSummary {
  filterEvents: number;
  zeroResultQueries: number;
  cardImpressions: number;
  cartAdditions: number;
  motorcycleBookings: number;
  filterToEngagementRate: number;
  zeroResultQueryRate: number;
  cardToConversionRate: number;
  mobileAudit: {
    hasHorizontalOverflow: boolean;
    undersizedTouchTargets: number;
    viewportWidth: number;
  } | null;
}

interface BatchStatus {
  id: string;
  status: string;
  mode?: string;
  totalRows: number;
  successRows?: number;
  failedRows?: number;
  errorLog?: unknown;
}

const ORDER_STATUSES = [
  'PENDING_PAYMENT',
  'PARTIALLY_PAID',
  'PAID',
  'PROCESSING',
  'SHIPPED',
  'READY_FOR_PICKUP',
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
];

function formatCop(value: string | number): string {
  return Number(value).toLocaleString('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  });
}

export default function AdminPage() {
  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [tab, setTab] = useState<AdminTab>('products');
  const [toast, setToast] = useState<string | null>(null);

  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [brands, setBrands] = useState<MetaOption[]>([]);
  const [categories, setCategories] = useState<MetaOption[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [metrics, setMetrics] = useState<UxSummary | null>(null);

  const [newSku, setNewSku] = useState('');
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newType, setNewType] = useState<'SPARE_PART' | 'MOTORCYCLE' | 'ACCESSORY'>('SPARE_PART');
  const [newPrice, setNewPrice] = useState('');
  const [newStock, setNewStock] = useState('1');
  const [newBrandId, setNewBrandId] = useState('');
  const [newCategoryId, setNewCategoryId] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('/images/catalog/part-pastillas-freno.jpg');

  const [csvText, setCsvText] = useState(
    'sku,brandName,modelName,yearFrom,yearTo,technicalNote\nREP-FRN-NS200-DEL,Bajaj,Pulsar NS 200,2014,,Aplica caliper delantero',
  );
  const [batchStatus, setBatchStatus] = useState<BatchStatus | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  }, []);

  const isStaff = user?.role === 'ADMIN' || user?.role === 'SELLER';

  const loadAll = useCallback(async () => {
    try {
      const [prodRes, metaRes, ordRes, metRes] = await Promise.all([
        apiClient.get<AdminProduct[]>('/catalog/products/admin'),
        apiClient.get<{ brands: MetaOption[]; categories: MetaOption[] }>('/catalog/meta'),
        apiClient.get<AdminOrder[]>('/orders'),
        apiClient.get<UxSummary>('/metrics/ux/summary'),
      ]);
      setProducts(Array.isArray(prodRes.data) ? prodRes.data : []);
      const b = metaRes.data?.brands ?? [];
      const c = metaRes.data?.categories ?? [];
      setBrands(b);
      setCategories(c);
      if (b[0] && !newBrandId) setNewBrandId(b[0].id);
      if (c[0] && !newCategoryId) setNewCategoryId(c[0].id);
      setOrders(Array.isArray(ordRes.data) ? ordRes.data : []);
      setMetrics(metRes.data ?? null);
    } catch {
      notify('Error cargando datos del panel administrativo.');
    }
  }, [newBrandId, newCategoryId, notify]);

  useEffect(() => {
    restoreSession().then((session) => {
      if (session?.user) {
        setUser(session.user);
      }
      setCheckingAuth(false);
    });
  }, []);

  useEffect(() => {
    if (isStaff) {
      void loadAll();
    }
  }, [isStaff, loadAll]);

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/catalog/products', {
        sku: newSku.trim(),
        name: newName.trim(),
        description: newDesc.trim(),
        type: newType,
        price: Number(newPrice),
        stock: Number(newStock),
        brandId: newBrandId,
        categoryId: newCategoryId,
        imageUrl: newImageUrl.trim() || undefined,
      });
      setNewSku('');
      setNewName('');
      setNewDesc('');
      setNewPrice('');
      setNewStock('1');
      notify('Producto creado correctamente.');
      await loadAll();
    } catch {
      notify('No se pudo crear el producto. Revisa SKU y campos.');
    }
  };

  const handleAdjustStock = async (prod: AdminProduct, delta: number) => {
    const nextStock = Math.max(0, prod.stock + delta);
    try {
      await apiClient.patch(`/catalog/products/${prod.id}`, { stock: nextStock });
      setProducts((prev) =>
        prev.map((p) => (p.id === prod.id ? { ...p, stock: nextStock } : p)),
      );
      notify(`Stock actualizado (${prod.sku}: ${nextStock}).`);
    } catch {
      notify('Error actualizando stock.');
    }
  };

  const handleDeactivateProduct = async (id: string) => {
    try {
      await apiClient.delete(`/catalog/products/${id}`);
      setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, isActive: false } : p)));
      notify('Producto desactivado.');
    } catch {
      notify('Error desactivando producto.');
    }
  };

  const handleUpdateOrder = async (
    orderId: string,
    status: string,
    trackingNumber?: string,
  ) => {
    try {
      await apiClient.patch(`/orders/${orderId}/status`, {
        status,
        ...(trackingNumber !== undefined ? { trackingNumber } : {}),
      });
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, status, trackingNumber: trackingNumber ?? o.trackingNumber } : o,
        ),
      );
      notify(`Orden actualizada a ${status}.`);
    } catch {
      notify('Error actualizando la orden.');
    }
  };

  const handleReleaseExpired = async () => {
    try {
      const { data } = await apiClient.post<{ releasedCount: number }>(
        '/orders/admin/release-expired',
      );
      notify(`Reservas vencidas liberadas: ${data.releasedCount}`);
      await loadAll();
    } catch {
      notify('Solo ADMIN puede liberar reservas vencidas.');
    }
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      notify('Incluye encabezado y al menos una fila CSV.');
      return;
    }

    const rows = lines.slice(1).map((line) => {
      const [sku, brandName, modelName, yearFrom, yearTo, technicalNote] = line
        .split(',')
        .map((s) => s.trim());
      return {
        sku,
        brandName,
        modelName,
        yearFrom: Number(yearFrom),
        ...(yearTo ? { yearTo: Number(yearTo) } : {}),
        ...(technicalNote ? { technicalNote } : {}),
      };
    });

    try {
      const { data } = await apiClient.post<{
        batchId: string;
        status: string;
        totalRows: number;
        mode: string;
      }>('/compatibility/import', {
        fileName: `admin-import-${Date.now()}.csv`,
        rows,
      });

      setBatchStatus({
        id: data.batchId,
        status: data.status,
        totalRows: data.totalRows,
        mode: data.mode,
      });
      notify(`Lote encolado (${data.mode}). Consultando resultado…`);

      window.setTimeout(async () => {
        try {
          const poll = await apiClient.get<BatchStatus>(
            `/compatibility/import/${data.batchId}`,
          );
          setBatchStatus({ ...poll.data, mode: data.mode });
        } catch {
          // El usuario puede refrescar manualmente.
        }
      }, 1500);
    } catch {
      notify('Error enviando el lote CSV. Revisa el formato.');
    }
  };

  return (
    <main className="min-h-screen bg-[#080A0D] text-[#F8FAFC]">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-[#11151B] px-4 py-2 text-xs font-semibold text-[#F8FAFC] hover:border-[#C8F135] hover:text-[#C8F135]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Vitrina</span>
          </Link>

          <div className="flex items-center gap-2">
            {isStaff && (
              <button
                type="button"
                onClick={() => void loadAll()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#11151B] px-3.5 text-xs font-semibold text-[#CBD5E1] hover:border-[#C8F135]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Recargar</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C8F135] px-4 text-xs font-bold text-[#080A0D]"
            >
              <User className="h-4 w-4" />
              <span>{user ? user.fullName.split(' ')[0] : 'Ingresar'}</span>
            </button>
          </div>
        </div>

        <div className="mt-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C8F135]">
            Operaciones MotoCommerce
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold">Panel Administrativo</h1>
        </div>

        {checkingAuth ? (
          <div className="mt-8 rounded-2xl border border-white/10 bg-[#11151B] p-8 text-center text-sm text-[#8B95A5]">
            Verificando sesión…
          </div>
        ) : !user ? (
          <div className="mt-8 rounded-3xl border border-white/10 bg-[#11151B] p-8 text-center">
            <h2 className="font-display text-xl font-bold">Acceso restringido</h2>
            <p className="mt-1.5 text-sm text-[#8B95A5]">
              Inicia sesión con una cuenta ADMIN o SELLER para gestionar el catálogo.
            </p>
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="mt-5 min-h-[44px] rounded-xl bg-[#C8F135] px-6 text-sm font-bold text-[#080A0D]"
            >
              Iniciar sesión
            </button>
          </div>
        ) : !isStaff ? (
          <div className="mt-8 rounded-3xl border border-rose-500/30 bg-[#11151B] p-8 text-center">
            <ShieldAlert className="mx-auto h-10 w-10 text-rose-400" />
            <h2 className="mt-3 font-display text-xl font-bold">403 — Permisos insuficientes</h2>
            <p className="mt-1.5 text-sm text-[#8B95A5]">
              Tu cuenta tiene rol <strong>{user.role}</strong>. Este panel requiere rol ADMIN o SELLER.
            </p>
          </div>
        ) : (
          <>
            <div className="mt-6 flex flex-wrap gap-2">
              {([
                ['products', 'Productos', Box],
                ['orders', 'Órdenes', PackageCheck],
                ['csv', 'Compatibilidades CSV', FileSpreadsheet],
                ['metrics', 'Analítica UX', Activity],
              ] as const).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-xs font-bold transition ${
                    tab === key
                      ? 'bg-[#C8F135] text-[#080A0D]'
                      : 'border border-white/15 bg-[#11151B] text-[#CBD5E1] hover:border-[#C8F135]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {tab === 'products' && (
              <div className="mt-6 space-y-6">
                <form
                  onSubmit={handleCreateProduct}
                  className="rounded-3xl border border-white/10 bg-[#11151B] p-5"
                >
                  <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-[#C8F135]">
                    Crear producto
                  </h2>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <input
                      required
                      placeholder="SKU"
                      value={newSku}
                      onChange={(e) => setNewSku(e.target.value)}
                      className="min-h-[42px] rounded-xl border border-white/15 bg-[#080A0D] px-3 text-xs text-[#F8FAFC]"
                    />
                    <input
                      required
                      placeholder="Nombre"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      className="min-h-[42px] rounded-xl border border-white/15 bg-[#080A0D] px-3 text-xs text-[#F8FAFC]"
                    />
                    <select
                      value={newType}
                      onChange={(e) =>
                        setNewType(e.target.value as 'SPARE_PART' | 'MOTORCYCLE' | 'ACCESSORY')
                      }
                      className="min-h-[42px] rounded-xl border border-white/15 bg-[#080A0D] px-3 text-xs text-[#F8FAFC]"
                    >
                      <option value="SPARE_PART">Repuesto</option>
                      <option value="MOTORCYCLE">Motocicleta</option>
                      <option value="ACCESSORY">Accesorio</option>
                    </select>
                    <input
                      required
                      type="number"
                      min="1"
                      placeholder="Precio COP"
                      value={newPrice}
                      onChange={(e) => setNewPrice(e.target.value)}
                      className="min-h-[42px] rounded-xl border border-white/15 bg-[#080A0D] px-3 text-xs text-[#F8FAFC]"
                    />
                    <input
                      required
                      type="number"
                      min="0"
                      placeholder="Stock"
                      value={newStock}
                      onChange={(e) => setNewStock(e.target.value)}
                      className="min-h-[42px] rounded-xl border border-white/15 bg-[#080A0D] px-3 text-xs text-[#F8FAFC]"
                    />
                    <select
                      value={newBrandId}
                      onChange={(e) => setNewBrandId(e.target.value)}
                      className="min-h-[42px] rounded-xl border border-white/15 bg-[#080A0D] px-3 text-xs text-[#F8FAFC]"
                    >
                      {brands.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={newCategoryId}
                      onChange={(e) => setNewCategoryId(e.target.value)}
                      className="min-h-[42px] rounded-xl border border-white/15 bg-[#080A0D] px-3 text-xs text-[#F8FAFC]"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <input
                      placeholder="URL Imagen (/images/...)"
                      value={newImageUrl}
                      onChange={(e) => setNewImageUrl(e.target.value)}
                      className="min-h-[42px] rounded-xl border border-white/15 bg-[#080A0D] px-3 text-xs text-[#F8FAFC]"
                    />
                  </div>
                  <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                    <input
                      required
                      placeholder="Descripción técnica"
                      value={newDesc}
                      onChange={(e) => setNewDesc(e.target.value)}
                      className="min-h-[42px] flex-1 rounded-xl border border-white/15 bg-[#080A0D] px-3 text-xs text-[#F8FAFC]"
                    />
                    <button
                      type="submit"
                      className="min-h-[44px] rounded-xl bg-[#C8F135] px-5 text-xs font-bold text-[#080A0D]"
                    >
                      Guardar producto
                    </button>
                  </div>
                </form>

                <div className="overflow-x-auto rounded-3xl border border-white/10 bg-[#11151B]">
                  <table className="w-full min-w-[680px] text-left text-xs">
                    <thead className="border-b border-white/10 bg-[#0E1218] uppercase tracking-[0.08em] text-[#8B95A5]">
                      <tr>
                        <th className="px-4 py-3">SKU</th>
                        <th className="px-4 py-3">Producto</th>
                        <th className="px-4 py-3">Precio</th>
                        <th className="px-4 py-3">Stock</th>
                        <th className="px-4 py-3">Estado</th>
                        <th className="px-4 py-3">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {products.map((prod) => (
                        <tr key={prod.id} className="border-b border-white/5">
                          <td className="px-4 py-3 font-mono text-[#C8F135]">{prod.sku}</td>
                          <td className="px-4 py-3 font-semibold text-[#F8FAFC]">{prod.name}</td>
                          <td className="px-4 py-3 tabular-nums">{formatCop(prod.price)}</td>
                          <td className="px-4 py-3">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleAdjustStock(prod, -1)}
                                className="h-8 w-8 rounded-lg border border-white/15 bg-[#080A0D] font-bold"
                              >
                                -
                              </button>
                              <span className="min-w-[2rem] text-center font-bold tabular-nums">
                                {prod.stock}
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleAdjustStock(prod, 1)}
                                className="h-8 w-8 rounded-lg border border-white/15 bg-[#080A0D] font-bold"
                              >
                                +
                              </button>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                prod.isActive
                                  ? 'bg-[#C8F135]/20 text-[#C8F135]'
                                  : 'bg-white/10 text-[#8B95A5]'
                              }`}
                            >
                              {prod.isActive ? 'ACTIVO' : 'INACTIVO'}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {prod.isActive && (
                              <button
                                type="button"
                                onClick={() => void handleDeactivateProduct(prod.id)}
                                aria-label={`Desactivar ${prod.name}`}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/15 px-2.5 text-[#94A3B8] hover:border-rose-400 hover:text-rose-300"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Desactivar</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'orders' && (
              <div className="mt-6 space-y-4">
                {user.role === 'ADMIN' && (
                  <button
                    type="button"
                    onClick={() => void handleReleaseExpired()}
                    className="min-h-[44px] rounded-xl border border-[#C8F135]/40 bg-[#C8F135]/10 px-4 text-xs font-bold text-[#C8F135]"
                  >
                    Liberar stock de reservas vencidas (&gt;45 min)
                  </button>
                )}

                <div className="overflow-x-auto rounded-3xl border border-white/10 bg-[#11151B]">
                  <table className="w-full min-w-[680px] text-left text-xs">
                    <thead className="border-b border-white/10 bg-[#0E1218] uppercase tracking-[0.08em] text-[#8B95A5]">
                      <tr>
                        <th className="px-4 py-3">Orden</th>
                        <th className="px-4 py-3">Total</th>
                        <th className="px-4 py-3">Pagado</th>
                        <th className="px-4 py-3">Guía</th>
                        <th className="px-4 py-3">Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map((order) => (
                        <tr key={order.id} className="border-b border-white/5">
                          <td className="px-4 py-3 font-mono font-bold text-[#C8F135]">
                            {order.orderNumber}
                          </td>
                          <td className="px-4 py-3 tabular-nums">{formatCop(order.totalAmount)}</td>
                          <td className="px-4 py-3 tabular-nums">{formatCop(order.paidAmount)}</td>
                          <td className="px-4 py-3 font-mono text-[#94A3B8]">
                            {order.trackingNumber || '—'}
                          </td>
                          <td className="px-4 py-3">
                            <select
                              value={order.status}
                              onChange={(e) => void handleUpdateOrder(order.id, e.target.value)}
                              className="min-h-[36px] rounded-lg border border-white/15 bg-[#080A0D] px-2.5 text-xs text-[#F8FAFC]"
                            >
                              {ORDER_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'csv' && (
              <form
                onSubmit={handleImportCsv}
                className="mt-6 rounded-3xl border border-white/10 bg-[#11151B] p-6"
              >
                <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-[#C8F135]">
                  Carga masiva de compatibilidades (CSV)
                </h2>
                <p className="mt-1 text-xs text-[#8B95A5]">
                  Columnas: <code>sku,brandName,modelName,yearFrom,yearTo,technicalNote</code>
                </p>
                <textarea
                  rows={8}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  className="mt-3 w-full rounded-xl border border-white/15 bg-[#080A0D] p-3 font-mono text-xs text-[#F8FAFC]"
                />
                <button
                  type="submit"
                  className="mt-3 min-h-[44px] rounded-xl bg-[#C8F135] px-5 text-xs font-bold text-[#080A0D]"
                >
                  Procesar lote CSV
                </button>

                {batchStatus && (
                  <div className="mt-4 rounded-xl border border-white/10 bg-[#080A0D] p-4 text-xs">
                    <p>
                      Lote <code className="text-[#C8F135]">{batchStatus.id}</code> · Estado:{' '}
                      <strong>{batchStatus.status}</strong>{' '}
                      {batchStatus.mode ? `(${batchStatus.mode})` : ''}
                    </p>
                    <p className="mt-1 text-[#94A3B8]">
                      Total: {batchStatus.totalRows} · Exitosas: {batchStatus.successRows ?? '—'} ·
                      Fallidas: {batchStatus.failedRows ?? '—'}
                    </p>
                  </div>
                )}
              </form>
            )}

            {tab === 'metrics' && (
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-white/10 bg-[#11151B] p-5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#8B95A5]">
                    Filter-to-Engagement
                  </p>
                  <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#C8F135]">
                    {((metrics?.filterToEngagementRate ?? 0) * 100).toFixed(1)}%
                  </p>
                  <p className="mt-1 text-xs text-[#8B95A5]">
                    Filtros: {metrics?.filterEvents ?? 0}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#11151B] p-5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#8B95A5]">
                    Zero-Result Query
                  </p>
                  <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#C8F135]">
                    {((metrics?.zeroResultQueryRate ?? 0) * 100).toFixed(1)}%
                  </p>
                  <p className="mt-1 text-xs text-[#8B95A5]">
                    Sin resultados: {metrics?.zeroResultQueries ?? 0}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#11151B] p-5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#8B95A5]">
                    Card-to-Cart / Booking
                  </p>
                  <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#C8F135]">
                    {((metrics?.cardToConversionRate ?? 0) * 100).toFixed(1)}%
                  </p>
                  <p className="mt-1 text-xs text-[#8B95A5]">
                    Carrito: {metrics?.cartAdditions ?? 0} · Motos: {metrics?.motorcycleBookings ?? 0}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#11151B] p-5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#8B95A5]">
                    Mobile Ergonomics
                  </p>
                  <p className="mt-2 font-display text-xl font-bold text-[#F8FAFC]">
                    {metrics?.mobileAudit
                      ? metrics.mobileAudit.hasHorizontalOverflow
                        ? 'Revisar overflow'
                        : 'Sin desborde'
                      : 'Sin datos'}
                  </p>
                  <p className="mt-1 text-xs text-[#8B95A5]">
                    Objetivos &lt;44px: {metrics?.mobileAudit?.undersizedTouchTargets ?? '—'}
                  </p>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <AuthModal
        open={authOpen}
        user={user}
        onClose={() => setAuthOpen(false)}
        onAuthChange={setUser}
        onNotify={notify}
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
