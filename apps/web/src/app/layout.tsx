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

export const metadata: Metadata = {
  title: 'MotoCommerce | Vitrina Motorsport y Repuestos con Compatibilidad Verificada',
  description:
    'Motocicletas nuevas y usadas certificadas y repuestos OEM, Aftermarket y Performance con ajuste exacto.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${spaceGrotesk.variable} ${plusJakarta.variable}`}>
      <body className="bg-[#080A0D] font-sans text-[#F8FAFC] antialiased selection:bg-[#C8F135] selection:text-[#080A0D]">
        {children}
      </body>
    </html>
  );
}
