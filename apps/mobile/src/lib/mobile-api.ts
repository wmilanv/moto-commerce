import * as SecureStore from 'expo-secure-store';
import { BarcodeParamSchema } from '@moto-commerce/shared';

const TOKEN_STORAGE_KEY = 'motocommerce_access_token';
const DEFAULT_TIMEOUT_MS = 10_000;

export interface MobileMotorcycleModel {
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

export interface ScannedProduct {
  id: string;
  name: string;
  sku: string;
  oemCode?: string | null;
  barcode?: string | null;
  price: string | number;
  stock: number;
  type: 'MOTORCYCLE' | 'SPARE_PART' | 'ACCESSORY';
  partOrigin?: 'OEM' | 'AFTERMARKET' | 'PERFORMANCE' | null;
  brand?: { name: string; slug: string } | null;
  category?: { name: string; slug: string } | null;
  compatibilities?: Array<{
    yearFrom: number;
    yearTo: number | null;
    motorcycleModel?: {
      id: string;
      name: string;
      displacement: number;
    } | null;
  }>;
}

function resolveApiBaseUrl(): string {
  const isDev =
    typeof __DEV__ !== 'undefined' ? __DEV__ : process.env.NODE_ENV !== 'production';
  const rawUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

  if (!rawUrl) {
    if (isDev) {
      return 'http://localhost:3000/api/v1';
    }
    throw new Error('EXPO_PUBLIC_API_URL no esta configurada.');
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('EXPO_PUBLIC_API_URL tiene un formato invalido.');
  }

  if (!isDev && parsed.protocol !== 'https:') {
    throw new Error('En produccion la API movil requiere HTTPS.');
  }

  return rawUrl.replace(/\/+$/, '');
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const token = await getSecureToken();
    const headers = new Headers(init.headers);
    headers.set('Accept', 'application/json');
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    return await fetch(url, {
      ...init,
      headers,
      signal: controller.signal,
    });
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Tiempo de espera agotado al consultar el servidor.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function getSecureToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export async function setSecureToken(token: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(TOKEN_STORAGE_KEY, token, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  } catch {
    // Evitar bloqueo si el almacenamiento seguro no esta disponible en simulador.
  }
}

export async function clearSecureToken(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(TOKEN_STORAGE_KEY);
  } catch {
    // Ignorar error de limpieza.
  }
}

export async function fetchCatalogModels(): Promise<MobileMotorcycleModel[]> {
  const baseUrl = resolveApiBaseUrl();
  const res = await fetchWithTimeout(`${baseUrl}/catalog/models`);
  if (!res.ok) {
    throw new Error('No fue posible cargar el catalogo de motocicletas.');
  }
  const data = (await res.json()) as MobileMotorcycleModel[];
  return Array.isArray(data) ? data : [];
}

export async function fetchProductByBarcode(rawCode: string): Promise<ScannedProduct> {
  const parsed = BarcodeParamSchema.safeParse(rawCode);
  if (!parsed.success) {
    throw new Error('Codigo de barras con formato no valido.');
  }

  const baseUrl = resolveApiBaseUrl();
  const res = await fetchWithTimeout(
    `${baseUrl}/products/barcode/${encodeURIComponent(parsed.data)}`,
  );

  if (res.status === 404) {
    throw new Error('Repuesto no registrado en el catalogo.');
  }
  if (!res.ok) {
    throw new Error('Error consultando el codigo en el catalogo.');
  }

  return (await res.json()) as ScannedProduct;
}
