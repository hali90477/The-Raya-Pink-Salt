import type { PackagingType } from './packagingHelpers';
import type { ProductExportSpecs, ShippingRateRecord } from '../types/raya';
import { roundCurrency } from './exportCalculations';

export interface ShippingCalculationInput {
  destinationCode: string;
  methodSlug: string;
  packagingType: PackagingType;
  categorySlug?: string;
  fragilityClass?: ProductExportSpecs['fragilityClass'];
  quantity: number;
  unitWeightKg: number;
  rates: ShippingRateRecord[];
}

export type ShippingCalculationResult =
  | {
      status: 'calculated';
      totalUsd: number;
      billableWeightKg: number;
      chargeBasis: 'weight' | 'order';
      rateApplied: ShippingRateRecord;
      transitDays: string;
      breakdownLabel: string;
    }
  | {
      status: 'quote_required';
      billableWeightKg: number;
      reason: string;
      transitDays?: string;
      rateApplied?: ShippingRateRecord;
    };

export function parseWeightKgFromLabel(label: string, fallback = 0.5): number {
  const clean = String(label || '').trim().toLowerCase();
  if (!clean) return fallback;
  const numMatch = clean.replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*(kg|g|gram|grams|lb|lbs|ton|tons|mt)?/);
  if (!numMatch) return fallback;
  const value = Number(numMatch[1]);
  if (!Number.isFinite(value) || value <= 0) return fallback;
  const unit = numMatch[2] || '';
  if (unit === 'g' || unit === 'gram' || unit === 'grams') return Math.round((value / 1000) * 10000) / 10000;
  if (unit === 'lb' || unit === 'lbs') return Math.round(value * 0.453592 * 1000) / 1000;
  if (unit === 'ton' || unit === 'tons' || unit === 'mt') return value * 1000;
  return value;
}

export function selectMatchingShippingRate(
  rates: ShippingRateRecord[],
  destinationCode: string,
  methodSlug: string,
  packagingType: PackagingType,
  totalWeightKg: number,
  categorySlug?: string
): ShippingRateRecord | null {
  const destUpper = String(destinationCode || '').trim().toUpperCase();
  const normalizedPkg = packagingType === 'custom' ? 'retail' : packagingType;
  const catLower = String(categorySlug || '').trim().toLowerCase();

  const activeMatching = rates.filter(
    (r) =>
      r.isActive &&
      r.methodSlug === methodSlug &&
      (r.destinationCode.toUpperCase() === destUpper || r.destinationCode.toUpperCase() === 'ALL') &&
      (!r.categorySlug || r.categorySlug === 'all' || (catLower && r.categorySlug.toLowerCase() === catLower)) &&
      (r.packagingType === 'all' || r.packagingType === normalizedPkg) &&
      totalWeightKg >= (Number(r.minWeightKg) || 0) &&
      (!r.maxWeightKg || r.maxWeightKg <= 0 || totalWeightKg <= r.maxWeightKg)
  );

  if (activeMatching.length === 0) return null;

  // Prefer category-specific tariffs, exact destination, and exact packaging match
  activeMatching.sort((a, b) => {
    const score = (r: ShippingRateRecord): number => {
      let s = 0;
      if (catLower && r.categorySlug?.toLowerCase() === catLower) s += 25;
      if (r.destinationCode.toUpperCase() === destUpper) s += 10;
      if (r.packagingType === normalizedPkg) s += 5;
      if (r.maxWeightKg > 0) s += 2;
      return s;
    };
    return score(b) - score(a);
  });

  return activeMatching[0];
}

export function calculateDestinationShipping(
  input: ShippingCalculationInput
): ShippingCalculationResult {
  const safeQty = Math.max(0, Math.floor(Number(input.quantity) || 0));
  const safeUnitWeight = Math.max(0, Number(input.unitWeightKg) || 0);
  const billableWeightKg = roundCurrency(safeQty * safeUnitWeight);

  if (safeQty <= 0 || billableWeightKg <= 0) {
    return {
      status: 'quote_required',
      billableWeightKg: 0,
      reason: 'Enter a valid order quantity to estimate shipping.',
    };
  }

  if (!input.destinationCode || !input.methodSlug) {
    return {
      status: 'quote_required',
      billableWeightKg,
      reason: 'Select a destination country and shipping method.',
    };
  }

  const rate = selectMatchingShippingRate(
    input.rates,
    input.destinationCode,
    input.methodSlug,
    input.packagingType,
    billableWeightKg,
    input.categorySlug
  );

  if (input.fragilityClass === 'oversized-crate' && input.methodSlug === 'air-freight' && (!rate || !rate.categorySlug || rate.categorySlug === 'all')) {
    return {
      status: 'quote_required',
      billableWeightKg,
      reason: 'ISPM-15 crated architectural salt tiles require a custom air-cargo dimensional pallet quote.',
    };
  }

  if (input.fragilityClass === 'heavy-bulk' && input.methodSlug === 'express-courier' && (!rate || !rate.categorySlug || rate.categorySlug === 'all')) {
    return {
      status: 'quote_required',
      billableWeightKg,
      reason: 'Heavy industrial sacks and FIBC totes ship via Sea Freight or Air Cargo rather than parcel courier.',
    };
  }

  if (!rate) {
    return {
      status: 'quote_required',
      billableWeightKg,
      reason: 'No standard automated tariff exists for this destination/weight tier.',
    };
  }

  if (rate.quoteOnly) {
    return {
      status: 'quote_required',
      billableWeightKg,
      reason: rate.notes || 'Container / port freight quoted per customs schedule.',
      transitDays: rate.transitDays,
      rateApplied: rate,
    };
  }

  const baseFlat = Math.max(0, Number(rate.flatFeeUsd) || 0);
  const handlingFee = Math.max(0, Number(rate.handlingFeeUsd) || 0);
  const combinedHandling = roundCurrency(baseFlat + handlingFee);
  const perKg = Math.max(0, Number(rate.ratePerKgUsd) || 0);
  const minCharge = Math.max(0, Number(rate.minChargeUsd) || 0);

  const computedRaw =
    rate.chargeBasis === 'order' ? combinedHandling : combinedHandling + billableWeightKg * perKg;
  const totalUsd = roundCurrency(Math.max(minCharge, computedRaw));

  const breakdownLabel =
    rate.chargeBasis === 'order'
      ? `Flat lane tariff (${rate.methodName || rate.methodSlug})`
      : `${billableWeightKg.toLocaleString()} kg × $${perKg.toFixed(2)}/kg${
          combinedHandling > 0 ? ` + $${combinedHandling.toFixed(2)} handling` : ''
        }${totalUsd === minCharge && minCharge > computedRaw ? ` (min $${minCharge.toFixed(2)})` : ''}`;

  return {
    status: 'calculated',
    totalUsd,
    billableWeightKg,
    chargeBasis: rate.chargeBasis,
    rateApplied: rate,
    transitDays: rate.transitDays || 'On schedule',
    breakdownLabel,
  };
}
