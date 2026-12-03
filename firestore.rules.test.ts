import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');

test('firestore.rules includes default-deny catch-all and Eight Pillars guards', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  assert.match(rules, /rules_version = '2';/);
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
  assert.match(rules, /function isValidId\(id\)/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly/);
  assert.match(rules, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rules, /incoming\(\)\.updatedAt == request\.time/);
});

test('Dirty Dozen attack payloads violate blueprint & security invariants', () => {
  const blueprint = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8'));
  const inqSchema = blueprint.entities.Inquiry;
  const rules = fs.readFileSync(rulesPath, 'utf8');

  // 1-2. Unauthenticated or unverified email blocked
  assert.match(rules, /function isVerified\(\) \{\s*return isSignedIn\(\) && request\.auth\.token\.email_verified == true;\s*\}/);

  // 3-4. Admin escalation & email spoofing blocked
  assert.match(rules, /match \/admins\/\{userId\}[\s\S]*allow create: if isValidId\(userId\)[\s\S]*isRootAdmin\(\)/);
  assert.match(rules, /match \/admins\/\{userId\}[\s\S]*allow update: if isValidId\(userId\)[\s\S]*isRootAdmin\(\)/);
  assert.match(rules, /request\.auth\.token\.email_verified == true && request\.auth\.token\.email == 'rajalihassan59@gmail\.com'|isVerified\(\) && request\.auth\.token\.email == 'rajalihassan59@gmail\.com'/);

  // 5-6. Identity spoofing & shadow field injection blocked by hasOnly + ownerUid == request.auth.uid
  assert.ok(inqSchema.required.includes('ownerUid'));
  assert.match(rules, /data\.keys\(\)\.hasOnly\(/);
  assert.match(rules, /incoming\(\)\.ownerUid == request\.auth\.uid/);

  // 7-8. Status shortcutting & client-forged timestamp blocked
  assert.match(rules, /incoming\(\)\.status == 'New'/);
  assert.match(rules, /incoming\(\)\.createdAt == request\.time/);

  // 9-12. ID poisoning, PII cross-user read, terminal state tampering, catalog poisoning
  assert.match(rules, /id\.size\(\) <= 128 && id\.matches/);
  assert.match(rules, /match \/private\/\{docId\}[\s\S]*allow get: if isValidId\(userId\) && isValidId\(docId\) && \(isOwner\(userId\) \|\| isAdmin\(\)\)/);
  assert.match(rules, /!\(existing\(\)\.status in \['Won', 'Lost'\]\)/);
  assert.match(rules, /match \/products\/\{productId\}[\s\S]*allow create: if isValidId\(productId\)\s*&& isAdmin\(\)/);

  // 13. SiteConfig permits optional businessAddress cleanly within bounds
  assert.ok(blueprint.entities.SiteConfig.properties.businessAddress);
  assert.match(rules, /function isValidSiteConfig\(data\)[\s\S]*'businessAddress'/);
  assert.match(rules, /match \/siteConfig\/\{docId\}[\s\S]*affectedKeys\(\)\.hasOnly\([^)]*'businessAddress'/);

  // 14. Full-backend collections all have rules + native list/map guards
  for (const col of [
    'categories',
    'certifications',
    'testimonials',
    'exportDestinations',
    'packagingOptions',
    'cmsPages',
    'pageSections',
    'designSettings',
    'mediaItems',
  ]) {
    assert.match(rules, new RegExp(`match \\/${col}\\/\\{`), `Missing rule block for ${col}`);
    assert.ok(
      Object.keys(blueprint.firestore).some((k) => k.startsWith(`/${col}/`)),
      `Missing blueprint path for ${col}`
    );
  }
  assert.match(rules, /function isStringList\(arr, maxLen, maxItemLen\)/);
  assert.match(rules, /function isMapList\(arr, maxLen\)/);

  // 15. Categories permit compressed uploaded images up to 250,000 chars with strict prefix guard
  assert.equal(blueprint.entities.ProductCategory.properties.imageUrl.maxLength, 250000);
  assert.match(rules, /function isValidCategory\(data\)[\s\S]*data\.imageUrl\.size\(\) <= 250000/);
  assert.match(rules, /function isValidCategory\(data\)[\s\S]*data:image\/\(png\|jpeg\|jpg\|webp\|gif\);base64,/);

  // 16. Edible Himalayan catalog extensions, per-product packaging, shipping engine & private-label inquiries
  for (const col of [
    'productPackaging',
    'shippingMethods',
    'shippingRates',
    'customizationInquiries',
  ]) {
    assert.match(rules, new RegExp(`match \\/${col}\\/\\{`), `Missing rule block for ${col}`);
    assert.ok(
      Object.keys(blueprint.firestore).some((k) => k.startsWith(`/${col}/`)),
      `Missing blueprint path for ${col}`
    );
  }
  assert.match(rules, /match \/customizationInquiries\/\{inquiryId\}[\s\S]*incoming\(\)\.ownerUid == request\.auth\.uid[\s\S]*incoming\(\)\.status == 'New'/);
  assert.ok(blueprint.entities.Product.properties.sku);
  assert.ok(blueprint.entities.Product.properties.exportSpecs);
  assert.ok(blueprint.entities.ShippingRate.properties.categorySlug);
  assert.ok(blueprint.entities.ShippingRate.properties.handlingFeeUsd);
  assert.ok(blueprint.entities.CustomizationInquiry.properties.selectedProducts);
  assert.match(rules, /function isValidCustomizationInquiry\(data\)[\s\S]*'selectedProducts'/);
});
