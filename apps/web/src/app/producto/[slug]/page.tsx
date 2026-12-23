import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  Bike,
  CheckCircle2,
  Gauge,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { OptimizedImage } from '@/components/OptimizedImage';
import { buildWhatsAppProductUrl } from '@/lib/whatsapp';

interface ProductDetailRecord {
  id: string;
  slug: string;
  sku: string;
  oemCode?: string | null;
  name: string;
  description: string;
  type: 'MOTORCYCLE' | 'SPARE_PART' | 'ACCESSORY';
  condition?: 'NEW' | 'USED' | 'REFURBISHED' | null;
  price: string | number;
  compareAtPrice?: string | number | null;
  stock: number;
  partOrigin?: 'OEM' | 'AFTERMARKET' | 'PERFORMANCE' | null;
  motoYear?: number | null;
  mileage?: number | null;
  cityLocation?: string | null;
  technicalSpecs?: Record<string, unknown> | null;
  minBookingAmount?: string | number | null;
  brand?: { name: string } | null;
  category?: { name: string } | null;
  images?: Array<{ url: string; altText?: string | null; isPrimary?: boolean }>;
  compatibilities?: Array<{
    yearFrom: number;
    yearTo?: number | null;
    technicalNote?: string | null;
    motorcycleModel?: { name: string; displacement?: number } | null;
  }>;
}

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1'
).replace(/\/+$/, '');

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3001'
).replace(/\/+$/, '');

const SPEC_LABELS: Record<string, string> = {
  engine: 'Motor',
  displacement: 'Cilindraje',
  fuelSystem: 'Alimentación',
  brakes: 'Frenos / Seguridad',
  tankCapacity: 'Capacidad de tanque',
};

function formatCop(value: number): string {
  return value.toLocaleString('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  });
}

async function fetchProductBySlug(slug: string): Promise<ProductDetailRecord | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(
        `${API_BASE}/catalog/products/${encodeURIComponent(slug)}`,
        {
          next: { revalidate: 60 },
          signal: controller.signal,
        },
      );
      if (!res.ok) return null;
      return (await res.json()) as ProductDetailRecord;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await fetchProductBySlug(slug);
  if (!product) {
    return {
      title: 'Producto no encontrado | MotoCommerce',
    };
  }

  const primaryImg =
    product.images?.find((img) => img.isPrimary)?.url ?? product.images?.[0]?.url;

  return {
    title: `${product.name} | MotoCommerce`,
    description: product.description.slice(0, 160),
    openGraph: {
      title: product.name,
      description: product.description.slice(0, 160),
      url: `${SITE_URL}/producto/${product.slug}`,
      images: primaryImg ? [{ url: primaryImg, alt: product.name }] : undefined,
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await fetchProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const isMotorcycle = product.type === 'MOTORCYCLE';
  const priceCop = Number(product.price);
  const compareAtCop =
    product.compareAtPrice != null ? Number(product.compareAtPrice) : null;
  const minBookingCop =
    product.minBookingAmount != null ? Number(product.minBookingAmount) : null;
  const primaryImage =
    product.images?.find((img) => img.isPrimary) ?? product.images?.[0];
  const specEntries = Object.entries(product.technicalSpecs ?? {}).filter(
    ([, v]) => typeof v === 'string' && v.trim().length > 0,
  );

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    sku: product.sku,
    description: product.description,
    brand: product.brand?.name
      ? { '@type': 'Brand', name: product.brand.name }
      : undefined,
    image: primaryImage?.url ? `${SITE_URL}${primaryImage.url}` : undefined,
    offers: {
      '@type': 'Offer',
      priceCurrency: 'COP',
      price: priceCop,
      availability:
        product.stock > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
    },
  };

  const whatsappUrl = buildWhatsAppProductUrl({
    name: product.name,
    sku: product.sku,
    oemCode: product.oemCode ?? undefined,
    kind: product.type,
    priceCop,
  });

  return (
    <main className="min-h-screen bg-[#080A0D] text-[#F8FAFC]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <Link
          href="/#catalogo"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-[#11151B] px-4 py-2 text-xs font-semibold text-[#F8FAFC] transition hover:border-[#C8F135] hover:text-[#C8F135]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Volver a la vitrina</span>
        </Link>

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#11151B] lg:col-span-6">
            <div className="relative aspect-[4/3] w-full bg-[#080A0D]">
              <OptimizedImage
                src={primaryImage?.url}
                alt={primaryImage?.altText || product.name}
                kind={product.type}
                sizes="(max-width: 1024px) 100vw, 512px"
                priority
                className="h-full w-full"
              />
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-white/10 bg-[#11151B] p-6 lg:col-span-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8F135] px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#080A0D]">
                  {isMotorcycle ? (
                    <>
                      <Bike className="h-3.5 w-3.5" />
                      {product.condition === 'USED' ? 'MOTO USADA' : 'MOTO NUEVA'}
                    </>
                  ) : (
                    <>
                      <Wrench className="h-3.5 w-3.5" />
                      {product.partOrigin ?? 'REPUESTO'}
                    </>
                  )}
                </span>
                {product.brand?.name && (
                  <span className="font-semibold uppercase tracking-[0.12em] text-[#94A3B8]">
                    {product.brand.name}
                  </span>
                )}
                {product.category?.name && (
                  <span className="text-[#8B95A5]">· {product.category.name}</span>
                )}
              </div>

              <h1 className="mt-3 font-display text-2xl font-bold leading-tight text-[#F8FAFC] sm:text-3xl">
                {product.name}
              </h1>

              <p className="mt-2 font-mono text-xs text-[#94A3B8]">
                SKU: <span className="text-[#F8FAFC]">{product.sku}</span>
                {product.oemCode && (
                  <>
                    {' '}
                    · OEM: <span className="text-[#C8F135]">{product.oemCode}</span>
                  </>
                )}
              </p>

              <p className="mt-4 text-sm leading-relaxed text-[#CBD5E1]">
                {product.description}
              </p>

              <div className="mt-5 flex flex-wrap items-baseline gap-2.5">
                <span className="font-display text-3xl font-bold tabular-nums text-[#C8F135]">
                  {formatCop(priceCop)}
                </span>
                {compareAtCop && compareAtCop > priceCop && (
                  <span className="text-sm tabular-nums text-[#647080] line-through">
                    {formatCop(compareAtCop)}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-[#8B95A5]">
                {product.stock > 0
                  ? `Disponible: ${product.stock} und.`
                  : 'Agotado temporalmente'}
                {isMotorcycle && minBookingCop
                  ? ` · Sepárala desde ${formatCop(minBookingCop)}`
                  : ''}
              </p>
            </div>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#C8F135] px-5 py-2.5 text-sm font-bold text-[#080A0D] transition hover:brightness-105"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Consultar por WhatsApp</span>
              </a>
              <Link
                href="/#catalogo"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#080A0D] px-5 py-2.5 text-sm font-semibold text-[#F8FAFC] transition hover:border-[#C8F135] hover:text-[#C8F135]"
              >
                <ShieldCheck className="h-4 w-4 text-[#C8F135]" />
                <span>Comprar en vitrina</span>
              </Link>
            </div>
          </div>
        </div>

        {(specEntries.length > 0 || (product.compatibilities?.length ?? 0) > 0) && (
          <div className="mt-6 rounded-3xl border border-white/10 bg-[#11151B] p-6">
            {isMotorcycle ? (
              <>
                <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[#C8F135]">
                  Ficha técnica completa
                </h2>
                <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {specEntries.map(([k, v]) => (
                    <div key={k} className="rounded-xl bg-[#080A0D] p-3.5 text-xs">
                      <dt className="text-[#8B95A5]">{SPEC_LABELS[k] ?? k}</dt>
                      <dd className="mt-1 font-semibold text-[#F8FAFC]">{String(v)}</dd>
                    </div>
                  ))}
                  {typeof product.mileage === 'number' && (
                    <div className="rounded-xl bg-[#080A0D] p-3.5 text-xs">
                      <dt className="inline-flex items-center gap-1 text-[#8B95A5]">
                        <Gauge className="h-3.5 w-3.5 text-[#C8F135]" /> Kilometraje
                      </dt>
                      <dd className="mt-1 font-semibold tabular-nums text-[#F8FAFC]">
                        {product.mileage === 0
                          ? '0 km de entrega'
                          : `${product.mileage.toLocaleString('es-CO')} km`}
                      </dd>
                    </div>
                  )}
                  {product.cityLocation && (
                    <div className="rounded-xl bg-[#080A0D] p-3.5 text-xs">
                      <dt className="inline-flex items-center gap-1 text-[#8B95A5]">
                        <MapPin className="h-3.5 w-3.5 text-[#C8F135]" /> Ciudad
                      </dt>
                      <dd className="mt-1 font-semibold text-[#F8FAFC]">
                        {product.cityLocation}
                      </dd>
                    </div>
                  )}
                </dl>
              </>
            ) : (
              <>
                <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[#C8F135]">
                  Compatibilidad verificada
                </h2>
                <ul className="mt-4 flex flex-wrap gap-2.5">
                  {product.compatibilities?.map((comp, idx) => (
                    <li
                      key={`${comp.motorcycleModel?.name ?? idx}-${comp.yearFrom}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#080A0D] px-3.5 py-2 text-xs text-[#CBD5E1]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#C8F135]" />
                      <span>
                        {comp.motorcycleModel?.name ?? 'Modelo'} ({comp.yearFrom}
                        {comp.yearTo ? `-${comp.yearTo}` : '+'})
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
