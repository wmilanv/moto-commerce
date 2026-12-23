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

export interface MobileAuthUser {
  id: string;
  email: string;
  fullName: string;
  role: 'ADMIN' | 'SELLER' | 'CUSTOMER';
}

export interface MobileCatalogItem {
  id: string;
  name: string;
  sku: string;
  oemCode?: string | null;
  price: string | number;
  stock: number;
  type: 'MOTORCYCLE' | 'SPARE_PART' | 'ACCESSORY';
  partOrigin?: 'OEM' | 'AFTERMARKET' | 'PERFORMANCE' | null;
  brand?: { name: string } | null;
  compatibilities?: Array<{
    yearFrom: number;
    yearTo: number | null;
    motorcycleModel?: { id: string; name: string } | null;
  }>;
}

export async function fetchMobileFeaturedCatalog(): Promise<MobileCatalogItem[]> {
  const baseUrl = resolveApiBaseUrl();
  const res = await fetchWithTimeout(`${baseUrl}/catalog/featured`);
  if (!res.ok) {
    throw new Error('No fue posible cargar el catalogo.');
  }
  const data = (await res.json()) as MobileCatalogItem[];
  return Array.isArray(data) ? data : [];
}

export async function fetchMobileCompatibleParts(params: {
  modelId?: string;
  year?: number;
  query?: string;
}): Promise<MobileCatalogItem[]> {
  const baseUrl = resolveApiBaseUrl();
  const qs = new URLSearchParams();
  if (params.modelId) qs.set('modelId', params.modelId);
  if (params.year) qs.set('year', String(params.year));
  if (params.query?.trim()) qs.set('query', params.query.trim());
  qs.set('inStockOnly', 'false');
  qs.set('limit', '30');

  const res = await fetchWithTimeout(`${baseUrl}/catalog/compatible-parts?${qs.toString()}`);
  if (!res.ok) {
    throw new Error('No fue posible filtrar repuestos compatibles.');
  }
  const payload = (await res.json()) as { data?: MobileCatalogItem[] };
  return Array.isArray(payload?.data) ? payload.data : [];
}

export async function mobileLogin(
  email: string,
  password: string,
): Promise<{ accessToken: string; user: MobileAuthUser }> {
  const baseUrl = resolveApiBaseUrl();
  const res = await fetchWithTimeout(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), password }),
  });

  if (!res.ok) {
    throw new Error(
      res.status === 401
        ? 'Correo o contrasena incorrectos.'
        : 'No fue posible iniciar sesion.',
    );
  }

  const data = (await res.json()) as { accessToken: string; user: MobileAuthUser };
  await setSecureToken(data.accessToken);
  return data;
}

export async function mobileRegister(payload: {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
}): Promise<{ accessToken: string; user: MobileAuthUser }> {
  const baseUrl = resolveApiBaseUrl();
  const res = await fetchWithTimeout(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(
      res.status === 409
        ? 'Ya existe una cuenta con ese correo.'
        : 'No fue posible crear la cuenta.',
    );
  }

  const data = (await res.json()) as { accessToken: string; user: MobileAuthUser };
  await setSecureToken(data.accessToken);
  return data;
}

export async function fetchMobileProfile(): Promise<MobileAuthUser | null> {
  const token = await getSecureToken();
  if (!token) return null;
  const baseUrl = resolveApiBaseUrl();
  const res = await fetchWithTimeout(`${baseUrl}/auth/me`);
  if (!res.ok) {
    return null;
  }
  return (await res.json()) as MobileAuthUser;
}

export async function syncMobileGarage(
  bikes: Array<{ motorcycleModelId: string; year: number; nickname?: string; isPrimary?: boolean }>,
): Promise<boolean> {
  const baseUrl = resolveApiBaseUrl();
  const res = await fetchWithTimeout(`${baseUrl}/garage/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bikes }),
  });
  return res.ok;
}
