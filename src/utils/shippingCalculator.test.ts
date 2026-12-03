import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDestinationShipping,
  parseWeightKgFromLabel,
  selectMatchingShippingRate,
} from './shippingCalculator';
import type { ShippingRateRecord } from '../types/raya';

const sampleRates: ShippingRateRecord[] = [
  {
    slug: 'us-air-retail',
    destinationCode: 'US',
    destinationName: 'United States',
    methodSlug: 'air-freight',
    methodName: 'Air Freight',
    packagingType: 'retail',
    chargeBasis: 'weight',
    ratePerKgUsd: 4.5,
    flatFeeUsd: 40,
    minChargeUsd: 180,
    minWeightKg: 50,
    maxWeightKg: 2000,
    transitDays: '5–8 Days',
    quoteOnly: false,
    notes: 'Airport-to-door air cargo',
    isActive: true,
  },
  {
    slug: 'us-sea-bulk',
    destinationCode: 'US',
    destinationName: 'United States',
    methodSlug: 'sea-freight',
    methodName: 'Sea Freight',
    packagingType: 'bulk',
    chargeBasis: 'weight',
    ratePerKgUsd: 0.42,
    flatFeeUsd: 160,
    minChargeUsd: 480,
    minWeightKg: 250,
    maxWeightKg: 0,
    transitDays: '28–36 Days',
    quoteOnly: false,
    notes: 'LCL/FCL Ocean Freight from Port Qasim Karachi',
    isActive: true,
  },
  {
    slug: 'de-sea-quote',
    destinationCode: 'DE',
    destinationName: 'Germany',
    methodSlug: 'sea-freight',
    methodName: 'Sea Freight',
    packagingType: 'all',
    chargeBasis: 'order',
    ratePerKgUsd: 0,
    flatFeeUsd: 0,
    minChargeUsd: 0,
    minWeightKg: 250,
    maxWeightKg: 0,
    transitDays: '22–28 Days',
    quoteOnly: true,
    notes: 'Hamburg port customs schedule requires formal invoice quote.',
    isActive: true,
  },
];

test('parseWeightKgFromLabel converts grams, kilograms, lbs, and metric tons', () => {
  assert.equal(parseWeightKgFromLabel('500g'), 0.5);
  assert.equal(parseWeightKgFromLabel('250 g pouch'), 0.25);
  assert.equal(parseWeightKgFromLabel('25 kg'), 25);
  assert.equal(parseWeightKgFromLabel('1 MT Tote'), 1000);
});

test('calculateDestinationShipping computes weight-based shipping & respects minimum charge', () => {
  const resMin = calculateDestinationShipping({
    destinationCode: 'US',
    methodSlug: 'air-freight',
    packagingType: 'retail',
    quantity: 500,
    unitWeightKg: 0.1, // 50 kg * 4.5 + 40 = 265 >= 180
    rates: sampleRates,
  });
  assert.equal(resMin.status, 'calculated');
  if (resMin.status === 'calculated') {
    assert.equal(resMin.billableWeightKg, 50);
    assert.equal(resMin.totalUsd, 265);
  }

  const bulkMin = calculateDestinationShipping({
    destinationCode: 'US',
    methodSlug: 'sea-freight',
    packagingType: 'bulk',
    quantity: 10,
    unitWeightKg: 25, // 250 kg * 0.42 + 160 = 265 -> minChargeUsd 480 triggers
    rates: sampleRates,
  });
  assert.equal(bulkMin.status, 'calculated');
  if (bulkMin.status === 'calculated') {
    assert.equal(bulkMin.totalUsd, 480);
  }
});

test('calculateDestinationShipping returns quote_required when rate is quoteOnly or unavailable', () => {
  const quoteLane = calculateDestinationShipping({
    destinationCode: 'DE',
    methodSlug: 'sea-freight',
    packagingType: 'bulk',
    quantity: 20,
    unitWeightKg: 25,
    rates: sampleRates,
  });
  assert.equal(quoteLane.status, 'quote_required');

  const unconfigured = calculateDestinationShipping({
    destinationCode: 'JP',
    methodSlug: 'sea-freight',
    packagingType: 'retail',
    quantity: 500,
    unitWeightKg: 0.5,
    rates: sampleRates,
  });
  assert.equal(unconfigured.status, 'quote_required');
});

test('selectMatchingShippingRate filters by active weight window and packaging type', () => {
  const match = selectMatchingShippingRate(sampleRates, 'US', 'sea-freight', 'bulk', 500);
  assert.equal(match?.slug, 'us-sea-bulk');

  const tooLight = selectMatchingShippingRate(sampleRates, 'US', 'sea-freight', 'bulk', 100);
  assert.equal(tooLight, null);
});

test('categorySlug tariffs and handlingFeeUsd apply to fragile lamps and quote-only crate/bulk categories', () => {
  const categoryRates: ShippingRateRecord[] = [
    ...sampleRates,
    {
      slug: 'lamps-fragile-air-all',
      destinationCode: 'ALL',
      destinationName: 'Worldwide Fragile Air',
      methodSlug: 'air-freight',
      methodName: 'Air Freight Cargo',
      categorySlug: 'himalayan-salt-lamps',
      packagingType: 'all',
      chargeBasis: 'weight',
      ratePerKgUsd: 5.0,
      flatFeeUsd: 100,
      handlingFeeUsd: 45,
      minChargeUsd: 300,
      minWeightKg: 45,
      maxWeightKg: 2500,
      transitDays: '6–10 Days',
      quoteOnly: false,
      notes: 'Fragile lamp EPE foam box handling surcharge',
      isActive: true,
    },
    {
      slug: 'tiles-bricks-crate-quote-all',
      destinationCode: 'ALL',
      destinationName: 'Worldwide Crate Freight',
      methodSlug: 'sea-freight',
      methodName: 'Sea Freight',
      categorySlug: 'salt-tiles-bricks-wall-panels',
      packagingType: 'all',
      chargeBasis: 'order',
      ratePerKgUsd: 0,
      flatFeeUsd: 0,
      handlingFeeUsd: 95,
      minChargeUsd: 0,
      minWeightKg: 250,
      maxWeightKg: 0,
      transitDays: '20–36 Days',
      quoteOnly: true,
      notes: 'ISPM-15 crated tiles require pallet weight distribution quote',
      isActive: true,
    },
  ];

  // For lamps air-freight to US, category-specific tariff (ALL/lamps + handlingFeeUsd) beats generic US air rate
  const lampRes = calculateDestinationShipping({
    destinationCode: 'US',
    methodSlug: 'air-freight',
    packagingType: 'retail',
    categorySlug: 'himalayan-salt-lamps',
    fragilityClass: 'fragile',
    quantity: 50,
    unitWeightKg: 2.5, // 125 kg * 5.0 + (100 + 45) = 770
    rates: categoryRates,
  });
  assert.equal(lampRes.status, 'calculated');
  if (lampRes.status === 'calculated') {
    assert.equal(lampRes.rateApplied.slug, 'lamps-fragile-air-all');
    assert.equal(lampRes.totalUsd, 770);
    assert.match(lampRes.breakdownLabel, /\$145\.00 handling/);
  }

  // Crated salt tiles sea freight triggers quote_required even for US
  const tileRes = calculateDestinationShipping({
    destinationCode: 'US',
    methodSlug: 'sea-freight',
    packagingType: 'bulk',
    categorySlug: 'salt-tiles-bricks-wall-panels',
    fragilityClass: 'oversized-crate',
    quantity: 20,
    unitWeightKg: 20,
    rates: categoryRates,
  });
  assert.equal(tileRes.status, 'quote_required');

  // Heavy bulk industrial salt courier requires formal freight quote
  const bulkCourierRes = calculateDestinationShipping({
    destinationCode: 'US',
    methodSlug: 'express-courier',
    packagingType: 'bulk',
    categorySlug: 'industrial-bulk-salt',
    fragilityClass: 'heavy-bulk',
    quantity: 10,
    unitWeightKg: 50,
    rates: categoryRates,
  });
  assert.equal(bulkCourierRes.status, 'quote_required');
});
