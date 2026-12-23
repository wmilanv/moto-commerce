import assert from 'node:assert/strict';
import test from 'node:test';

function buildWhatsAppUrl(item, phoneNumber = '573001234567') {
  const digits = String(phoneNumber).replace(/\D/g, '') || '573001234567';
  const lines = [
    `Hola MotoCommerce, quiero consultar ${item.name}:`,
    `- SKU: ${item.sku}`,
  ];
  if (item.oemCode) lines.push(`- OEM: ${item.oemCode}`);
  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join('\n'))}`;
}

function buildWompiUrl(session) {
  if (!session.publicKey) return null;
  const params = new URLSearchParams({
    'public-key': session.publicKey,
    currency: session.currency || 'COP',
    'amount-in-cents': String(session.amountInCents),
    reference: session.reference,
    'signature:integrity': session.integritySignature,
  });
  return `https://checkout.wompi.co/p/?${params.toString()}`;
}

test('buildWhatsAppUrl sanitizes phone number and encodes SKU and OEM', () => {
  const url = buildWhatsAppUrl(
    { name: 'Pastillas Pulsar NS 200', sku: 'REP-FRN-NS200-DEL', oemCode: 'JG131812' },
    '+57 300 987-6543',
  );
  assert.ok(url.startsWith('https://wa.me/573009876543?text='));
  assert.ok(decodeURIComponent(url).includes('REP-FRN-NS200-DEL'));
  assert.ok(decodeURIComponent(url).includes('JG131812'));
});

test('buildWompiUrl returns null when publicKey is missing and signed URL otherwise', () => {
  assert.equal(
    buildWompiUrl({
      reference: 'ORD-2026-TEST-TX1',
      amountInCents: 17500000,
      currency: 'COP',
      integritySignature: 'abc123',
    }),
    null,
  );

  const url = buildWompiUrl({
    publicKey: 'pub_test_123',
    reference: 'ORD-2026-TEST-TX1',
    amountInCents: 17500000,
    currency: 'COP',
    integritySignature: 'abc123',
  });
  assert.ok(url.startsWith('https://checkout.wompi.co/p/?'));
  assert.ok(url.includes('public-key=pub_test_123'));
  assert.ok(url.includes('amount-in-cents=17500000'));
  assert.ok(url.includes('signature%3Aintegrity=abc123'));
});
