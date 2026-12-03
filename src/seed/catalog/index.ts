import type { ProductPackagingItem } from '../../types/raya';
import {
  DEFAULT_PRODUCT_PACKAGING,
  EDIBLE_HIMALAYAN_PRODUCTS,
  IMG_EDIBLE_FINE,
  IMG_EDIBLE_HERO,
} from '../ediblePinkSaltData';
import { CAT_IMAGES, type CatalogProductDetail } from './catalogHelpers';
import { CANDLE_HOLDERS_PACKAGING, CANDLE_HOLDERS_PRODUCTS, SALT_LAMPS_PACKAGING, SALT_LAMPS_PRODUCTS } from './lampsAndCandles';
import { BOWLS_SERVEWARE_PACKAGING, BOWLS_SERVEWARE_PRODUCTS, TILES_BRICKS_PACKAGING, TILES_BRICKS_PRODUCTS } from './bowlsAndTiles';
import { BATH_SPA_PACKAGING, BATH_SPA_PRODUCTS, COOKING_SLABS_PACKAGING, COOKING_SLABS_PRODUCTS } from './cookingAndSpa';
import {
  ANIMAL_LICKS_PACKAGING,
  ANIMAL_LICKS_PRODUCTS,
  INDUSTRIAL_BULK_PACKAGING,
  INDUSTRIAL_BULK_PRODUCTS,
  SALT_DECOR_PACKAGING,
  SALT_DECOR_PRODUCTS,
} from './decorLicksIndustrial';

export const EDIBLE_ROOT_PRODUCT: CatalogProductDetail = {
  product: {
    id: 1,
    category_id: 1,
    category_name: 'Edible Pink Salt',
    category_slug: 'edible-himalayan-pink-salt',
    sku: 'RY-ED-00',
    subcategory: 'Fine & Extra Fine',
    name: 'Edible Himalayan Pink Salt — Multi-Grade Wholesale Pack',
    slug: 'edible-himalayan-pink-salt',
    short_description:
      'Pure 100% natural food-grade Himalayan pink salt exported across Extra Fine, Fine Table, Coarse Grinder, Gourmet Herb, and Bulk Rock specifications.',
    full_description:
      'Extracted from deep Khewra Salt Range seams and processed in food-grade stainless-steel facilities, THE RAYA Edible Pink Salt preserves trace mineral balance with zero anti-caking ferrocyanides or artificial bleaching. Engineered for mixed-container importers, international food manufacturers, spice packers, and private-label distributors.',
    texture_grain_size: 'Available in 100 Mesh powder, 20–50 Mesh table fine, 2–4 mm grinder crystals, and 2–5 cm Sole chunks.',
    natural_color_appearance: 'Warm natural coral-pink and rose translucent salt strata without artificial colouring.',
    ingredients_composition: '100% Natural Unrefined Halite (Himalayan Rock Salt from Khewra, Pakistan); native trace iron, magnesium, calcium & potassium.',
    wholesale_info:
      'Start small with 500 private-label pouches/jars per grade SKU or 10 bulk bags (25 kg / 50 kg), scaling seamlessly to 20ft/40ft FCL mixed-grade loads.',
    storage_instructions: 'Keep heat-sealed inside cool, dry (<25°C, <60% RH) elevated pallet racking away from moisture.',
    shelf_life: 'Stable natural mineral shelf stability under sealed food-grade barrier protection.',
    qa_documentation: 'Batch COA, sieve reports, and origin dossiers configurable and verified per shipment inside Admin Panel.',
    grades_json: JSON.stringify([
      'Extra Fine Powder (100 Mesh)',
      'Table Fine (20–50 Mesh)',
      'Coarse Grinder (2–4 mm)',
      'Sole Chunks (2–5 cm)',
    ]),
    variations_json: JSON.stringify(['Natural Pure Pink', 'Dark Mineral Rich', 'White Himalayan Salt', 'Herbed & Spiced Blends']),
    packaging_options_json: JSON.stringify([
      'Stand-up Zipper Pouch',
      'Kraft Paper Pouch',
      'Glass Jar',
      'Salt Shaker Bottle',
      '25 kg Bulk Export Bag',
      '1,000 kg FIBC Jumbo Tote',
    ]),
    applications_json: JSON.stringify([
      'Commercial food processing & bakeries',
      'Retail tabletop seasoning & spice mills',
      'Meat curing, fermentation & snack seasoning',
      'Global private-label OEM packaging',
    ]),
    moq: '500 Retail Packs / 10 Bulk Bags (25 kg)',
    origin: 'Khewra Salt Range, Punjab, Pakistan',
    primary_image: IMG_EDIBLE_FINE,
    seo_title: 'Edible Himalayan Pink Salt Exporter from Pakistan | THE RAYA',
    seo_description:
      'Pure 100% natural food-grade Himalayan pink salt exported in extra fine, fine table, coarse crystal, gourmet, and wholesale bulk specifications.',
    seo_keywords: 'edible himalayan pink salt, pakistan salt exporter, wholesale pink salt grades',
    private_label_enabled: true,
    export_specs: {
      origin: 'Pakistan (Khewra Salt Range)',
      hsCode: '',
      isVerifiedHsCode: false,
      fragilityClass: 'standard',
      netWeightPerUnit: '200 g – 1 kg (Retail) / 25 kg – 1,000 kg (Bulk)',
      grossWeightPerUnit: '235 g – 1.15 kg (Retail) / 25.15 kg (Bulk)',
      dimensions: 'Master Carton: 400 × 300 × 260 mm | 25 kg Sack: 760 × 480 × 120 mm',
      cartonSpecs: '5-ply kraft corrugated master cartons with moisture PE barrier liner',
      unitsPerCarton: '12 – 24 retail packs per carton',
      palletization: 'ISPM-15 fumigated/heat-treated pallets; 40 bags = 1,000 kg net',
      leadTime: '14–21 days standard production',
      bulkAvailable: true,
      shippingMethods: 'Sea Freight (FCL / LCL), Air Freight, Express Courier',
      tradeDocuments: 'Commercial Invoice, Packing List, Certificate of Origin',
      coaAvailable: true,
      foodSafetyDocs: 'Admin-verified Certificate of Analysis & hygiene summary upon order',
      certificationsVerified: 'Manage verified credentials directly in Admin Panel',
      countryCompliance: 'Configurable in Admin for buyer destination customs',
    },
    faqs: [
      {
        question: 'Can multiple edible mesh sizes ship together in a single pallet or container?',
        answer: 'Yes. We consolidate Extra Fine, Fine Table, and Coarse Grinder crystals inside one 20ft FCL or LCL palletized shipment.',
      },
      {
        question: 'Where do we check HS codes and verified lab certificates?',
        answer: 'THE RAYA only displays verified HS tariff classifications and laboratory credentials explicitly entered and approved by Admin per destination country.',
      },
    ],
    is_published: 1,
    featured: 1,
    view_count: 0,
    quote_count: 0,
    sort_order: 0,
  },
  gallery: [IMG_EDIBLE_FINE, IMG_EDIBLE_HERO, CAT_IMAGES.mineBulk],
  specifications: [
    { spec_key: 'Mesh Availability', spec_value: '100 Mesh / 20–50 Mesh / 2–4 mm / Chunks', unit: 'Multi-Grade' },
    { spec_key: 'Processing Surface', spec_value: 'Food-Grade Stainless Steel Equipment', unit: 'Hygienic' },
    { spec_key: 'Natural Additives', spec_value: 'None (100% Pure Unrefined Halite)', unit: 'Clean' },
    { spec_key: 'Origin', spec_value: 'Khewra Salt Range, Pakistan', unit: 'Geo' },
  ],
};

// All 109 unique products across all 10 categories
export const ALL_CATALOG_PRODUCTS: CatalogProductDetail[] = [
  EDIBLE_ROOT_PRODUCT,
  ...EDIBLE_HIMALAYAN_PRODUCTS,
  ...SALT_LAMPS_PRODUCTS,
  ...CANDLE_HOLDERS_PRODUCTS,
  ...BOWLS_SERVEWARE_PRODUCTS,
  ...TILES_BRICKS_PRODUCTS,
  ...COOKING_SLABS_PRODUCTS,
  ...BATH_SPA_PRODUCTS,
  ...SALT_DECOR_PRODUCTS,
  ...ANIMAL_LICKS_PRODUCTS,
  ...INDUSTRIAL_BULK_PRODUCTS,
];

// All per-product packaging configs across all 109 products
export const ALL_PRODUCT_PACKAGING: ProductPackagingItem[] = [
  ...DEFAULT_PRODUCT_PACKAGING,
  ...SALT_LAMPS_PACKAGING,
  ...CANDLE_HOLDERS_PACKAGING,
  ...BOWLS_SERVEWARE_PACKAGING,
  ...TILES_BRICKS_PACKAGING,
  ...COOKING_SLABS_PACKAGING,
  ...BATH_SPA_PACKAGING,
  ...SALT_DECOR_PACKAGING,
  ...ANIMAL_LICKS_PACKAGING,
  ...INDUSTRIAL_BULK_PACKAGING,
];

export const REQUIRED_CATEGORY_COUNTS: Record<string, { name: string; required: number }> = {
  'edible-himalayan-pink-salt': { name: 'Edible Pink Salt', required: 15 },
  'himalayan-salt-lamps': { name: 'Salt Lamps', required: 12 },
  'salt-candle-holders': { name: 'Candle Holders', required: 10 },
  'salt-bowls-serveware': { name: 'Bowls & Serveware', required: 12 },
  'salt-tiles-bricks-wall-panels': { name: 'Tiles & Bricks', required: 10 },
  'salt-cooking-collection': { name: 'Cooking Slabs', required: 12 },
  'bath-spa-collection': { name: 'Bath & Spa', required: 10 },
  'decorative-salt-collection': { name: 'Salt Decor', required: 10 },
  'animal-salt-licks': { name: 'Animal Salt Licks', required: 8 },
  'industrial-bulk-salt': { name: 'Industrial & Bulk', required: 10 },
};

export const LEGACY_SUPERSEDED_PRODUCT_SLUGS = new Set<string>(['extra-fine']);

export type { CatalogProductDetail };
