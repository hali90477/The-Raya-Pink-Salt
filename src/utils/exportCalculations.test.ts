import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsv,
  computeLineTotal,
  computeQuotationTotals,
  formatMoney,
  slugifyText,
} from './exportCalculations';

test('computeLineTotal multiplies quantity and unit price accurately', () => {
  assert.equal(computeLineTotal(25, 420.5), 10512.5);
  assert.equal(computeLineTotal(-5, 100), 0);
  assert.equal(computeLineTotal(10, -2), 0);
});

test('computeQuotationTotals calculates subtotal, charges, discount, and clamped total', () => {
  const totals = computeQuotationTotals(
    [
      { productName: 'Pink Salt Fine', grade: '20-50 Mesh', quantity: 20, unit: 'MT', unitPrice: 280 },
      { productName: 'Pink Salt Chunks', grade: '2-5 cm', quantity: 5, unit: 'MT', unitPrice: 310 },
    ],
    450,
    1850,
    200
  );
  assert.equal(totals.subtotal, 7150);
  assert.equal(totals.packagingCharges, 450);
  assert.equal(totals.shippingCharges, 1850);
  assert.equal(totals.discountAmount, 200);
  assert.equal(totals.totalAmount, 9250);
});

test('formatMoney formats currencies gracefully with fallback', () => {
  assert.equal(formatMoney(1250.5, 'USD'), '$1,250.50');
  assert.equal(formatMoney(500, 'INVALID_CODE'), 'INVALID_CODE 500.00');
});

test('slugifyText normalizes titles into clean URL slugs', () => {
  assert.equal(slugifyText('  Himalayan Pink Salt — Fine (Food Grade)! '), 'himalayan-pink-salt-fine-food-grade');
});

test('buildCsv escapes commas, quotes, and newlines properly', () => {
  const csv = buildCsv(['Name', 'Company', 'Note'], [['Ali', 'Raya, Inc.', 'Line "1"\nLine 2']]);
  assert.equal(csv, 'Name,Company,Note\r\nAli,"Raya, Inc.","Line ""1""\nLine 2"');
});
