import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'MotoCommerce — Vitrina Motorsport & Repuestos',
    short_name: 'MotoCommerce',
    description:
      'Motocicletas nuevas y usadas certificadas y repuestos OEM, Aftermarket y Performance con compatibilidad exacta.',
    start_url: '/',
    display: 'standalone',
    background_color: '#080A0D',
    theme_color: '#080A0D',
    lang: 'es-CO',
  };
}
