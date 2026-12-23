import assert from 'node:assert/strict';
import test from 'node:test';

function isYearCompatible(bikeYear, yearFrom, yearTo) {
  return bikeYear >= yearFrom && (yearTo === null || bikeYear <= yearTo);
}

function validateProductionApiUrl(rawUrl) {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error('HTTPS required in production');
  }
  return rawUrl.replace(/\/+$/, '');
}

test('isYearCompatible matches inclusive ranges and open-ended yearTo', () => {
  assert.equal(isYearCompatible(2020, 2015, 2025), true);
  assert.equal(isYearCompatible(2014, 2015, 2025), false);
  assert.equal(isYearCompatible(2026, 2014, null), true);
  assert.equal(isYearCompatible(2013, 2014, null), false);
});

test('validateProductionApiUrl enforces HTTPS and strips trailing slashes', () => {
  assert.equal(
    validateProductionApiUrl('https://api.motocommerce.co/api/v1/'),
    'https://api.motocommerce.co/api/v1',
  );
  assert.throws(() => validateProductionApiUrl('http://api.motocommerce.co/api/v1'));
});
