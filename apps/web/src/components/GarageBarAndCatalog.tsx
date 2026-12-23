'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  AlertCircle,
  ArrowRight,
  Bike,
  CheckCircle2,
  ChevronDown,
  Gauge,
  MapPin,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Truck,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { apiClient, restoreSession } from '../lib/api-client';
import { observeMobileErgonomics, trackCatalogEvent } from '../lib/ux-metrics';
import { GarageEntry, useGarageStore } from '../stores/useGarageStore';
import { AuthModal, AuthUserSummary } from './AuthModal';
import { CartLineItem, CheckoutDrawer } from './CheckoutDrawer';
import { OptimizedImage } from './OptimizedImage';
import { ProductDetailModal } from './ProductDetailModal';

export interface GarageBike {
  id: string;
  motorcycleModelId?: string;
  brand: string;
  model: string;
  year: number;
  displacement: number;
}

export interface CatalogItem {
  id: string;
  slug?: string;
  kind: 'SPARE_PART' | 'MOTORCYCLE' | 'ACCESSORY';
  name: string;
  sku: string;
  oemCode?: string;
  origin?: 'OEM' | 'AFTERMARKET' | 'PERFORMANCE';
  condition?: 'NEW' | 'USED' | 'REFURBISHED';
  priceCop: number;
  compareAtPriceCop?: number;
  minBookingAmountCop?: number;
  stock: number;
  brandName?: string;
  categoryName?: string;
  description?: string;
  technicalSpecs?: Record<string, unknown>;
  imageUrl?: string;
  imageAlt?: string;
  displacementLabel?: string;
  brakesLabel?: string;
  mileage?: number;
  motoYear?: number;
  cityLocation?: string;
  compatibleModels: string[];
  compatibleModelIds?: string[];
  specsSummary: string;
}

export interface GarageBarAndCatalogProps {
  initialItems?: CatalogItem[];
}

type CatalogTypeTab = 'ALL' | 'SPARE_PART' | 'MOTORCYCLE';
type OriginFilter = 'ALL' | 'OEM' | 'AFTERMARKET' | 'PERFORMANCE';

interface ApiCatalogModel {
  id: string;
  name: string;
  slug: string;
  yearFrom: number;
  yearTo: number | null;
  displacement: number;
  brand: {
    id: string;
    name: string;
  };
}

interface ApiProductImageRecord {
  id?: string;
  url: string;
  altText?: string | null;
  isPrimary?: boolean;
}

interface ApiCompatibilityRecord {
  yearFrom?: number;
  yearTo?: number | null;
  technicalNote?: string | null;
  motorcycleModel?: {
    id?: string;
    name: string;
    displacement?: number;
  } | null;
}

interface ApiProductRecord {
  id: string;
  slug?: string | null;
  sku: string;
  oemCode?: string | null;
  name: string;
  description?: string | null;
  type: 'MOTORCYCLE' | 'SPARE_PART' | 'ACCESSORY';
  condition?: 'NEW' | 'USED' | 'REFURBISHED' | null;
  price: string | number;
  compareAtPrice?: string | number | null;
  stock: number;
  partOrigin?: 'OEM' | 'AFTERMARKET' | 'PERFORMANCE' | null;
  motoYear?: number | null;
  mileage?: number | null;
  color?: string | null;
  cityLocation?: string | null;
  technicalSpecs?: Record<string, unknown> | null;
  minBookingAmount?: string | number | null;
  brand?: { name: string; slug: string } | null;
  category?: { name: string; slug: string } | null;
  images?: ApiProductImageRecord[];
  compatibilities?: ApiCompatibilityRecord[];
}

interface CompatiblePartsResponse {
  data: ApiProductRecord[];
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const QUICK_GARAGE_FALLBACK: Array<Omit<GarageEntry, 'id'>> = [
  {
    motorcycleModelId: 'yamaha-fz-2-0',
    brandName: 'Yamaha',
    modelName: 'FZ 2.0',
    year: 2021,
    displacement: 149,
    isPrimary: true,
  },
  {
    motorcycleModelId: 'bajaj-pulsar-ns-200',
    brandName: 'Bajaj',
    modelName: 'Pulsar NS 200',
    year: 2023,
    displacement: 199,
    isPrimary: false,
  },
];

const DEMO_FALLBACK_CATALOG: CatalogItem[] = [
  {
    id: 'demo-nmax',
    kind: 'MOTORCYCLE',
    name: 'Yamaha NMAX 155 Connected 2026',
    sku: 'MOT-YM-NMAX-2026-01',
    condition: 'NEW',
    priceCop: 16100000,
    minBookingAmountCop: 750000,
    stock: 2,
    brandName: 'Yamaha',
    categoryName: 'Motos Nuevas',
    description:
      'Maxi-scooter premium con control de tracción TCS, frenos ABS doble canal y tablero conectado.',
    technicalSpecs: {
      engine: '4 tiempos, SOHC VVA, refrigerado por líquido',
      displacement: '155 cc',
      fuelSystem: 'Inyección electrónica (FI)',
      brakes: 'ABS doble canal + Control de Tracción',
      tankCapacity: '7.1 L',
    },
    imageUrl: '/images/catalog/moto-nmax-155.jpg',
    imageAlt: 'Scooter Yamaha NMAX 155 Connected 2026 en vitrina oscura',
    displacementLabel: '155 cc',
    brakesLabel: 'ABS doble canal + Control de Tracción',
    mileage: 0,
    motoYear: 2026,
    cityLocation: 'Bogotá',
    compatibleModels: [],
    specsSummary: '0 km · Modelo 2026 · 155 cc · ABS doble canal · Bogotá',
  },
  {
    id: 'demo-ns200',
    kind: 'MOTORCYCLE',
    name: 'Bajaj Pulsar NS 200 FI ABS 2026',
    sku: 'MOT-BJ-NS200-2026-01',
    condition: 'NEW',
    priceCop: 13490000,
    minBookingAmountCop: 600000,
    stock: 3,
    brandName: 'Bajaj',
    categoryName: 'Motos Nuevas',
    description:
      'Naked deportiva de alto torque con refrigeración líquida, inyección electrónica y ABS doble canal.',
    technicalSpecs: {
      engine: '4 tiempos, monocilíndrico DTS-i, refrigerado por líquido',
      displacement: '199 cc',
      fuelSystem: 'Inyección electrónica (FI)',
      brakes: 'ABS doble canal',
      tankCapacity: '12 L',
    },
    imageUrl: '/images/catalog/moto-pulsar-ns200.jpg',
    imageAlt: 'Motocicleta Bajaj Pulsar NS 200 FI ABS 2026 en estudio motorsport',
    displacementLabel: '199 cc',
    brakesLabel: 'ABS doble canal',
    mileage: 0,
    motoYear: 2026,
    cityLocation: 'Medellín',
    compatibleModels: [],
    specsSummary: '0 km · Modelo 2026 · 199 cc · ABS doble canal · Medellín',
  },
  {
    id: 'demo-fz20',
    kind: 'MOTORCYCLE',
    name: 'Yamaha FZ 2.0 ABS Modelo 2026',
    sku: 'MOT-YM-FZ20-2026-01',
    condition: 'NEW',
    priceCop: 11200000,
    minBookingAmountCop: 500000,
    stock: 4,
    brandName: 'Yamaha',
    categoryName: 'Motos Nuevas',
    description:
      'Motocicleta urbana ágil y económica con inyección electrónica y freno ABS delantero.',
    technicalSpecs: {
      engine: '4 tiempos, SOHC, refrigerado por aire',
      displacement: '149 cc',
      fuelSystem: 'Inyección electrónica (FI)',
      brakes: 'Disco delantero con ABS / Tambor trasero',
      tankCapacity: '12 L',
    },
    imageUrl: '/images/catalog/moto-yamaha-fz20.jpg',
    imageAlt: 'Motocicleta Yamaha FZ 2.0 ABS Modelo 2026 en estudio oscuro',
    displacementLabel: '149 cc',
    brakesLabel: 'Disco delantero con ABS / Tambor trasero',
    mileage: 0,
    motoYear: 2026,
    cityLocation: 'Bogotá',
    compatibleModels: [],
    specsSummary: '0 km · Modelo 2026 · 149 cc · ABS delantero · Bogotá',
  },
  {
    id: 'demo-kit',
    kind: 'SPARE_PART',
    name: 'Kit de Arrastre Reforzado Yamaha FZ 2.0 (Cadena 428H)',
    sku: 'REP-KDA-FZ20-428',
    oemCode: '3C1-F5437-00',
    origin: 'OEM',
    priceCop: 175000,
    compareAtPriceCop: 195000,
    stock: 18,
    brandName: 'Yamaha',
    categoryName: 'Kit de Arrastre',
    description:
      'Incluye piñón delantero, corona trasera y cadena reforzada de alta duración.',
    imageUrl: '/images/catalog/part-kit-arrastre.jpg',
    imageAlt: 'Kit de arrastre reforzado cadena 428H, piñón y corona de acero',
    compatibleModels: ['FZ 2.0 (2015-2025)'],
    specsSummary: 'Relación estándar para uso urbano y carretera.',
  },
  {
    id: 'demo-pastillas',
    kind: 'SPARE_PART',
    name: 'Pastillas de Freno Delanteras Pulsar NS 200',
    sku: 'REP-FRN-NS200-DEL',
    oemCode: 'JG131812',
    origin: 'OEM',
    priceCop: 64000,
    stock: 35,
    brandName: 'Bajaj',
    categoryName: 'Frenos',
    description:
      'Compuesto de fricción estable para frenadas exigentes en ciudad y carretera.',
    imageUrl: '/images/catalog/part-pastillas-freno.jpg',
    imageAlt: 'Pastillas de freno cerámicas junto a disco perforado',
    compatibleModels: ['Pulsar NS 200 (2014+)'],
    specsSummary: 'Aplica cáliper delantero original.',
  },
  {
    id: 'demo-bujia',
    kind: 'SPARE_PART',
    name: 'Bujía NGK Iridium IX CR9EIX',
    sku: 'REP-NGK-CR9EIX',
    oemCode: 'CR9EIX',
    origin: 'PERFORMANCE',
    priceCop: 78000,
    stock: 50,
    brandName: 'NGK',
    categoryName: 'Encendido y Bujías',
    description:
      'Electrodo central de iridio para encendido más estable y mejor respuesta del motor.',
    imageUrl: '/images/catalog/part-bujia-iridium.jpg',
    imageAlt: 'Bujía NGK Iridium IX de encendido de alto rendimiento',
    compatibleModels: ['Pulsar NS 200 (2014+)', 'FZ 2.0 (2015-2025)'],
    specsSummary: 'Recomendada para alta exigencia térmica.',
  },
  {
    id: 'demo-aceite',
    kind: 'SPARE_PART',
    name: 'Aceite Motul 5100 4T 10W-40 Semisintético 1L',
    sku: 'LUB-MOTUL-5100-10W40-1L',
    oemCode: '104073',
    origin: 'AFTERMARKET',
    priceCop: 56000,
    stock: 60,
    brandName: 'Motul',
    categoryName: 'Aceites y Lubricantes',
    description:
      'Lubricante semisintético con tecnología Ester para motores 4 tiempos y embrague húmedo.',
    imageUrl: '/images/catalog/part-aceite-motul.jpg',
    imageAlt: 'Lubricante semisintético 4T 10W-40 1L para motocicleta',
    compatibleModels: ['FZ 2.0 (2015-2025)', 'NKD 125 (2016+)'],
    specsSummary: 'Capacidad aproximada de cambio: 1.0 L a 1.1 L.',
  },
];

const TYPE_TABS: Array<{ value: CatalogTypeTab; label: string }> = [
  { value: 'ALL', label: 'Todo' },
  { value: 'SPARE_PART', label: 'Repuestos' },
  { value: 'MOTORCYCLE', label: 'Motos' },
];

const ORIGIN_FILTERS: Array<{ value: OriginFilter; label: string }> = [
  { value: 'ALL', label: 'Todos' },
  { value: 'OEM', label: 'OEM Original' },
  { value: 'AFTERMARKET', label: 'Aftermarket' },
  { value: 'PERFORMANCE', label: 'Performance' },
];

const HOW_IT_WORKS_STEPS = [
  {
    num: '01',
    title: 'Activa tu moto',
    desc: 'Elige tu modelo en Mi Garaje para filtrar compatibilidad por año y referencia.',
    icon: Bike,
  },
  {
    num: '02',
    title: 'Valida ajuste técnico',
    desc: 'Consulta piezas OEM, Aftermarket o Performance por SKU o código original.',
    icon: Search,
  },
  {
    num: '03',
    title: 'Añade o separa',
    desc: 'Arma tu carrito de repuestos o separa tu motocicleta con abono protegido.',
    icon: ShieldCheck,
  },
  {
    num: '04',
    title: 'Recibe o retira',
    desc: 'Despacho nacional certificado o alistamiento programado en sala.',
    icon: Truck,
  },
];

const ADVANTAGE_CARDS = [
  {
    title: 'Compatibilidad verificada',
    desc: 'Cruces exactos por modelo y rango de años para eliminar devoluciones por error de pieza.',
    icon: CheckCircle2,
  },
  {
    title: 'Calibración y soporte',
    desc: 'Notas técnicas de instalación y acompañamiento directo por asesores de taller.',
    icon: Wrench,
  },
  {
    title: 'Reserva atómica real',
    desc: 'Control de inventario transaccional para garantizar disponibilidad sin sobreventa.',
    icon: ShieldCheck,
  },
  {
    title: 'Financiación y separación',
    desc: 'Separa motocicletas nuevas o usadas desde un abono mínimo transparente.',
    icon: Sparkles,
  },
];

const FAQ_ITEMS = [
  {
    q: '¿Cómo aseguran que un repuesto le sirva exactamente a mi moto?',
    a: 'Cada repuesto está vinculado a modelos específicos y rangos de año (yearFrom / yearTo) validados en nuestra matriz técnica y códigos OEM.',
  },
  {
    q: '¿Cómo funciona la separación de motocicletas?',
    a: 'Puedes reservar una motocicleta disponible pagando un abono mínimo desde $500.000 COP. El stock se bloquea de inmediato y coordinas entrega en sala.',
  },
  {
    q: '¿Cuál es la diferencia entre OEM, Aftermarket y Performance?',
    a: 'OEM corresponde al fabricante original; Aftermarket ofrece reemplazos certificados de alta rotación; Performance prioriza compuestos deportivos como iridio o cerámica.',
  },
  {
    q: '¿Qué pasa si busco un código OEM que no aparece para mi moto?',
    a: 'Puedes desactivar el switch “Solo compatibles” o pulsar “Restablecer filtros” para inspeccionar todo el catálogo disponible.',
  },
];

function isUuid(value?: string | null): value is string {
  return Boolean(value && UUID_REGEX.test(value));
}

function mapGarageEntry(entry: GarageEntry): GarageBike {
  return {
    id: entry.id,
    motorcycleModelId: entry.motorcycleModelId,
    brand: entry.brandName,
    model: entry.modelName,
    year: entry.year,
    displacement: entry.displacement,
  };
}

function buildSpecsSummary(product: ApiProductRecord): string {
  if (product.type === 'MOTORCYCLE') {
    const specs = product.technicalSpecs ?? {};
    const kmLabel =
      product.mileage === 0
        ? '0 km'
        : typeof product.mileage === 'number'
          ? `${product.mileage.toLocaleString('es-CO')} km`
          : null;
    const yearLabel = product.motoYear ? `Modelo ${product.motoYear}` : null;
    const displacement =
      typeof specs.displacement === 'string' && specs.displacement.trim()
        ? specs.displacement.trim()
        : null;
    const brakes =
      typeof specs.brakes === 'string' && specs.brakes.trim()
        ? specs.brakes.trim()
        : null;
    const city = product.cityLocation?.trim() || null;

    const parts = [kmLabel, yearLabel, displacement, brakes, city].filter(Boolean);
    if (parts.length > 0) {
      return parts.join(' · ');
    }
  }

  const firstNote = product.compatibilities
    ?.find((c) => c.technicalNote)
    ?.technicalNote?.trim();
  const description = product.description?.trim();
  if (firstNote && description) {
    return `${firstNote} · ${description}`;
  }
  return firstNote || description || 'Compatibilidad verificada en ficha técnica.';
}

function mapApiProductToCatalogItem(product: ApiProductRecord): CatalogItem {
  const compatibilities = product.compatibilities ?? [];
  const compatibleModels = compatibilities
    .map((comp) => {
      const modelName = comp.motorcycleModel?.name;
      if (!modelName) return '';
      if (comp.yearFrom) {
        const range = comp.yearTo
          ? `${comp.yearFrom}-${comp.yearTo}`
          : `${comp.yearFrom}+`;
        return `${modelName} (${range})`;
      }
      return modelName;
    })
    .filter(Boolean);

  const compatibleModelIds = compatibilities
    .map((comp) => comp.motorcycleModel?.id)
    .filter((id): id is string => Boolean(id));

  const specs = product.technicalSpecs ?? {};
  const primaryImage = product.images?.find((img) => img.isPrimary) ?? product.images?.[0];

  return {
    id: product.id,
    slug: product.slug ?? undefined,
    kind: product.type,
    name: product.name,
    sku: product.sku,
    oemCode: product.oemCode ?? undefined,
    origin: product.partOrigin ?? undefined,
    condition: product.condition ?? undefined,
    priceCop: Number(product.price),
    compareAtPriceCop:
      product.compareAtPrice != null ? Number(product.compareAtPrice) : undefined,
    minBookingAmountCop:
      product.minBookingAmount != null ? Number(product.minBookingAmount) : undefined,
    stock: product.stock,
    brandName: product.brand?.name ?? undefined,
    categoryName: product.category?.name ?? undefined,
    description: product.description ?? undefined,
    technicalSpecs: product.technicalSpecs ?? undefined,
    imageUrl: primaryImage?.url ?? undefined,
    imageAlt: primaryImage?.altText ?? product.name,
    displacementLabel:
      typeof specs.displacement === 'string' ? specs.displacement.trim() : undefined,
    brakesLabel:
      typeof specs.brakes === 'string' ? specs.brakes.trim() : undefined,
    mileage: typeof product.mileage === 'number' ? product.mileage : undefined,
    motoYear: typeof product.motoYear === 'number' ? product.motoYear : undefined,
    cityLocation: product.cityLocation ?? undefined,
    compatibleModels,
    compatibleModelIds,
    specsSummary: buildSpecsSummary(product),
  };
}

function checkBikeCompatibility(item: CatalogItem, bike: GarageBike | null): boolean {
  if (!bike) return false;
  if (
    bike.motorcycleModelId &&
    item.compatibleModelIds?.includes(bike.motorcycleModelId)
  ) {
    return true;
  }
  const normalizedModel = bike.model.toLowerCase();
  return item.compatibleModels.some((modelLabel) =>
    modelLabel.toLowerCase().includes(normalizedModel),
  );
}

export function GarageBarAndCatalog(props?: GarageBarAndCatalogProps) {
  const initialItems = props?.initialItems;
  const searchInputId = useId();
  const catalogHeadingId = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);

  const {
    bikes: storeBikes,
    activeBikeId,
    onlyCompatible,
    setActiveBike,
    toggleOnlyCompatible,
    addBike,
  } = useGarageStore();

  const [hasHydrated, setHasHydrated] = useState(false);
  const [modelPresets, setModelPresets] =
    useState<Array<Omit<GarageEntry, 'id'>>>(QUICK_GARAGE_FALLBACK);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [typeTab, setTypeTab] = useState<CatalogTypeTab>('ALL');
  const [originFilter, setOriginFilter] = useState<OriginFilter>('ALL');

  const [items, setItems] = useState<CatalogItem[]>(initialItems ?? []);
  const [totalMatches, setTotalMatches] = useState<number>(
    initialItems?.length ?? 0,
  );
  const [isLoading, setIsLoading] = useState<boolean>(!initialItems);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeEndpoint, setActiveEndpoint] = useState<'featured' | 'compatible-parts'>(
    'featured',
  );
  const [reloadToken, setReloadToken] = useState(0);

  const [cartItems, setCartItems] = useState<CartLineItem[]>([]);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [selectedDetailItem, setSelectedDetailItem] = useState<CatalogItem | null>(null);
  const [authUser, setAuthUser] = useState<AuthUserSummary | null>(null);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showColdStartHint, setShowColdStartHint] = useState(false);
  const [usingDemoFallback, setUsingDemoFallback] = useState(false);

  const toastTimerRef = useRef<number | null>(null);
  const lastZeroResultSignatureRef = useRef<string | null>(null);

  const notify = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Aviso discreto si la API tarda más de 2.5 s (ej. cold start en Render Free).
  useEffect(() => {
    if (!isLoading) {
      setShowColdStartHint(false);
      return;
    }
    const timer = window.setTimeout(() => setShowColdStartHint(true), 2500);
    return () => window.clearTimeout(timer);
  }, [isLoading]);

  useEffect(() => {
    setHasHydrated(true);

    try {
      const saved = window.localStorage.getItem('motocommerce_cart_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setCartItems(parsed);
        }
      }
    } catch {
      // Ignorar carrito corrupto o almacenamiento bloqueado.
    }

    restoreSession().then((session) => {
      if (session?.user) {
        setAuthUser(session.user);
        useGarageStore.getState().syncWithServer().catch(() => {});
      }
    });
  }, []);

  useEffect(() => {
    if (!hasHydrated) return;
    try {
      window.localStorage.setItem('motocommerce_cart_v1', JSON.stringify(cartItems));
    } catch {
      // Ignorar errores de cuota.
    }
  }, [cartItems, hasHydrated]);

  useEffect(() => {
    return observeMobileErgonomics();
  }, []);

  // Animaciones GSAP de entrada y scroll respetando prefers-reduced-motion.
  useEffect(() => {
    if (typeof window === 'undefined' || !rootRef.current) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      gsap.from('.hero-anim', {
        y: 20,
        opacity: 0,
        duration: 0.65,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      gsap.utils.toArray<HTMLElement>('.scroll-reveal').forEach((section) => {
        gsap.from(section, {
          y: 18,
          opacity: 0.9,
          duration: 0.55,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: section,
            start: 'top 92%',
            once: true,
          },
        });
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  // Transición suave GSAP cuando cambian las tarjetas del catálogo.
  useEffect(() => {
    if (typeof window === 'undefined' || isLoading || items.length === 0 || !rootRef.current) {
      return;
    }
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.from('.catalog-card-anim', {
        y: 14,
        scale: 0.985,
        opacity: 0.75,
        duration: 0.38,
        stagger: 0.04,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
    }, rootRef);

    return () => ctx.revert();
  }, [items, isLoading]);

  // Cargar modelos reales con UUID desde GET /catalog/models para "Mi Garaje".
  useEffect(() => {
    if (!hasHydrated) return;
    const controller = new AbortController();

    apiClient
      .get<ApiCatalogModel[]>('/catalog/models', { signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data) || data.length === 0) return;

        const priorityOrder = ['yamaha-fz-2-0', 'bajaj-pulsar-ns-200', 'akt-nkd-125'];
        const sorted = [...data].sort((a, b) => {
          const ia = priorityOrder.indexOf(a.slug);
          const ib = priorityOrder.indexOf(b.slug);
          if (ia !== -1 && ib !== -1) return ia - ib;
          if (ia !== -1) return -1;
          if (ib !== -1) return 1;
          return 0;
        });

        const mappedPresets: Array<Omit<GarageEntry, 'id'>> = sorted.map(
          (model, index) => ({
            motorcycleModelId: model.id,
            brandName: model.brand.name,
            modelName: model.name,
            year: model.yearTo ?? model.yearFrom,
            displacement: model.displacement,
            isPrimary: index === 0,
          }),
        );
        setModelPresets(mappedPresets);
      })
      .catch(() => {
        // Conservar fallback local ordenado si no hay conexion.
      });

    return () => controller.abort();
  }, [hasHydrated]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const garageBikes = useMemo(() => {
    if (!hasHydrated) return [];
    return storeBikes.map(mapGarageEntry);
  }, [hasHydrated, storeBikes]);

  const activeBike = useMemo(() => {
    if (garageBikes.length === 0) return null;
    return garageBikes.find((b) => b.id === activeBikeId) ?? garageBikes[0];
  }, [garageBikes, activeBikeId]);

  const missingPresets = useMemo(() => {
    if (!hasHydrated) return [];
    return modelPresets.filter(
      (preset) =>
        !garageBikes.some(
          (b) =>
            b.brand.toLowerCase() === preset.brandName.toLowerCase() &&
            b.model.toLowerCase() === preset.modelName.toLowerCase(),
        ),
    );
  }, [hasHydrated, modelPresets, garageBikes]);

  const quickPresetButtons = useMemo(() => missingPresets.slice(0, 2), [missingPresets]);
  const extraPresetOptions = useMemo(() => missingPresets.slice(2), [missingPresets]);

  const formatCop = useCallback(
    (value: number) =>
      new Intl.NumberFormat('es-CO', {
        style: 'currency',
        currency: 'COP',
        maximumFractionDigits: 0,
      }).format(value),
    [],
  );

  // Carga reactiva del catálogo usando los endpoints reales del backend.
  useEffect(() => {
    if (!hasHydrated || usingDemoFallback) return;

    const controller = new AbortController();
    const hasSearch = debouncedQuery.length > 0;
    const hasOrigin = originFilter !== 'ALL' && typeTab !== 'MOTORCYCLE';
    const hasGarageFilter = Boolean(
      onlyCompatible && activeBike && typeTab !== 'MOTORCYCLE',
    );
    const shouldQueryCompatible =
      typeTab !== 'MOTORCYCLE' && (hasGarageFilter || hasSearch || hasOrigin);

    async function fetchCatalog() {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        if (shouldQueryCompatible) {
          setActiveEndpoint('compatible-parts');
          const params: Record<string, string | number> = {
            limit: 24,
          };

          if (hasSearch) {
            params.query = debouncedQuery;
          }
          if (hasOrigin) {
            params.partOrigin = originFilter;
          }
          if (hasGarageFilter && activeBike) {
            if (isUuid(activeBike.motorcycleModelId)) {
              params.modelId = activeBike.motorcycleModelId;
            }
            if (activeBike.year >= 1970 && activeBike.year <= 2028) {
              params.year = activeBike.year;
            }
          }

          const { data } = await apiClient.get<CompatiblePartsResponse>(
            '/catalog/compatible-parts',
            {
              params,
              signal: controller.signal,
            },
          );

          const rawProducts = Array.isArray(data?.data) ? data.data : [];
          let mapped = rawProducts.map(mapApiProductToCatalogItem);

          if (
            hasGarageFilter &&
            activeBike &&
            !isUuid(activeBike.motorcycleModelId)
          ) {
            mapped = mapped.filter(
              (item) =>
                item.kind === 'MOTORCYCLE' ||
                checkBikeCompatibility(item, activeBike),
            );
          }

          if (typeTab === 'SPARE_PART') {
            mapped = mapped.filter((item) => item.kind !== 'MOTORCYCLE');
          }

          setItems(mapped);
          setTotalMatches(
            hasGarageFilter && activeBike && !isUuid(activeBike.motorcycleModelId)
              ? mapped.length
              : (data?.meta?.total ?? mapped.length),
          );

          if (mapped.length === 0) {
            const signature = `${typeTab}|${activeBike?.id ?? 'none'}|${onlyCompatible}|${originFilter}|${debouncedQuery}`;
            if (lastZeroResultSignatureRef.current !== signature) {
              lastZeroResultSignatureRef.current = signature;
              trackCatalogEvent('zero_result_query', {
                query: debouncedQuery || null,
                typeTab,
                originFilter,
                onlyCompatible,
                activeBike: activeBike
                  ? `${activeBike.brand} ${activeBike.model}`
                  : null,
                endpoint: 'compatible-parts',
              });
            }
          } else {
            lastZeroResultSignatureRef.current = null;
            trackCatalogEvent('card_impression', {
              count: mapped.length,
              typeTab,
              endpoint: 'compatible-parts',
              activeBike: activeBike
                ? `${activeBike.brand} ${activeBike.model}`
                : null,
            });
          }
        } else {
          setActiveEndpoint('featured');
          const { data } = await apiClient.get<ApiProductRecord[]>(
            '/catalog/featured',
            {
              signal: controller.signal,
            },
          );

          const rawList = Array.isArray(data) ? data : [];
          let mapped = rawList.map(mapApiProductToCatalogItem);

          if (typeTab === 'MOTORCYCLE') {
            mapped = mapped.filter((item) => item.kind === 'MOTORCYCLE');
            if (hasSearch) {
              const q = debouncedQuery.toLowerCase();
              mapped = mapped.filter(
                (item) =>
                  item.name.toLowerCase().includes(q) ||
                  item.sku.toLowerCase().includes(q),
              );
            }
          } else if (typeTab === 'SPARE_PART') {
            mapped = mapped.filter((item) => item.kind !== 'MOTORCYCLE');
          }

          setItems(mapped);
          setTotalMatches(mapped.length);

          if (mapped.length === 0) {
            const signature = `featured|${typeTab}|${debouncedQuery}|${activeBike?.id ?? 'none'}`;
            if (lastZeroResultSignatureRef.current !== signature) {
              lastZeroResultSignatureRef.current = signature;
              trackCatalogEvent('zero_result_query', {
                query: debouncedQuery || null,
                typeTab,
                originFilter,
                onlyCompatible,
                activeBike: activeBike
                  ? `${activeBike.brand} ${activeBike.model}`
                  : null,
                endpoint: 'featured',
              });
            }
          } else {
            lastZeroResultSignatureRef.current = null;
            trackCatalogEvent('card_impression', {
              count: mapped.length,
              typeTab,
              endpoint: 'featured',
              activeBike: activeBike
                ? `${activeBike.brand} ${activeBike.model}`
                : null,
            });
          }
        }
      } catch (err: unknown) {
        if (
          axios.isCancel(err) ||
          (typeof err === 'object' &&
            err !== null &&
            'code' in err &&
            (err as { code?: string }).code === 'ERR_CANCELED')
        ) {
          return;
        }
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'No pudimos conectar con el catálogo de MotoCommerce.';
        setErrorMessage(message);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    fetchCatalog();

    return () => {
      controller.abort();
    };
  }, [
    hasHydrated,
    debouncedQuery,
    typeTab,
    originFilter,
    onlyCompatible,
    activeBike,
    reloadToken,
    usingDemoFallback,
  ]);

  const handleActivateDemoFallback = () => {
    setUsingDemoFallback(true);
    setErrorMessage(null);
    setItems(DEMO_FALLBACK_CATALOG);
    setTotalMatches(DEMO_FALLBACK_CATALOG.length);
    notify('Mostrando catálogo de demostración local.');
  };

  const handleSelectExistingBike = (bike: GarageBike) => {
    setActiveBike(bike.id);
    trackCatalogEvent('garage_filter_change', {
      action: 'select_bike',
      bike: `${bike.brand} ${bike.model} (${bike.year})`,
      onlyCompatible,
    });
  };

  const handleQuickAddBike = async (preset: Omit<GarageEntry, 'id'>) => {
    await addBike(preset, false);
    trackCatalogEvent('garage_filter_change', {
      action: 'add_quick_bike',
      bike: `${preset.brandName} ${preset.modelName} (${preset.year})`,
      onlyCompatible,
    });
  };

  const handleToggleCompatible = () => {
    const nextValue = !onlyCompatible;
    toggleOnlyCompatible();
    trackCatalogEvent('garage_filter_change', {
      action: 'toggle_only_compatible',
      onlyCompatible: nextValue,
      bike: activeBike ? `${activeBike.brand} ${activeBike.model}` : null,
    });
  };

  const handleTypeTabChange = (nextTab: CatalogTypeTab) => {
    setTypeTab(nextTab);
    trackCatalogEvent('garage_filter_change', {
      action: 'type_tab',
      typeTab: nextTab,
      bike: activeBike ? `${activeBike.brand} ${activeBike.model}` : null,
    });
  };

  const handleOriginChange = (origin: OriginFilter) => {
    setOriginFilter(origin);
    trackCatalogEvent('garage_filter_change', {
      action: 'origin_filter',
      originFilter: origin,
      bike: activeBike ? `${activeBike.brand} ${activeBike.model}` : null,
    });
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (value.trim().length > 0) {
      trackCatalogEvent('garage_filter_change', {
        action: 'search_input',
        queryLength: value.trim().length,
        bike: activeBike ? `${activeBike.brand} ${activeBike.model}` : null,
      });
    }
  };

  const handleResetFilters = () => {
    trackCatalogEvent('empty_state_reset', {
      previousQuery: debouncedQuery || null,
      previousTypeTab: typeTab,
      previousOrigin: originFilter,
      previousOnlyCompatible: onlyCompatible,
    });
    setUsingDemoFallback(false);
    setSearchQuery('');
    setDebouncedQuery('');
    setTypeTab('ALL');
    setOriginFilter('ALL');
    if (onlyCompatible && activeBike) {
      toggleOnlyCompatible();
    }
    setReloadToken((n) => n + 1);
  };

  const handlePrimaryAction = (item: CatalogItem) => {
    if (item.stock <= 0) return;

    setCartItems((prev) => {
      const existing = prev.find((line) => line.id === item.id);
      if (existing) {
        return prev.map((line) =>
          line.id === item.id
            ? { ...line, quantity: Math.min(item.stock, line.quantity + 1) }
            : line,
        );
      }
      return [
        ...prev,
        {
          id: item.id,
          kind: item.kind,
          name: item.name,
          sku: item.sku,
          priceCop: item.priceCop,
          minBookingAmountCop: item.minBookingAmountCop,
          stock: item.stock,
          quantity: 1,
        },
      ];
    });

    if (item.kind === 'MOTORCYCLE') {
      trackCatalogEvent('motorcycle_booking_start', {
        productId: item.id,
        sku: item.sku,
        priceCop: item.priceCop,
        minBookingAmountCop: item.minBookingAmountCop ?? null,
      });
      setIsDrawerOpen(true);
    } else {
      trackCatalogEvent('add_to_cart', {
        productId: item.id,
        sku: item.sku,
        origin: item.origin ?? null,
        priceCop: item.priceCop,
        activeBike: activeBike ? `${activeBike.brand} ${activeBike.model}` : null,
      });
      notify(`Añadido: ${item.name}`);
    }
  };

  const handleUpdateCartQuantity = (id: string, quantity: number) => {
    if (quantity <= 0) {
      setCartItems((prev) => prev.filter((item) => item.id !== id));
      return;
    }
    setCartItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, quantity } : item)),
    );
  };

  const handleRemoveCartItem = (id: string) => {
    setCartItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearCart = () => {
    setCartItems([]);
  };

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems],
  );

  const hasActiveFilters =
    debouncedQuery.length > 0 ||
    typeTab !== 'ALL' ||
    originFilter !== 'ALL' ||
    Boolean(onlyCompatible && activeBike);

  return (
    <div ref={rootRef} className="min-h-screen overflow-x-clip bg-[#080A0D] text-[#F8FAFC]">
      {/* Navbar superior Motorsport */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#080A0D]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <a
            href="#vitrina"
            className="flex min-h-[44px] items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
          >
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#C8F135] text-[#080A0D]">
              <Bike className="h-5 w-5" />
            </span>
            <div className="leading-none">
              <span className="block font-display text-sm font-bold tracking-[0.16em] text-[#F8FAFC]">
                MOTOCOMMERCE
              </span>
              <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8B95A5]">
                Motorsport Studio
              </span>
            </div>
          </a>

          <nav
            aria-label="Navegación principal"
            className="hidden items-center gap-6 text-xs font-medium text-[#94A3B8] lg:flex"
          >
            <a href="#vitrina" className="transition hover:text-[#C8F135]">
              Vitrina
            </a>
            <a href="#como-funciona" className="transition hover:text-[#C8F135]">
              Cómo funciona
            </a>
            <a href="#catalogo" className="transition hover:text-[#C8F135]">
              Catálogo
            </a>
            <Link href="/orders" className="transition hover:text-[#C8F135]">
              Mis pedidos
            </Link>
            {(authUser?.role === 'ADMIN' || authUser?.role === 'SELLER') && (
              <Link href="/admin" className="font-bold text-[#C8F135] transition hover:underline">
                Admin
              </Link>
            )}
            <a href="#faq" className="transition hover:text-[#C8F135]">
              Preguntas
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {activeBike && (
              <a
                href="#mi-garaje"
                className="hidden items-center gap-2 rounded-xl border border-white/10 bg-[#11151B] px-3 py-2 text-xs text-[#CBD5E1] transition hover:border-[#C8F135]/50 sm:inline-flex"
              >
                <span className="h-2 w-2 rounded-full bg-[#C8F135]" />
                <span className="max-w-[160px] truncate font-medium">
                  {activeBike.brand} {activeBike.model}
                </span>
              </a>
            )}

            <button
              type="button"
              onClick={() => setIsAuthOpen(true)}
              aria-label={authUser ? `Perfil de ${authUser.fullName}` : 'Iniciar sesión'}
              data-ux-target="open-auth-button"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#11151B] px-3 py-2 text-xs font-semibold text-[#F8FAFC] transition hover:border-[#C8F135] hover:text-[#C8F135] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
            >
              <User className="h-4 w-4 text-[#C8F135]" />
              <span className="hidden sm:inline">
                {authUser ? authUser.fullName.split(' ')[0] : 'Ingresar'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsDrawerOpen(true)}
              aria-label={`Abrir carrito y separaciones, ${cartCount} artículos`}
              data-ux-target="open-cart-button"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C8F135] px-4 py-2 text-xs font-bold text-[#080A0D] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Carrito</span>
              <span className="inline-flex min-w-[1.35rem] items-center justify-center rounded-full bg-[#080A0D] px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-[#C8F135]">
                {cartCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero cinematográfico con fotografía de estudio */}
      <section
        id="vitrina"
        className="relative overflow-hidden border-b border-white/10"
      >
        <div className="absolute inset-0">
          <OptimizedImage
            src="/images/catalog/hero-motorsport.jpg"
            alt="Motocicletas deportivas en vitrina oscura MotoCommerce"
            sizes="100vw"
            priority
            kind="MOTORCYCLE"
            className="h-full w-full"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#080A0D] via-[#080A0D]/85 to-[#080A0D]/30" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#080A0D] via-transparent to-[#080A0D]/40" />
        </div>

        <div className="relative z-10 mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-end lg:py-24">
          <div className="lg:col-span-7">
            <p className="hero-anim text-[11px] font-bold uppercase tracking-[0.22em] text-[#C8F135]">
              TU MOTOR DE PRECISIÓN
            </p>
            <h1 className="hero-anim mt-3 font-display text-4xl font-bold leading-[1.04] tracking-tight text-[#F8FAFC] sm:text-5xl lg:text-6xl">
              Elige más rápido.
              <span className="mt-1 block text-[#C8F135]">Rueda más lejos.</span>
            </h1>
            <p className="hero-anim mt-4 max-w-xl text-sm leading-relaxed text-[#CBD5E1] sm:text-base">
              Motocicletas nuevas y usadas certificadas y repuestos OEM, Aftermarket y
              Performance con compatibilidad verificada por modelo y año exacto.
            </p>

            <div className="hero-anim mt-7 flex flex-wrap items-center gap-3">
              <a
                href="#catalogo"
                data-ux-target="hero-explore-catalog"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C8F135] px-5 py-3 text-sm font-bold text-[#080A0D] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
              >
                <span>Explorar catálogo</span>
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#mi-garaje"
                data-ux-target="hero-setup-garage"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/25 bg-[#080A0D]/70 px-5 py-3 text-sm font-semibold text-[#F8FAFC] backdrop-blur-sm transition hover:border-[#C8F135] hover:text-[#C8F135] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
              >
                Configurar Mi Garaje
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:col-span-5 lg:grid-cols-1">
            {[
              {
                icon: CheckCircle2,
                title: 'Compatibilidad 100%',
                sub: 'Filtro exacto por modelo y año',
              },
              {
                icon: Gauge,
                title: 'Stock en tiempo real',
                sub: 'Reserva atómica sin sobreventa',
              },
              {
                icon: ShieldCheck,
                title: 'Separación desde $500.000',
                sub: 'Abono protegido para motocicletas',
              },
            ].map((badge) => {
              const Icon = badge.icon;
              return (
                <div
                  key={badge.title}
                  className="hero-anim flex items-center gap-3.5 rounded-2xl border border-white/10 bg-[#11151B]/85 p-3.5 backdrop-blur-md"
                >
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C8F135]/30 bg-[#C8F135]/10 text-[#C8F135]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#F8FAFC]">{badge.title}</p>
                    <p className="truncate text-[11px] text-[#94A3B8]">{badge.sub}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Sección Cómo funciona + Ventajas */}
      <section
        id="como-funciona"
        className="scroll-reveal border-b border-white/10 bg-[#0B0E13] py-14"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C8F135]">
              Rápido · Preciso · Confiable
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold text-[#F8FAFC] sm:text-3xl">
              Cómo funciona MotoCommerce
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="rounded-2xl border border-white/10 bg-[#11151B]/70 p-5"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-display text-3xl font-bold tabular-nums text-[#C8F135]">
                      {step.num}
                    </span>
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#080A0D] text-[#F8FAFC]">
                      <Icon className="h-4 w-4 text-[#C8F135]" />
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-base font-bold text-[#F8FAFC]">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#8B95A5]">
                    {step.desc}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ADVANTAGE_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="group rounded-2xl border border-white/10 bg-[#11151B] p-5 transition hover:border-[#C8F135]/45"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#C8F135]/30 bg-[#080A0D] text-[#C8F135]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-display text-base font-bold text-[#F8FAFC]">
                    {card.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#8B95A5]">
                    {card.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Sección interactiva: Mi Garaje + Catálogo */}
      <main id="catalogo" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div
          id="mi-garaje"
          className="scroll-reveal rounded-2xl border border-white/10 bg-[#11151B] p-5 sm:p-6"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C8F135]">
                Mi Garaje Activo
              </p>
              <p className="mt-1 text-sm text-[#CBD5E1]">
                {activeBike ? (
                  <>
                    Filtrando compatibilidad para{' '}
                    <strong className="font-semibold text-white">
                      {activeBike.brand} {activeBike.model}{' '}
                      <span className="tabular-nums">({activeBike.year})</span>
                    </strong>{' '}
                    · <span className="tabular-nums">{activeBike.displacement} cc</span>
                  </>
                ) : (
                  'Selecciona o agrega tu moto para ver solo piezas con ajuste verificado.'
                )}
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={onlyCompatible}
              aria-pressed={onlyCompatible}
              aria-label="Filtrar solo repuestos compatibles con mi moto"
              onClick={handleToggleCompatible}
              data-ux-target="only-compatible-toggle"
              className={`inline-flex min-h-[44px] shrink-0 items-center justify-between gap-3 rounded-xl border px-4 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135] ${
                onlyCompatible
                  ? 'border-[#C8F135]/60 bg-[#C8F135]/15 text-[#F8FAFC]'
                  : 'border-white/15 bg-[#080A0D] text-[#94A3B8] hover:border-white/30'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#C8F135]" />
                Solo compatibles
              </span>
              <span
                aria-hidden="true"
                className={`inline-flex h-5 w-9 items-center rounded-full p-0.5 transition ${
                  onlyCompatible ? 'bg-[#C8F135]' : 'bg-white/20'
                }`}
              >
                <span
                  className={`h-4 w-4 rounded-full transition-transform ${
                    onlyCompatible
                      ? 'translate-x-4 bg-[#080A0D]'
                      : 'translate-x-0 bg-white'
                  }`}
                />
              </span>
            </button>
          </div>

          <div
            role="group"
            aria-label="Seleccionar motocicleta en Mi Garaje"
            className="mt-4 flex flex-wrap items-center gap-2"
          >
            {garageBikes.map((bike) => {
              const isSelected = activeBike?.id === bike.id;
              return (
                <button
                  key={bike.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectExistingBike(bike)}
                  data-ux-target="garage-bike-pill"
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135] ${
                    isSelected
                      ? 'border-[#C8F135] bg-[#C8F135] text-[#080A0D]'
                      : 'border-white/15 bg-[#080A0D] text-[#CBD5E1] hover:border-[#C8F135]/50'
                  }`}
                >
                  <span>
                    {bike.brand} {bike.model}{' '}
                    <span className="tabular-nums">({bike.year})</span>
                  </span>
                </button>
              );
            })}

            {quickPresetButtons.map((preset) => (
              <button
                key={`${preset.brandName}-${preset.modelName}-${preset.year}`}
                type="button"
                onClick={() => handleQuickAddBike(preset)}
                aria-label={`Agregar ${preset.brandName} ${preset.modelName} ${preset.year} a Mi Garaje`}
                data-ux-target="garage-preset-pill"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-dashed border-white/20 bg-[#080A0D]/70 px-3.5 py-2 text-xs font-medium text-[#CBD5E1] transition hover:border-[#C8F135] hover:text-[#C8F135] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
              >
                <Plus className="h-3.5 w-3.5 text-[#C8F135]" />
                <span>
                  {preset.brandName} {preset.modelName}{' '}
                  <span className="tabular-nums">({preset.year})</span>
                </span>
              </button>
            ))}

            {extraPresetOptions.length > 0 && (
              <select
                aria-label="Agregar otro modelo de moto a Mi Garaje"
                data-ux-target="garage-model-select"
                value=""
                onChange={(e) => {
                  const selected = extraPresetOptions.find(
                    (p) => p.motorcycleModelId === e.target.value,
                  );
                  if (selected) {
                    void handleQuickAddBike(selected);
                  }
                }}
                className="min-h-[44px] rounded-xl border border-dashed border-white/20 bg-[#080A0D] px-3 py-2 text-xs font-medium text-[#CBD5E1] transition hover:border-[#C8F135] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
              >
                <option value="">+ Otra moto…</option>
                {extraPresetOptions.map((preset) => (
                  <option key={preset.motorcycleModelId} value={preset.motorcycleModelId}>
                    {preset.brandName} {preset.modelName} ({preset.year})
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Cabecera catálogo + pestañas + buscador */}
        <section aria-labelledby={catalogHeadingId} className="mt-10">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C8F135]">
                EN INVENTARIO
              </p>
              <h2
                id={catalogHeadingId}
                className="mt-1 font-display text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-4xl"
              >
                Selección de Motos y Repuestos
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div
                role="group"
                aria-label="Filtrar por categoría principal"
                className="inline-flex rounded-xl border border-white/10 bg-[#11151B] p-1"
              >
                {TYPE_TABS.map((tab) => {
                  const isActive = typeTab === tab.value;
                  return (
                    <button
                      key={tab.value}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => handleTypeTabChange(tab.value)}
                      data-ux-target="type-tab"
                      className={`min-h-[44px] rounded-lg px-3.5 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135] ${
                        isActive
                          ? 'bg-[#C8F135] text-[#080A0D]'
                          : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <span className="rounded-xl border border-white/10 bg-[#11151B] px-3 py-3 text-xs font-semibold tabular-nums text-[#CBD5E1]">
                {isLoading ? 'Cargando…' : `${totalMatches} resultados`}
              </span>
              <span className="hidden text-xs text-[#8B95A5] sm:inline">
                {activeEndpoint === 'compatible-parts' ? 'Compatibilidad' : 'Vitrina'}
              </span>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1">
              <label htmlFor={searchInputId} className="sr-only">
                Buscar repuesto o motocicleta por nombre, SKU o código OEM
              </label>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B95A5]"
              />
              <input
                id={searchInputId}
                type="search"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Buscar por nombre, SKU o código OEM (ej. 3C1-F5437-00, pastillas, FZ 2.0)…"
                data-ux-target="catalog-search-input"
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#11151B] py-2.5 pl-10 pr-11 text-sm text-[#F8FAFC] placeholder-[#647080] transition focus:border-[#C8F135] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setDebouncedQuery('');
                  }}
                  aria-label="Limpiar búsqueda"
                  data-ux-target="clear-search-button"
                  className="absolute right-0.5 top-1/2 inline-flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-lg text-[#8B95A5] hover:text-[#C8F135] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {typeTab !== 'MOTORCYCLE' && (
              <div
                role="group"
                aria-label="Filtrar por origen del repuesto"
                className="flex flex-wrap items-center gap-1.5"
              >
                {ORIGIN_FILTERS.map((filter) => {
                  const isActive = originFilter === filter.value;
                  return (
                    <button
                      key={filter.value}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => handleOriginChange(filter.value)}
                      data-ux-target="origin-filter-pill"
                      className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135] ${
                        isActive
                          ? 'border-[#C8F135] bg-[#C8F135]/15 text-[#C8F135]'
                          : 'border-white/10 bg-[#11151B] text-[#94A3B8] hover:border-white/30 hover:text-[#F8FAFC]'
                      }`}
                    >
                      {filter.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Estado de error */}
        {errorMessage && !isLoading && (
          <div
            role="alert"
            className="mt-8 rounded-2xl border border-[#C8F135]/40 bg-[#11151B] p-6"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#C8F135]" />
                <div>
                  <h3 className="font-display text-lg font-bold text-[#F8FAFC]">
                    No pudimos cargar el catálogo en este momento
                  </h3>
                  <p className="mt-1 text-sm text-[#8B95A5]">{errorMessage}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setUsingDemoFallback(false);
                    setReloadToken((n) => n + 1);
                  }}
                  data-ux-target="error-retry"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C8F135] px-4 py-2 text-sm font-bold text-[#080A0D] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reintentar
                </button>
                <button
                  type="button"
                  onClick={handleActivateDemoFallback}
                  data-ux-target="error-demo-fallback"
                  className="inline-flex min-h-[44px] items-center rounded-xl border border-white/20 bg-[#080A0D] px-4 py-2 text-sm font-semibold text-[#F8FAFC] transition hover:border-[#C8F135] hover:text-[#C8F135] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
                >
                  Ver catálogo demo
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Aviso suave de cold-start */}
        {isLoading && showColdStartHint && (
          <div className="mt-6 rounded-xl border border-[#C8F135]/30 bg-[#11151B] px-4 py-3 text-xs text-[#CBD5E1]">
            Despertando el servidor API… en planes gratuitos el primer arranque puede
            tardar unos segundos.
          </div>
        )}

        {/* Estado de carga con skeletons con relación 16:10 */}
        {isLoading && (
          <div
            aria-busy="true"
            aria-label="Cargando catálogo"
            className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
          >
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-2xl border border-white/10 bg-[#11151B]"
              >
                <div className="moto-image-shimmer aspect-[16/10] w-full" />
                <div className="space-y-3 p-5">
                  <div className="h-5 w-4/5 animate-pulse rounded bg-white/10" />
                  <div className="h-3.5 w-2/3 animate-pulse rounded bg-white/5" />
                  <div className="h-10 w-full animate-pulse rounded bg-white/5" />
                  <div className="h-11 w-full animate-pulse rounded-xl bg-white/10" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Estado vacío accionable */}
        {!isLoading && !errorMessage && items.length === 0 && (
          <div className="mt-8 rounded-2xl border border-dashed border-white/20 bg-[#11151B] px-6 py-12 text-center">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-[#080A0D] text-[#C8F135]">
              <Search className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-display text-2xl font-bold text-[#F8FAFC]">
              Sin coincidencias para esta combinación
            </h3>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#8B95A5]">
              {debouncedQuery
                ? `No encontramos referencias que coincidan con “${debouncedQuery}”`
                : 'No hay productos disponibles con los filtros actuales'}
              {activeBike && onlyCompatible && typeTab !== 'MOTORCYCLE'
                ? ` para ${activeBike.brand} ${activeBike.model} (${activeBike.year}).`
                : '.'}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  data-ux-target="empty-reset-filters"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C8F135] px-5 py-2.5 text-sm font-bold text-[#080A0D] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
                >
                  <RotateCcw className="h-4 w-4" />
                  Restablecer filtros
                </button>
              )}
              <button
                type="button"
                onClick={handleResetFilters}
                data-ux-target="empty-view-featured"
                className="inline-flex min-h-[44px] items-center rounded-xl border border-white/20 bg-[#080A0D] px-5 py-2.5 text-sm font-semibold text-[#F8FAFC] transition hover:border-[#C8F135] hover:text-[#C8F135] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
              >
                Ver catálogo completo
              </button>
            </div>
          </div>
        )}

        {/* Grid de tarjetas visuales con OptimizedImage */}
        {!isLoading && !errorMessage && items.length > 0 && (
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const isMotorcycle = item.kind === 'MOTORCYCLE';
              const fitsCurrentBike = checkBikeCompatibility(item, activeBike);
              const outOfStock = item.stock <= 0;

              return (
                <article
                  key={item.id}
                  className="catalog-card-anim group flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#11151B] transition duration-300 hover:border-[#C8F135]/50"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => setSelectedDetailItem(item)}
                      aria-label={`Ver ficha técnica de ${item.name}`}
                      data-ux-target="card-open-detail"
                      className="relative block aspect-[16/10] w-full overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C8F135]"
                    >
                      <OptimizedImage
                        src={item.imageUrl}
                        alt={item.imageAlt || item.name}
                        kind={item.kind}
                        className="h-full w-full"
                        imageClassName="group-hover:scale-105"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#11151B] via-transparent to-black/40" />

                      <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#080A0D]/80 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#F8FAFC] backdrop-blur-sm">
                          {isMotorcycle ? (
                            <>
                              <Bike className="h-3.5 w-3.5 text-[#C8F135]" />
                              {item.motoYear ? (
                                <span className="tabular-nums">{item.motoYear}</span>
                              ) : (
                                'Moto'
                              )}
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
                        ) : fitsCurrentBike ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[#C8F135] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#080A0D]">
                            <CheckCircle2 className="h-3 w-3" />
                            Compatible
                          </span>
                        ) : null}
                      </div>
                    </button>

                    <div className="px-5 pt-4">
                      <button
                        type="button"
                        onClick={() => setSelectedDetailItem(item)}
                        className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
                      >
                        <h3 className="font-display text-lg font-bold leading-snug text-[#F8FAFC] transition hover:text-[#C8F135]">
                          {item.name}
                        </h3>
                      </button>

                      <p className="mt-1.5 break-words text-[11px] text-[#8B95A5]">
                        SKU{' '}
                        <span className="font-semibold tabular-nums text-[#CBD5E1]">
                          {item.sku}
                        </span>
                        {item.oemCode ? (
                          <>
                            {' · '}OEM{' '}
                            <span className="font-semibold tabular-nums text-[#CBD5E1]">
                              {item.oemCode}
                            </span>
                          </>
                        ) : null}
                      </p>

                      {isMotorcycle ? (
                        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#94A3B8]">
                          {item.displacementLabel && (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Gauge className="h-3.5 w-3.5 text-[#C8F135]" />
                              {item.displacementLabel}
                            </span>
                          )}
                          {typeof item.mileage === 'number' && (
                            <span className="tabular-nums">
                              {item.mileage === 0
                                ? '0 km'
                                : `${item.mileage.toLocaleString('es-CO')} km`}
                            </span>
                          )}
                          {item.cityLocation && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-[#C8F135]" />
                              {item.cityLocation}
                            </span>
                          )}
                        </div>
                      ) : (
                        <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[#94A3B8]">
                          {item.specsSummary}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 border-t border-white/10 px-5 py-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <span className="font-display text-xl font-bold tabular-nums tracking-tight text-[#C8F135]">
                          {formatCop(item.priceCop)}
                        </span>
                        {item.compareAtPriceCop &&
                          item.compareAtPriceCop > item.priceCop && (
                            <span className="ml-2 text-xs tabular-nums text-[#647080] line-through">
                              {formatCop(item.compareAtPriceCop)}
                            </span>
                          )}
                      </div>

                      <span className="text-xs font-medium tabular-nums text-[#8B95A5]">
                        {outOfStock ? 'Agotado' : `Stock: ${item.stock} und.`}
                      </span>
                    </div>

                    {isMotorcycle && item.minBookingAmountCop && (
                      <p className="mt-1 text-[11px] text-[#8B95A5]">
                        Separa con abono desde{' '}
                        <span className="font-semibold tabular-nums text-[#F8FAFC]">
                          {formatCop(item.minBookingAmountCop)}
                        </span>
                      </p>
                    )}

                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={() => handlePrimaryAction(item)}
                      data-ux-target={
                        isMotorcycle ? 'card-book-moto' : 'card-add-part'
                      }
                      className={`mt-3.5 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135] disabled:cursor-not-allowed disabled:opacity-40 ${
                        isMotorcycle
                          ? 'bg-[#C8F135] text-[#080A0D] hover:brightness-105'
                          : 'border border-white/20 bg-[#080A0D] text-[#F8FAFC] hover:border-[#C8F135] hover:bg-[#C8F135] hover:text-[#080A0D]'
                      }`}
                    >
                      {isMotorcycle ? (
                        <>
                          <span>Separar moto</span>
                          <ArrowRight className="h-4 w-4" />
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="h-4 w-4" />
                          <span>Añadir</span>
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Preguntas frecuentes */}
      <section
        id="faq"
        className="scroll-reveal border-t border-white/10 bg-[#0B0E13] py-14"
      >
        <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C8F135]">
              PREGUNTAS Y RESPUESTAS
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold text-[#F8FAFC]">
              Dudas frecuentes
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#8B95A5]">
              Todo lo que necesitas saber sobre compatibilidad técnica, entregas y
              separación de motocicletas.
            </p>
          </div>

          <div className="space-y-3 lg:col-span-8">
            {FAQ_ITEMS.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={faq.q}
                  className="overflow-hidden rounded-2xl border border-white/10 bg-[#11151B]"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    data-ux-target="faq-toggle"
                    className="flex min-h-[48px] w-full items-center justify-between gap-4 px-5 py-3.5 text-left text-sm font-semibold text-[#F8FAFC] transition hover:text-[#C8F135] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#C8F135] transition-transform ${
                        isOpen ? 'rotate-180' : 'rotate-0'
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-white/10 px-5 py-3.5 text-xs leading-relaxed text-[#94A3B8]">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Banner CTA inferior con foto nocturna */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="scroll-reveal relative overflow-hidden rounded-3xl border border-white/10 bg-[#11151B]">
          <div className="absolute inset-0">
            <OptimizedImage
              src="/images/catalog/cta-speed-banner.jpg"
              alt="Motocicleta deportiva en pista nocturna"
              sizes="(max-width: 768px) 100vw, 1152px"
              kind="MOTORCYCLE"
              className="h-full w-full"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#080A0D]/40 via-[#080A0D]/80 to-[#080A0D]" />
          </div>

          <div className="relative z-10 flex flex-col gap-5 p-7 sm:p-10 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-lg lg:ml-auto lg:text-left">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C8F135]">
                TU PRÓXIMA MOTO O REPUESTO TE ESPERA
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold text-[#F8FAFC] sm:text-3xl">
                ¿Listo para rodar con ajuste exacto?
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1] sm:text-sm">
                Configura tu moto en Mi Garaje o separa una unidad de vitrina con
                respaldo técnico garantizado.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <a
                  href="#mi-garaje"
                  data-ux-target="cta-banner-action"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C8F135] px-5 py-2.5 text-sm font-bold text-[#080A0D] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
                >
                  <span>Ir a Mi Garaje</span>
                  <ArrowRight className="h-4 w-4" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer minimalista */}
      <footer className="border-t border-white/10 bg-[#06080B] py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 text-xs text-[#8B95A5] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <p className="font-display text-sm font-bold tracking-[0.16em] text-[#F8FAFC]">
              MOTOCOMMERCE
            </p>
            <p className="mt-1">
              Motos nuevas, usadas certificadas y repuestos con compatibilidad exacta.
            </p>
          </div>
          <div className="flex flex-wrap gap-5">
            <a href="#vitrina" className="hover:text-[#C8F135]">
              Vitrina
            </a>
            <a href="#como-funciona" className="hover:text-[#C8F135]">
              Cómo funciona
            </a>
            <a href="#catalogo" className="hover:text-[#C8F135]">
              Catálogo
            </a>
            <Link href="/orders" className="hover:text-[#C8F135]">
              Mis pedidos
            </Link>
            <a href="#faq" className="hover:text-[#C8F135]">
              FAQ
            </a>
          </div>
        </div>
      </footer>

      <CheckoutDrawer
        open={isDrawerOpen}
        items={cartItems}
        authUser={authUser}
        onRequireAuth={() => setIsAuthOpen(true)}
        onOrderCreated={(orderNumber) => notify(`Orden ${orderNumber} creada con éxito.`)}
        onClose={() => setIsDrawerOpen(false)}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onClear={handleClearCart}
        formatCop={formatCop}
      />

      <ProductDetailModal
        item={selectedDetailItem}
        isCompatible={
          selectedDetailItem
            ? checkBikeCompatibility(selectedDetailItem, activeBike)
            : false
        }
        onClose={() => setSelectedDetailItem(null)}
        onPrimaryAction={handlePrimaryAction}
        onCopyCode={(code, label) => notify(`${label} copiado: ${code}`)}
        formatCop={formatCop}
      />

      <AuthModal
        open={isAuthOpen}
        user={authUser}
        onClose={() => setIsAuthOpen(false)}
        onAuthChange={setAuthUser}
        onNotify={notify}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-2.5 rounded-2xl border border-[#C8F135]/40 bg-[#11151B] px-4 py-3 text-xs font-semibold text-[#F8FAFC] shadow-2xl"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#C8F135]" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
