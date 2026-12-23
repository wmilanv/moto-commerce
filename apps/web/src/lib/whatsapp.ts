export interface WhatsAppProductInput {
  name: string;
  sku: string;
  oemCode?: string;
  kind?: 'SPARE_PART' | 'MOTORCYCLE' | 'ACCESSORY';
  priceCop?: number;
}

export function buildWhatsAppProductUrl(
  item: WhatsAppProductInput,
  phoneNumber?: string,
): string {
  const rawPhone =
    phoneNumber ||
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ||
    '573001234567';
  const digits = rawPhone.replace(/\D/g, '') || '573001234567';

  const actionLabel =
    item.kind === 'MOTORCYCLE'
      ? 'solicitar información y separación de esta motocicleta'
      : 'consultar compatibilidad y disponibilidad de este repuesto';

  const parts = [
    `Hola MotoCommerce, quiero ${actionLabel}:`,
    `- ${item.name}`,
    `- SKU: ${item.sku}`,
  ];
  if (item.oemCode) {
    parts.push(`- OEM: ${item.oemCode}`);
  }
  if (typeof item.priceCop === 'number' && item.priceCop > 0) {
    parts.push(`- Precio vitrina: $${Math.round(item.priceCop).toLocaleString('es-CO')} COP`);
  }

  return `https://wa.me/${digits}?text=${encodeURIComponent(parts.join('\n'))}`;
}

export interface WompiPaymentSession {
  publicKey?: string;
  reference: string;
  amountInCents: number;
  currency: string;
  integritySignature: string;
}

export function buildWompiCheckoutUrl(
  session: WompiPaymentSession,
  redirectUrl?: string,
): string | null {
  if (!session.publicKey) {
    return null;
  }

  const params = new URLSearchParams({
    'public-key': session.publicKey,
    currency: session.currency || 'COP',
    'amount-in-cents': String(session.amountInCents),
    reference: session.reference,
    'signature:integrity': session.integritySignature,
  });

  if (redirectUrl) {
    params.set('redirect-url', redirectUrl);
  }

  return `https://checkout.wompi.co/p/?${params.toString()}`;
}
