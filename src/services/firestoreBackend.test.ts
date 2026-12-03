import test from 'node:test';
import assert from 'node:assert/strict';
import { BLUEPRINT_LIMITS, ID_PATTERN, sanitizeId } from '../firebase';
import { buildSiteConfigPayload, mapDocToCategory, mapSiteConfigDocToSettings } from './firestoreBackend';
import { DEFAULT_CATEGORIES, DEFAULT_PRODUCT_DETAILS, DEFAULT_SITE_SETTINGS, IMG_CHUNKS_BLOCKS } from '../seed/defaultSiteData';

test('sanitizeId guarantees valid Firestore document IDs >= 2 chars matching rules pattern', () => {
  assert.equal(sanitizeId('edible-himalayan-pink-salt'), 'edible-himalayan-pink-salt');
  assert.match(sanitizeId('!@#'), ID_PATTERN);
  assert.ok(sanitizeId('a').length >= 2);
  assert.ok(sanitizeId('').length >= 2);
  assert.ok(sanitizeId('x'.repeat(200)).length <= BLUEPRINT_LIMITS.idMax);
});

test('buildSiteConfigPayload clamps businessAddress and contact fields within Firestore rules limits', () => {
  const longAddr = 'A'.repeat(700);
  const payload = buildSiteConfigPayload({
    ...DEFAULT_SITE_SETTINGS,
    business_address: longAddr,
    site_name: 'THE RAYA',
    maintenance_mode: '0',
  });

  assert.equal(payload.siteName, 'THE RAYA');
  assert.equal(payload.maintenanceMode, false);
  assert.equal(String(payload.businessAddress).length, BLUEPRINT_LIMITS.addressMax);
  assert.equal(payload.contactEmail, DEFAULT_SITE_SETTINGS.contact_email);
});

test('mapSiteConfigDocToSettings round-trips businessAddress and stats cleanly', () => {
  const settings = mapSiteConfigDocToSettings({
    siteName: 'THE RAYA',
    businessAddress: 'Plot 22, Khewra Export Zone, Punjab, Pakistan',
    contactEmail: 'exports@theraya.pk',
    exportCountriesStat: '45+',
    maintenanceMode: false,
  });

  assert.equal(settings.business_address, 'Plot 22, Khewra Export Zone, Punjab, Pakistan');
  assert.equal(settings.contact_email, 'exports@theraya.pk');
  assert.equal(settings.export_countries_stat, '45+');
  assert.equal(settings.maintenance_mode, '0');
});

test('DEFAULT_CATEGORIES and DEFAULT_PRODUCT_DETAILS have valid unique slugs and authentic specs', () => {
  const catSlugs = new Set(DEFAULT_CATEGORIES.map((c) => c.slug));
  assert.equal(catSlugs.size, DEFAULT_CATEGORIES.length);
  assert.ok(DEFAULT_CATEGORIES.length >= 4);

  const uniqueCatImages = new Set(DEFAULT_CATEGORIES.map((c) => c.image_url));
  assert.equal(uniqueCatImages.size, DEFAULT_CATEGORIES.length, 'Every category must have a unique default image');
  for (const cat of DEFAULT_CATEGORIES) {
    assert.ok(cat.name.length <= 24, `Category heading "${cat.name}" should stay concise`);
  }

  const prodSlugs = new Set(DEFAULT_PRODUCT_DETAILS.map((d) => d.product.slug));
  assert.equal(prodSlugs.size, DEFAULT_PRODUCT_DETAILS.length);
  for (const item of DEFAULT_PRODUCT_DETAILS) {
    assert.ok(ID_PATTERN.test(item.product.slug), `Invalid product slug: ${item.product.slug}`);
    assert.ok(item.specifications.length > 0, `Missing specs for ${item.product.slug}`);
  }
});

test('mapDocToCategory upgrades legacy duplicate placeholders while preserving admin-uploaded custom images', () => {
  const upgraded = mapDocToCategory(
    'salt-candle-holders',
    { slug: 'salt-candle-holders', name: 'Salt Candle Holders', imageUrl: IMG_CHUNKS_BLOCKS, isActive: true, sortOrder: 3 },
    2
  );
  assert.equal(upgraded.name, 'Candle Holders');
  assert.notEqual(upgraded.image_url, IMG_CHUNKS_BLOCKS);

  const customDataUrl = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4';
  const preserved = mapDocToCategory(
    'salt-candle-holders',
    { slug: 'salt-candle-holders', name: 'Custom Candleware', imageUrl: customDataUrl, isActive: true, sortOrder: 3 },
    2
  );
  assert.equal(preserved.name, 'Custom Candleware');
  assert.equal(preserved.image_url, customDataUrl);
});
