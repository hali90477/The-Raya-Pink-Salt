import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BLUEPRINT_LIMITS } from '../firebase';
import { DEFAULT_CATEGORIES } from './defaultSiteData';
import {
  ALL_CATALOG_PRODUCTS,
  ALL_PRODUCT_PACKAGING,
  REQUIRED_CATEGORY_COUNTS,
} from './catalog/index';
import { CAT_IMAGES } from './catalog/catalogHelpers';
import {
  buildStandardPackagingsForProduct,
  LEGACY_SHARED_PACKAGING_IMAGES,
  mapDocToProductPackaging,
} from '../services/edibleBackend';

test('default catalog contains all 10 active categories with distinct imagery', () => {
  assert.equal(DEFAULT_CATEGORIES.length, 10);
  const categorySlugs = new Set<string>();
  const categoryImages = new Set<string>();

  for (const cat of DEFAULT_CATEGORIES) {
    assert.equal(cat.is_active, 1);
    assert.ok(cat.name.length > 0 && cat.name.length <= BLUEPRINT_LIMITS.categoryNameMax);
    assert.ok(cat.slug in REQUIRED_CATEGORY_COUNTS, `Unexpected category slug: ${cat.slug}`);
    assert.ok(!categorySlugs.has(cat.slug), `Duplicate category slug: ${cat.slug}`);
    assert.ok(!categoryImages.has(cat.image_url), `Duplicate category image_url on ${cat.slug}`);
    categorySlugs.add(cat.slug);
    categoryImages.add(cat.image_url);
  }
});

test('all 10 categories sum strictly to 109 unique products with exact required counts', () => {
  assert.equal(ALL_CATALOG_PRODUCTS.length, 109);

  const countsByCategory = new Map<string, number>();
  const slugSet = new Set<string>();
  const skuSet = new Set<string>();

  for (const entry of ALL_CATALOG_PRODUCTS) {
    const p = entry.product;
    const catSlug = p.category_slug || '';
    assert.ok(catSlug in REQUIRED_CATEGORY_COUNTS, `Invalid category_slug ${catSlug} on ${p.slug}`);
    assert.ok(p.slug.length >= 2 && p.slug.length <= BLUEPRINT_LIMITS.idMax, `Invalid slug length: ${p.slug}`);
    assert.ok(p.sku && p.sku.length > 0 && p.sku.length <= BLUEPRINT_LIMITS.skuMax, `Invalid SKU on ${p.slug}`);
    assert.ok(!slugSet.has(p.slug), `Duplicate product slug: ${p.slug}`);
    assert.ok(!skuSet.has(p.sku), `Duplicate product SKU: ${p.sku}`);

    slugSet.add(p.slug);
    skuSet.add(p.sku);
    countsByCategory.set(catSlug, (countsByCategory.get(catSlug) || 0) + 1);
  }

  let verifiedSum = 0;
  for (const [slug, meta] of Object.entries(REQUIRED_CATEGORY_COUNTS)) {
    const actual = countsByCategory.get(slug) || 0;
    assert.equal(actual, meta.required, `Category ${slug} (${meta.name}) expected ${meta.required} products, got ${actual}`);
    verifiedSum += actual;
  }
  assert.equal(verifiedSum, 109);
});

test('all 109 products respect schema limits, unverified HS policy, and accurate asset paths', () => {
  for (const entry of ALL_CATALOG_PRODUCTS) {
    const p = entry.product;

    assert.ok(p.name.length > 0 && p.name.length <= BLUEPRINT_LIMITS.productNameMax, `Name exceeds limit: ${p.slug}`);
    assert.ok(p.short_description.length > 0 && p.short_description.length <= BLUEPRINT_LIMITS.shortDescriptionMax);
    assert.ok(p.full_description.length > 0 && p.full_description.length <= BLUEPRINT_LIMITS.fullDescriptionMax);
    assert.ok((p.subcategory || '').length > 0 && (p.subcategory || '').length <= BLUEPRINT_LIMITS.subcategoryMax);
    assert.ok(p.moq.length > 0 && p.moq.length <= BLUEPRINT_LIMITS.moqMax);
    assert.ok(p.seo_title.length > 0 && p.seo_title.length <= BLUEPRINT_LIMITS.seoTitleMax);
    assert.ok(p.seo_description.length > 0 && p.seo_description.length <= BLUEPRINT_LIMITS.seoDescMax);
    assert.ok((p.seo_keywords || '').length > 0 && (p.seo_keywords || '').length <= BLUEPRINT_LIMITS.seoKeywordsMax);

    assert.equal(p.export_specs?.hsCode || '', '', `Seed HS code must remain empty until Admin verifies on ${p.slug}`);
    assert.equal(Boolean(p.export_specs?.isVerifiedHsCode), false, `Seed HS code cannot be pre-verified on ${p.slug}`);
    assert.ok(entry.specifications.length >= 3, `Expected technical specifications on ${p.slug}`);

    if (p.category_slug === 'salt-cooking-collection') {
      assert.notEqual(
        p.primary_image,
        CAT_IMAGES.edibleChunks,
        `Cooking slab ${p.slug} must not reuse edible chunks image`
      );
    }

    if (p.primary_image.startsWith('/src/assets/')) {
      const diskPath = path.resolve(process.cwd(), p.primary_image.slice(1));
      assert.ok(fs.existsSync(diskPath), `Missing image asset on disk for ${p.slug}: ${p.primary_image}`);
    }
  }
});

test('every one of all 109 products has valid packaging rules and existing image assets', () => {
  const pkgSlugs = new Set<string>();
  const packagingByProduct = new Map<string, number>();

  for (const pk of ALL_PRODUCT_PACKAGING) {
    assert.ok(!pkgSlugs.has(pk.slug), `Duplicate packaging slug: ${pk.slug}`);
    pkgSlugs.add(pk.slug);
    assert.ok(pk.moq >= 1, `Invalid MOQ on packaging ${pk.slug}`);
    assert.ok(pk.weightKg > 0, `Invalid weightKg on packaging ${pk.slug}`);
    assert.ok(pk.moqBySize.length >= 1, `Missing moqBySize on packaging ${pk.slug}`);
    for (const rule of pk.moqBySize) {
      assert.ok(rule.sizeLabel.length > 0);
      assert.ok(rule.moq >= 1);
      assert.ok(rule.weightKg > 0);
    }
    for (const img of pk.images) {
      if (img.url.startsWith('/src/assets/')) {
        const diskPath = path.resolve(process.cwd(), img.url.slice(1));
        assert.ok(fs.existsSync(diskPath), `Missing packaging asset on disk: ${img.url}`);
      }
    }
    if (pk.isActive) {
      packagingByProduct.set(pk.productSlug, (packagingByProduct.get(pk.productSlug) || 0) + 1);
    }
  }

  for (const entry of ALL_CATALOG_PRODUCTS) {
    const count = packagingByProduct.get(entry.product.slug) || 0;
    assert.ok(count >= 1, `Product ${entry.product.slug} (${entry.product.sku}) has zero active packagings`);
  }
});

test('all 109 products and all 15 edible SKUs use completely isolated packaging image slots (zero shared stock pkg_* photos)', () => {
  const edibleProducts = ALL_CATALOG_PRODUCTS.filter(
    (entry) => entry.product.category_slug === 'edible-himalayan-pink-salt'
  );
  assert.equal(edibleProducts.length, 15, 'Expected all 15 Edible Himalayan Pink Salt products');

  for (const entry of ALL_CATALOG_PRODUCTS) {
    for (const url of entry.gallery) {
      assert.ok(
        !LEGACY_SHARED_PACKAGING_IMAGES.has(url),
        `Product gallery on ${entry.product.slug} must not reuse shared stock packaging photo: ${url}`
      );
    }
  }

  for (const pk of ALL_PRODUCT_PACKAGING) {
    assert.equal(
      pk.images.length,
      0,
      `Seed packaging ${pk.slug} for ${pk.productSlug} must initialize empty so admin uploads per product stay independent`
    );
    assert.ok(
      pk.slug.startsWith(pk.productSlug),
      `Packaging slug ${pk.slug} must be namespaced to product ${pk.productSlug}`
    );
  }

  for (const edible of edibleProducts) {
    const pkgs = ALL_PRODUCT_PACKAGING.filter((p) => p.productSlug === edible.product.slug);
    assert.ok(pkgs.length >= 8, `Expected dedicated packaging set on edible product ${edible.product.slug}`);
  }
});

test('mapDocToProductPackaging strips legacy shared stock URLs while preserving per-product uploaded photos', () => {
  const mappedLegacy = mapDocToProductPackaging(
    'himalayan-pink-salt-extra-fine-standup-zipper-pouch',
    {
      slug: 'himalayan-pink-salt-extra-fine-standup-zipper-pouch',
      productSlug: 'himalayan-pink-salt-extra-fine',
      name: 'Stand-up Zipper Pouch',
      images: [
        { view: 'front', url: '/src/assets/images/pkg_standup_pouch_1796272075648.jpg', alt: 'Legacy' },
        { view: 'back', url: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==', alt: 'Custom Back' },
        { view: 'side', url: 'https://cdn.example.com/extra-fine-side.jpg', alt: 'Custom Side' },
      ],
    },
    0
  );

  assert.equal(mappedLegacy.images.length, 2);
  assert.equal(mappedLegacy.images.some((i) => i.url.includes('pkg_standup_pouch')), false);
  assert.equal(mappedLegacy.images[0].view, 'back');
  assert.equal(mappedLegacy.images[1].view, 'side');

  const customPkgs = buildStandardPackagingsForProduct('my-custom-pink-salt', 'edible-himalayan-pink-salt');
  assert.ok(customPkgs.length >= 9);
  assert.ok(customPkgs.every((pk) => pk.productSlug === 'my-custom-pink-salt' && pk.images.length === 0));
});
