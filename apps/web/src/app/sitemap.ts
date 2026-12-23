import type { MetadataRoute } from 'next';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3001').replace(
    /\/+$/,
    '',
  );
  const apiUrl = (
    process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1'
  ).replace(/\/+$/, '');

  const entries: MetadataRoute.Sitemap = [
    {
      url: siteUrl,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${siteUrl}/orders`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.4,
    },
  ];

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const res = await fetch(`${apiUrl}/catalog/featured`, {
        signal: controller.signal,
        next: { revalidate: 300 },
      });
      if (res.ok) {
        const products = (await res.json()) as Array<{ slug?: string }>;
        if (Array.isArray(products)) {
          for (const product of products) {
            if (product?.slug) {
              entries.push({
                url: `${siteUrl}/producto/${encodeURIComponent(product.slug)}`,
                lastModified: new Date(),
                changeFrequency: 'weekly',
                priority: 0.8,
              });
            }
          }
        }
      }
    } finally {
      clearTimeout(timer);
    }
  } catch {
    // Si el API no responde en build time, devolver sitemap base sin fallar.
  }

  return entries;
}
