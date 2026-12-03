import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDefaultMoqForPackagingType,
  resolvePackagingSelection,
  resolvePackagingViewSlots,
  validateMinimumOrderQuantity,
} from './packagingHelpers';
import type { ProductPackagingItem } from '../types/raya';

const sampleRetailPouch: ProductPackagingItem = {
  slug: 'extra-fine-standup-pouch',
  productSlug: 'himalayan-pink-salt-extra-fine',
  name: 'Stand-up Zipper Pouch',
  packagingType: 'retail',
  material: 'Food-grade Matte BOPP / PE Barrier Film',
  weightsAvailable: ['250 g', '500 g', '1 kg'],
  defaultWeight: '500 g',
  weightKg: 0.5,
  dimensions: '160 × 230 + 90 mm',
  description: 'Resealable barrier pouch.',
  images: [
    { view: 'front', url: '/front-pouch.jpg', alt: 'Front view' },
    { view: 'side', url: '/side-pouch.jpg', alt: 'Side view' },
  ],
  moq: 500,
  moqUnit: 'packets',
  moqBySize: [
    { sizeLabel: '250 g', moq: 1000, weightKg: 0.25 },
    { sizeLabel: '500 g', moq: 500, weightKg: 0.5 },
    { sizeLabel: '1 kg', moq: 500, weightKg: 1 },
  ],
  pricingMode: 'quote',
  customBrandingAvailable: true,
  privateLabelAvailable: true,
  specifications: [],
  sortOrder: 1,
  isActive: true,
};

test('getDefaultMoqForPackagingType returns 500 for retail and 10 for bulk', () => {
  assert.equal(getDefaultMoqForPackagingType('retail'), 500);
  assert.equal(getDefaultMoqForPackagingType('bulk'), 10);
});

test('resolvePackagingSelection switches MOQ and unitWeightKg when weight size changes', () => {
  const defaultSel = resolvePackagingSelection(sampleRetailPouch);
  assert.equal(defaultSel.activeSizeLabel, '500 g');
  assert.equal(defaultSel.moq, 500);
  assert.equal(defaultSel.unitWeightKg, 0.5);

  const smallSel = resolvePackagingSelection(sampleRetailPouch, '250 g');
  assert.equal(smallSel.moq, 1000);
  assert.equal(smallSel.unitWeightKg, 0.25);
});

test('resolvePackagingViewSlots preserves distinct views and leaves unconfigured views null (no misleading image)', () => {
  const slots = resolvePackagingViewSlots(sampleRetailPouch);
  assert.equal(slots.find((s) => s.view === 'front')?.image?.url, '/front-pouch.jpg');
  assert.equal(slots.find((s) => s.view === 'back')?.image, null);
  assert.equal(slots.find((s) => s.view === 'side')?.image?.url, '/side-pouch.jpg');
  assert.equal(slots.find((s) => s.view === 'detail')?.image, null);
});

test('validateMinimumOrderQuantity checks positive integer >= MOQ', () => {
  assert.equal(validateMinimumOrderQuantity(499, 500), false);
  assert.equal(validateMinimumOrderQuantity(500, 500), true);
  assert.equal(validateMinimumOrderQuantity(10, 10), true);
});
