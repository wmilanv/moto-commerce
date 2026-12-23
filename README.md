# MotoCommerce — Plataforma Multiplataforma de Motos y Repuestos

Monorepo con **Turborepo**, **NestJS 11**, **Prisma + PostgreSQL 16**, **Redis + BullMQ**, **Next.js 16** (React 19 + GSAP) y **Expo 58 (React Native)** enfocado en compatibilidad exacta moto-repuesto (*Mi Garaje*), separación/abonos de motocicletas, vitrina motorsport y seguridad OWASP.

## Arquitectura del Monorepo

- `apps/api`: API REST NestJS con autenticación JWT + RBAC (`ADMIN`, `SELLER`, `CUSTOMER`), rate limiting (`@nestjs/throttler`), Helmet, validación Zod, cola BullMQ para importación masiva (`ImportBatch`) y checkout atómico con webhooks HMAC Wompi.
- `apps/web`: Storefront Next.js App Router con vitrina motorsport oscura, Mi Garaje interactivo, filtro por compatibilidad/SKU/OEM, animaciones GSAP, `next/image` optimizado, drawer de compra/separación en 3 pasos y analítica UX integrada.
- `apps/mobile`: App Expo Router (`Mi Garaje` + `Escáner OEM`) con `expo-camera`, `expo-secure-store` y validación estricta de código de barras.
- `packages/database`: Esquema Prisma, extensiones PostgreSQL (`uuid-ossp`, `pg_trgm`, `unaccent`) y seed de datos iniciales e imágenes de estudio.
- `packages/shared`: Esquemas Zod compartidos entre API, Web y Mobile.

## Arranque rápido en local

1. Copia variables de entorno:
   ```bash
   cp .env.example .env
   ```
2. Levanta servicios base (PostgreSQL 16, Redis 7 y MinIO S3):
   ```bash
   docker compose up -d
   ```
3. Instala dependencias y genera Prisma Client:
   ```bash
   npm install
   npm run db:generate
   ```
4. Aplica esquema y carga datos de ejemplo:
   ```bash
   npm run db:push
   npm run db:seed
   ```
5. Compila `@moto-commerce/shared` y levanta en desarrollo:
   ```bash
   npm run build --workspace=@moto-commerce/shared
   npm run dev
   ```

## URLs locales

- **Web (Next.js):** `http://localhost:3001`
- **API (NestJS):** `http://localhost:3000/api/v1/health`
- **API Readiness:** `http://localhost:3000/api/v1/health/ready`
- **MinIO Console:** `http://localhost:9001`

## Endpoints principales (`/api/v1`)

- **Públicos:** `GET /health`, `GET /health/ready`, `GET /catalog/featured`, `GET /catalog/compatible-parts`, `GET /catalog/models`, `GET /products/barcode/:code`
- **Autenticación:** `POST /auth/login` (rate limit 10 req/min), `GET /auth/me`
- **Garaje (JWT):** `GET /garage`, `POST /garage`, `POST /garage/bulk-sync`
- **Órdenes & Pagos:** `POST /orders/checkout` (JWT), `GET /orders` (JWT), `GET /orders/:id` (JWT + ownership), `POST /orders/webhooks/wompi` (firma HMAC SHA-256)
- **Importación BullMQ (RBAC `ADMIN`/`SELLER`):** `POST /compatibility/import`, `GET /compatibility/import/:batchId`

## Validación y seguridad

```bash
npm run audit:security
npm run typecheck
npm run build
npm test
```

## Despliegue gratuito (Vercel + Render + Neon)

Consulta la guía paso a paso en [DEPLOY_FREE.md](./DEPLOY_FREE.md). El repositorio ya incluye `apps/web/vercel.json` y `render.yaml` (`ENABLE_BULLMQ=false` por defecto para correr sin Redis).

## Despliegue con Docker Compose

```bash
docker compose -f docker-compose.prod.yml up -d --build
```
