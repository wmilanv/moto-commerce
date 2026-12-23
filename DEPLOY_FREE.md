# Despliegue Gratuito — Vercel + Render + Neon + Upstash (Opcional)

Esta guía despliega el monorepo **MotoCommerce** usando exclusivamente planes gratuitos, sin necesidad de tarjeta para desarrollo/demo.

## Arquitectura Free-Tier

| Capa | Servicio Gratis | Rol |
|---|---|---|
| Frontend Web | **Vercel** | `apps/web` (Next.js 16 + imágenes + PWA/SEO) |
| Backend API | **Render** (o Koyeb) | `apps/api` (Docker NestJS 11, Blueprint `render.yaml`) |
| Base de Datos | **Neon** (o Supabase) | PostgreSQL 16 con `pg_trgm` y `unaccent` |
| Cola Redis *(opcional)* | **Upstash** | `REDIS_URL=rediss://...` si activas `ENABLE_BULLMQ=true` |

> Por defecto `render.yaml` configura `ENABLE_BULLMQ=false`, así la API procesa importaciones de compatibilidad en modo *inline* y funciona **sin Redis** en el plan gratis.

---

## Paso 1 — Base de Datos PostgreSQL Gratis (Neon)

1. Crea un proyecto gratuito en [neon.tech](https://neon.tech) (PostgreSQL 16).
2. Copia la cadena de conexión (`postgresql://...?sslmode=require`).
3. Desde tu terminal local en `moto-commerce/`, aplica esquema y carga el catálogo inicial:
   ```powershell
   $env:DATABASE_URL="postgresql://usuario:pass@ep-xxxx.neon.tech/neondb?sslmode=require"
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```
   *(Recuerda definir `SEED_PASSWORD_SALT` igual en el entorno del API si cambias el salt por defecto).*

---

## Paso 2 — API NestJS en Render (`render.yaml`)

1. Entra a [render.com](https://render.com) → **New +** → **Blueprint**.
2. Conecta tu repositorio `https://github.com/wmilanv/moto-commerce.git`.
3. Render detectará `render.yaml` y creará el servicio `motocommerce-api` (`plan: free`).
4. Configura estas variables de entorno:
   - `DATABASE_URL`: la URL de Neon.
   - `CORS_ORIGIN`: inicialmente `http://localhost:3001`, luego cámbiala a tu URL de Vercel (ej. `https://tu-proyecto.vercel.app`).
   - `WOMPI_PUBLIC_KEY`, `WOMPI_INTEGRITY_SECRET`, `WOMPI_EVENTS_SECRET`: tus llaves de sandbox o producción de Wompi.
   - *(Opcional)* `REDIS_URL`: solo si deseas activar Upstash y cambiar `ENABLE_BULLMQ=true`.
5. Verifica que `https://<tu-api>.onrender.com/api/v1/health` responda `{"status":"ok"}` y `/health/ready` responda `{"status":"ready","database":"up"}`.

---

## Paso 3 — Frontend Next.js en Vercel

1. Entra a [vercel.com](https://vercel.com) → **Add New…** → **Project**.
2. Importa `wmilanv/moto-commerce`.
3. En **Root Directory**, selecciona **`apps/web`** (Vercel detectará automáticamente `apps/web/vercel.json`).
4. Configura las variables de entorno en Vercel:
   - `NEXT_PUBLIC_API_URL=https://<tu-api>.onrender.com/api/v1`
   - `NEXT_PUBLIC_SITE_URL=https://<tu-proyecto>.vercel.app`
5. Haz clic en **Deploy**.
6. Vuelve a Render y actualiza `CORS_ORIGIN=https://<tu-proyecto>.vercel.app`.

---

## Paso 4 — Verificación en Producción

- Web: `https://<tu-proyecto>.vercel.app`
- SEO/PWA: `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`, `/icon`
- Credenciales de demostración sembradas por `seed.ts`:
  - **Admin:** `admin@motocommerce.local` / `AdminMoto2026!`
  - **Cliente:** `rider@motocommerce.local` / `RiderMoto2026!`
  *(Cambia o desactiva estos usuarios antes de aceptar pagos reales).*

## Nota sobre Cold-Start en Render Free

En el plan gratuito, Render duerme el contenedor tras ~15 minutos sin tráfico y tarda 20–40 s en despertar. El frontend ya incluye timeout extendido (`25 s`), aviso amigable de arranque y botón **"Ver catálogo demo"** para que la vitrina nunca aparezca vacía.
