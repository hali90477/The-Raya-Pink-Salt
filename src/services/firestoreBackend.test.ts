import test from 'node:test';
import assert from 'node:assert/strict';
import { BLUEPRINT_LIMITS, ID_PATTERN, sanitizeId } from '../firebase';
import { buildSiteConfigPayload, mapSiteConfigDocToSettings } from './firestoreBackend';
import { DEFAULT_CATEGORIES, DEFAULT_PRODUCT_DETAILS, DEFAULT_SITE_SETTINGS } from '../seed/defaultSiteData';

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

  const prodSlugs = new Set(DEFAULT_PRODUCT_DETAILS.map((d) => d.product.slug));
  assert.equal(prodSlugs.size, DEFAULT_PRODUCT_DETAILS.length);
  for (const item of DEFAULT_PRODUCT_DETAILS) {
    assert.ok(ID_PATTERN.test(item.product.slug), `Invalid product slug: ${item.product.slug}`);
    assert.ok(item.specifications.length > 0, `Missing specs for ${item.product.slug}`);
  }
});
