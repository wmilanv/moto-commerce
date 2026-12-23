import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, Space_Grotesk } from 'next/font/google';
import './globals.css';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-display',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-sans',
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3001';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'MotoCommerce | Vitrina Motorsport y Repuestos con Compatibilidad Verificada',
  description:
    'Motocicletas nuevas y usadas certificadas y repuestos OEM, Aftermarket y Performance con ajuste exacto.',
  keywords: [
    'motocicletas Colombia',
    'repuestos moto OEM',
    'kit de arrastre',
    'Yamaha FZ 2.0',
    'Bajaj Pulsar NS 200',
    'Yamaha NMAX 155',
    'compatibilidad moto repuesto',
  ],
  openGraph: {
    title: 'MotoCommerce — Vitrina Motorsport & Repuestos Exactos',
    description:
      'Encuentra motocicletas certificadas y repuestos por modelo, año, SKU o código OEM.',
    type: 'website',
    locale: 'es_CO',
    url: siteUrl,
    images: [
      {
        url: '/images/catalog/hero-motorsport.jpg',
        width: 1376,
        height: 768,
        alt: 'Vitrina Motorsport MotoCommerce',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'MotoCommerce — Motos y Repuestos con Compatibilidad Verificada',
    description:
      'Separa tu motocicleta o compra repuestos OEM, Aftermarket y Performance con ajuste exacto.',
    images: ['/images/catalog/hero-motorsport.jpg'],
  },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'AutoPartsStore',
  name: 'MotoCommerce Motorsport Studio',
  description:
    'Plataforma de venta de motocicletas y repuestos con matriz de compatibilidad verificada por modelo y año.',
  url: siteUrl,
  areaServed: 'CO',
  priceRange: '$$',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${spaceGrotesk.variable} ${plusJakarta.variable}`}>
      <body className="bg-[#080A0D] font-sans text-[#F8FAFC] antialiased selection:bg-[#C8F135] selection:text-[#080A0D]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}
