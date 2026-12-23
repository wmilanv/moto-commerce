'use client';

import React, { useEffect, useId, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bike,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Gauge,
  MapPin,
  MessageCircle,
  ShieldCheck,
  ShoppingBag,
  Wrench,
  X,
} from 'lucide-react';
import { buildWhatsAppProductUrl } from '../lib/whatsapp';
import { CatalogItem } from './GarageBarAndCatalog';
import { OptimizedImage } from './OptimizedImage';

export interface ProductDetailModalProps {
  item: CatalogItem | null;
  isCompatible: boolean;
  onClose: () => void;
  onPrimaryAction: (item: CatalogItem) => void;
  onCopyCode: (code: string, label: string) => void;
  formatCop: (value: number) => string;
}

const SPEC_LABELS: Record<string, string> = {
  engine: 'Motor',
  displacement: 'Cilindraje',
  fuelSystem: 'Alimentación',
  brakes: 'Frenos / Seguridad',
  tankCapacity: 'Capacidad de tanque',
};

export function ProductDetailModal({
  item,
  isCompatible,
  onClose,
  onPrimaryAction,
  onCopyCode,
  formatCop,
}: ProductDetailModalProps) {
  const titleId = useId();
  const [copiedKey, setCopiedKey] = useState<'sku' | 'oem' | null>(null);

  useEffect(() => {
    if (!item) {
      setCopiedKey(null);
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const isMotorcycle = item.kind === 'MOTORCYCLE';
  const outOfStock = item.stock <= 0;
  const specEntries = Object.entries(item.technicalSpecs ?? {}).filter(
    ([, value]) => typeof value === 'string' && value.trim().length > 0,
  );

  const handleCopy = async (value: string, key: 'sku' | 'oem', label: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Aún notificar feedback si el portapapeles está restringido en el navegador.
    }
    setCopiedKey(key);
    onCopyCode(value, label);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/80 backdrop-blur-sm"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#0E1218] text-[#F8FAFC] shadow-2xl"
      >
        <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden bg-[#080A0D]">
          <OptimizedImage
            src={item.imageUrl}
            alt={item.imageAlt || item.name}
            kind={item.kind}
            sizes="(max-width: 768px) 100vw, 672px"
            className="h-full w-full"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0E1218] via-transparent to-black/50" />

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ficha técnica"
            data-ux-target="detail-modal-close"
            className="absolute right-4 top-4 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/20 bg-[#080A0D]/80 text-[#F8FAFC] backdrop-blur-sm transition hover:border-[#C8F135] hover:text-[#C8F135] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="absolute bottom-3 left-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#080A0D]/85 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#F8FAFC]">
              {isMotorcycle ? (
                <>
                  <Bike className="h-3.5 w-3.5 text-[#C8F135]" />
                  {item.motoYear ? <span className="tabular-nums">{item.motoYear}</span> : 'Moto'}
                </>
              ) : (
                <>
                  <Wrench className="h-3.5 w-3.5 text-[#C8F135]" />
                  {item.origin ?? 'Repuesto'}
                </>
              )}
            </span>

            {isMotorcycle ? (
              <span className="rounded-lg bg-[#C8F135] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#080A0D]">
                {item.condition === 'USED' ? 'USADA' : 'NUEVA'}
              </span>
            ) : isCompatible ? (
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#C8F135] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#080A0D]">
                <CheckCircle2 className="h-3 w-3" />
                Compatible
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
            {item.brandName && (
              <span className="font-semibold uppercase tracking-[0.12em] text-[#C8F135]">
                {item.brandName}
              </span>
            )}
            {item.categoryName && <span>· {item.categoryName}</span>}
          </div>

          <h2
            id={titleId}
            className="mt-1.5 font-display text-2xl font-bold leading-tight text-[#F8FAFC]"
          >
            {item.name}
          </h2>

          {/* Códigos SKU y OEM copiables */}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleCopy(item.sku, 'sku', 'SKU')}
              data-ux-target="detail-copy-sku"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-[#11151B] px-3 py-2 text-xs text-[#CBD5E1] transition hover:border-[#C8F135] hover:text-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
            >
              <span className="text-[#8B95A5]">SKU</span>
              <span className="font-bold tabular-nums">{item.sku}</span>
              {copiedKey === 'sku' ? (
                <Check className="h-3.5 w-3.5 text-[#C8F135]" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#8B95A5]" />
              )}
            </button>

            {item.oemCode && (
              <button
                type="button"
                onClick={() => void handleCopy(item.oemCode!, 'oem', 'OEM')}
                data-ux-target="detail-copy-oem"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#C8F135]/40 bg-[#C8F135]/10 px-3 py-2 text-xs text-[#F8FAFC] transition hover:bg-[#C8F135]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
              >
                <span className="text-[#C8F135]">OEM</span>
                <span className="font-bold tabular-nums">{item.oemCode}</span>
                {copiedKey === 'oem' ? (
                  <Check className="h-3.5 w-3.5 text-[#C8F135]" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[#C8F135]" />
                )}
              </button>
            )}

            <a
              href={buildWhatsAppProductUrl(item)}
              target="_blank"
              rel="noopener noreferrer"
              data-ux-target="detail-whatsapp"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#11151B] px-3 py-2 text-xs font-semibold text-[#CBD5E1] transition hover:border-[#C8F135] hover:text-[#C8F135]"
            >
              <MessageCircle className="h-3.5 w-3.5 text-[#C8F135]" />
              <span>WhatsApp</span>
            </a>

            {item.slug && (
              <Link
                href={`/producto/${encodeURIComponent(item.slug)}`}
                onClick={onClose}
                data-ux-target="detail-seo-link"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#11151B] px-3 py-2 text-xs font-semibold text-[#CBD5E1] transition hover:border-[#C8F135] hover:text-[#C8F135]"
              >
                <ExternalLink className="h-3.5 w-3.5 text-[#C8F135]" />
                <span>Ver página</span>
              </Link>
            )}
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[#CBD5E1]">
            {item.description || item.specsSummary}
          </p>

          {/* Ficha técnica para motos */}
          {isMotorcycle && (
            <div className="mt-5 rounded-2xl border border-white/10 bg-[#11151B] p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C8F135]">
                Ficha técnica
              </p>
              <dl className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                {specEntries.map(([key, value]) => (
                  <div key={key} className="rounded-xl bg-[#080A0D] px-3 py-2.5">
                    <dt className="text-[#8B95A5]">{SPEC_LABELS[key] ?? key}</dt>
                    <dd className="mt-0.5 font-semibold text-[#F8FAFC]">{String(value)}</dd>
                  </div>
                ))}
                {typeof item.mileage === 'number' && (
                  <div className="rounded-xl bg-[#080A0D] px-3 py-2.5">
                    <dt className="inline-flex items-center gap-1 text-[#8B95A5]">
                      <Gauge className="h-3.5 w-3.5 text-[#C8F135]" /> Kilometraje
                    </dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-[#F8FAFC]">
                      {item.mileage === 0
                        ? '0 km de entrega'
                        : `${item.mileage.toLocaleString('es-CO')} km`}
                    </dd>
                  </div>
                )}
                {item.cityLocation && (
                  <div className="rounded-xl bg-[#080A0D] px-3 py-2.5">
                    <dt className="inline-flex items-center gap-1 text-[#8B95A5]">
                      <MapPin className="h-3.5 w-3.5 text-[#C8F135]" /> Ubicación
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[#F8FAFC]">
                      {item.cityLocation}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          )}

          {/* Lista de compatibilidades para repuestos */}
          {!isMotorcycle && item.compatibleModels.length > 0 && (
            <div className="mt-5 rounded-2xl border border-white/10 bg-[#11151B] p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C8F135]">
                Modelos y años compatibles verificados
              </p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {item.compatibleModels.map((modelLabel) => (
                  <li
                    key={modelLabel}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#080A0D] px-3 py-1.5 text-xs font-medium text-[#CBD5E1]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#C8F135]" />
                    <span>{modelLabel}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-white/10 bg-[#11151B] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-2xl font-bold tabular-nums text-[#C8F135]">
                {formatCop(item.priceCop)}
              </span>
              {item.compareAtPriceCop && item.compareAtPriceCop > item.priceCop && (
                <span className="text-xs tabular-nums text-[#647080] line-through">
                  {formatCop(item.compareAtPriceCop)}
                </span>
              )}
            </div>
            <p className="text-xs text-[#8B95A5]">
              {outOfStock ? 'Agotado' : `Stock: ${item.stock} und.`}
              {isMotorcycle && item.minBookingAmountCop
                ? ` · Abono desde ${formatCop(item.minBookingAmountCop)}`
                : ''}
            </p>
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => {
              onPrimaryAction(item);
              onClose();
            }}
            data-ux-target="detail-primary-action"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#C8F135] px-6 py-2.5 text-sm font-bold text-[#080A0D] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
          >
            {isMotorcycle ? (
              <>
                <ShieldCheck className="h-4 w-4" />
                <span>Separar moto</span>
                <ArrowRight className="h-4 w-4" />
              </>
            ) : (
              <>
                <ShoppingBag className="h-4 w-4" />
                <span>Añadir al carrito</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
