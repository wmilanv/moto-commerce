import { Controller, Get, Header } from '@nestjs/common';

interface ApiEndpointDoc {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
  tag: string;
  summary: string;
  auth: string;
}

const ENDPOINTS: ApiEndpointDoc[] = [
  { method: 'GET', path: '/health', tag: 'Health', summary: 'Liveness probe del servicio API.', auth: 'Public' },
  { method: 'GET', path: '/health/ready', tag: 'Health', summary: 'Readiness probe con validacion de PostgreSQL.', auth: 'Public' },
  { method: 'POST', path: '/auth/register', tag: 'Auth', summary: 'Registro de cliente (rol CUSTOMER) con cookie refresh HttpOnly.', auth: 'Public' },
  { method: 'POST', path: '/auth/login', tag: 'Auth', summary: 'Inicio de sesion JWT + cookie de refresco HttpOnly.', auth: 'Public' },
  { method: 'POST', path: '/auth/refresh', tag: 'Auth', summary: 'Rotacion de sesion mediante cookie mc_refresh_token.', auth: 'Cookie' },
  { method: 'POST', path: '/auth/logout', tag: 'Auth', summary: 'Cierre de sesion y limpieza de cookie.', auth: 'Public' },
  { method: 'GET', path: '/auth/me', tag: 'Auth', summary: 'Perfil del usuario autenticado.', auth: 'Bearer JWT' },
  { method: 'GET', path: '/catalog/featured', tag: 'Catalog', summary: 'Productos destacados activos (motos y repuestos).', auth: 'Public' },
  { method: 'GET', path: '/catalog/compatible-parts', tag: 'Catalog', summary: 'Busqueda de repuestos filtrados por modelo, ano, origen y SKU/OEM.', auth: 'Public' },
  { method: 'GET', path: '/catalog/models', tag: 'Catalog', summary: 'Modelos de motocicletas activos.', auth: 'Public' },
  { method: 'GET', path: '/catalog/meta', tag: 'Catalog', summary: 'Marcas, categorias y modelos para administracion y filtros.', auth: 'Public' },
  { method: 'GET', path: '/catalog/products/{slug}', tag: 'Catalog', summary: 'Detalle publico de producto por slug o UUID.', auth: 'Public' },
  { method: 'GET', path: '/products/barcode/{code}', tag: 'Catalog', summary: 'Consulta de repuesto por codigo de barras o SKU.', auth: 'Public' },
  { method: 'GET', path: '/catalog/products/admin', tag: 'Admin Catalog', summary: 'Listado completo de productos (incluye inactivos).', auth: 'ADMIN / SELLER' },
  { method: 'POST', path: '/catalog/products', tag: 'Admin Catalog', summary: 'Crear nuevo producto o motocicleta.', auth: 'ADMIN / SELLER' },
  { method: 'PATCH', path: '/catalog/products/{id}', tag: 'Admin Catalog', summary: 'Actualizar precio, stock, imagen o estado.', auth: 'ADMIN / SELLER' },
  { method: 'DELETE', path: '/catalog/products/{id}', tag: 'Admin Catalog', summary: 'Desactivar producto (soft delete).', auth: 'ADMIN / SELLER' },
  { method: 'POST', path: '/compatibility/import', tag: 'Compatibility', summary: 'Importacion masiva de compatibilidades (BullMQ o fallback inline).', auth: 'ADMIN / SELLER' },
  { method: 'GET', path: '/compatibility/import/{batchId}', tag: 'Compatibility', summary: 'Estado y errores de un lote de importacion.', auth: 'ADMIN / SELLER' },
  { method: 'GET', path: '/garage', tag: 'Garage', summary: 'Motocicletas guardadas en el garaje del usuario.', auth: 'Bearer JWT' },
  { method: 'POST', path: '/garage', tag: 'Garage', summary: 'Agregar moto al garaje.', auth: 'Bearer JWT' },
  { method: 'POST', path: '/garage/sync', tag: 'Garage', summary: 'Sincronizacion masiva del garaje cliente-servidor.', auth: 'Bearer JWT' },
  { method: 'GET', path: '/addresses', tag: 'Addresses', summary: 'Direcciones de envio del usuario.', auth: 'Bearer JWT' },
  { method: 'POST', path: '/addresses', tag: 'Addresses', summary: 'Crear direccion de envio.', auth: 'Bearer JWT' },
  { method: 'DELETE', path: '/addresses/{id}', tag: 'Addresses', summary: 'Eliminar direccion propia.', auth: 'Bearer JWT' },
  { method: 'POST', path: '/orders/checkout', tag: 'Orders', summary: 'Crear orden con descuento atomico de stock y sesion Wompi.', auth: 'Bearer JWT' },
  { method: 'GET', path: '/orders', tag: 'Orders', summary: 'Listar ordenes propias (o todas para staff).', auth: 'Bearer JWT' },
  { method: 'GET', path: '/orders/{id}', tag: 'Orders', summary: 'Detalle de orden con validacion de propiedad.', auth: 'Bearer JWT' },
  { method: 'PATCH', path: '/orders/{id}/status', tag: 'Orders', summary: 'Actualizar estado, transportadora y guia de envio.', auth: 'ADMIN / SELLER' },
  { method: 'POST', path: '/orders/admin/release-expired', tag: 'Orders', summary: 'Liberar stock de ordenes PENDING_PAYMENT vencidas.', auth: 'ADMIN' },
  { method: 'POST', path: '/orders/webhooks/wompi', tag: 'Webhooks', summary: 'Confirmacion idempotente de pagos con firma HMAC SHA-256.', auth: 'Wompi HMAC' },
  { method: 'POST', path: '/metrics/ux', tag: 'UX Metrics', summary: 'Ingesta no bloqueante de eventos UX del catalogo.', auth: 'Public (rate-limited)' },
  { method: 'GET', path: '/metrics/ux/summary', tag: 'UX Metrics', summary: 'Resumen de tasas y metricas UX.', auth: 'ADMIN / SELLER' },
];

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildOpenApiDocument() {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const ep of ENDPOINTS) {
    if (!paths[ep.path]) paths[ep.path] = {};
    paths[ep.path][ep.method.toLowerCase()] = {
      tags: [ep.tag],
      summary: ep.summary,
      security: ep.auth === 'Bearer JWT' || ep.auth.includes('ADMIN') ? [{ bearerAuth: [] }] : [],
      responses: {
        '200': { description: 'Operacion exitosa.' },
      },
    };
  }

  return {
    openapi: '3.1.0',
    info: {
      title: 'MotoCommerce API',
      version: '1.0.0',
      description: 'API REST de comercio de motocicletas y repuestos con compatibilidad exacta.',
    },
    servers: [{ url: '/api/v1' }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    paths,
  };
}

@Controller()
export class DocsController {
  @Get('openapi.json')
  getOpenApiSpec() {
    return buildOpenApiDocument();
  }

  @Get('docs')
  @Header('Content-Type', 'text/html; charset=utf-8')
  getApiDocsHtml(): string {
    const rows = ENDPOINTS.map(
      (ep) => `<tr>
        <td><span class="badge m-${ep.method.toLowerCase()}">${escapeHtml(ep.method)}</span></td>
        <td class="path">/api/v1${escapeHtml(ep.path)}</td>
        <td>${escapeHtml(ep.tag)}</td>
        <td>${escapeHtml(ep.summary)}</td>
        <td class="auth">${escapeHtml(ep.auth)}</td>
      </tr>`,
    ).join('\n');

    return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>MotoCommerce API Docs</title>
  <style>
    body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#080A0D;color:#F8FAFC;line-height:1.5}
    .wrap{max-width:1120px;margin:0 auto;padding:32px 20px}
    .eyebrow{font-size:11px;font-weight:700;letter-spacing:.18em;color:#C8F135;text-transform:uppercase}
    h1{margin:8px 0 6px;font-size:30px}
    p.sub{margin:0 0 24px;color:#94A3B8;font-size:14px}
    a.btn{display:inline-block;margin-bottom:24px;padding:10px 16px;border-radius:10px;background:#C8F135;color:#080A0D;text-decoration:none;font-weight:700;font-size:13px}
    .table-wrap{overflow-x:auto;border:1px solid rgba(255,255,255,.12);border-radius:16px;background:#11151B}
    table{width:100%;border-collapse:collapse;font-size:13px;min-width:720px}
    th,td{padding:12px 14px;border-bottom:1px solid rgba(255,255,255,.08);text-align:left;vertical-align:top}
    th{font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:#8B95A5;background:#0E1218}
    .path{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:#F8FAFC;white-space:nowrap}
    .auth{color:#CBD5E1;white-space:nowrap}
    .badge{display:inline-block;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:800;letter-spacing:.06em}
    .m-get{background:rgba(200,241,53,.16);color:#C8F135}
    .m-post{background:rgba(56,189,248,.16);color:#38BDF8}
    .m-patch{background:rgba(251,191,36,.16);color:#FBBF24}
    .m-delete{background:rgba(248,113,113,.16);color:#F87171}
  </style>
</head>
<body>
  <main class="wrap">
    <div class="eyebrow">OpenAPI 3.1 Reference</div>
    <h1>MotoCommerce API</h1>
    <p class="sub">Documentacion estatica compatible con CSP estricto (Helmet). Base URL: <code>/api/v1</code></p>
    <a class="btn" href="/api/v1/openapi.json">Descargar openapi.json</a>
    <div class="table-wrap">
      <table>
        <thead>
          <tr><th>Metodo</th><th>Endpoint</th><th>Modulo</th><th>Descripcion</th><th>Autenticacion</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </main>
</body>
</html>`;
  }
}
