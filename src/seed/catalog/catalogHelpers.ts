import type {
  Product,
  ProductExportSpecs,
  ProductFaqItem,
  ProductPackagingItem,
} from '../../types/raya';

export interface CatalogProductDetail {
  product: Product;
  gallery: string[];
  specifications: Array<{ spec_key: string; spec_value: string; unit: string }>;
}

// Product & Category photography assets
export const CAT_IMAGES = {
  edibleExtraFine: '/src/assets/images/edible_extra_fine_1796272076674.jpg',
  edibleFine: '/src/assets/images/salt_fine_granules_1795883456404.jpg',
  edibleCoarse: '/src/assets/images/edible_coarse_crystals_1796272076131.jpg',
  edibleHerbs: '/src/assets/images/edible_gourmet_herbs_1796272076536.jpg',
  edibleChunks: '/src/assets/images/salt_chunks_blocks_1795883456518.jpg',
  heroSalt: '/src/assets/images/hero_himalayan_salt_1795883456386.jpg',
  saltLamp: '/src/assets/images/himalayan_salt_lamp_1795883455844.jpg',
  candleHolders: '/src/assets/images/cat_candle_holders_1796267914175.jpg',
  bowlsServeware: '/src/assets/images/cat_bowls_serveware_1796267914343.jpg',
  tilesBricks: '/src/assets/images/cat_salt_tiles_bricks_1796267916684.jpg',
  cookingSlab: '/src/assets/images/cooking_salt_slab_1796293448923.jpg',
  bathSpa: '/src/assets/images/cat_bath_spa_salt_1796267915530.jpg',
  saltDecor: '/src/assets/images/cat_decorative_salt_1796267915737.jpg',
  animalLicks: '/src/assets/images/cat_animal_salt_licks_1796267915427.jpg',
  mineBulk: '/src/assets/images/himalayan_salt_mine_1795883456622.jpg',
} as const;

// Packaging photography assets (used ONLY where authentically matched!)
export const PKG_IMAGES = {
  standupPouch: '/src/assets/images/pkg_standup_pouch_1796272075648.jpg',
  glassJar: '/src/assets/images/pkg_glass_jar_shaker_1796272077128.jpg',
  bulk25kg: '/src/assets/images/pkg_bulk_25kg_sack_1796272076548.jpg',
  fibcJumbo: '/src/assets/images/pkg_fibc_jumbo_bag_1796293448879.jpg',
  lampFoamBox: '/src/assets/images/pkg_lamp_foam_box_1796293448478.jpg',
  tileCrate: '/src/assets/images/pkg_tile_crate_pallet_1796293448903.jpg',
  bathSpaSet: '/src/assets/images/pkg_bath_spa_set_1796293447702.jpg',
  animalLickShrink: '/src/assets/images/pkg_animal_lick_block_1796293449460.jpg',
} as const;

export interface ProductSeedConfig {
  id: number;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  sku: string;
  subcategory: string;
  name: string;
  slug: string;
  shortDescription: string;
  fullDescription: string;
  textureGrainSize: string;
  naturalColorAppearance: string;
  ingredientsComposition: string;
  wholesaleInfo: string;
  storageInstructions: string;
  shelfLife: string;
  qaDocumentation: string;
  grades: string[];
  variations: string[];
  packagingNames: string[];
  applications: string[];
  moq: string;
  primaryImage: string;
  gallery: string[];
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  specifications: Array<{ spec_key: string; spec_value: string; unit: string }>;
  exportSpecs: ProductExportSpecs;
  faqs: ProductFaqItem[];
  featured?: boolean;
  sortOrder: number;
}

export function buildCatalogEntry(cfg: ProductSeedConfig): CatalogProductDetail {
  return {
    product: {
      id: cfg.id,
      category_id: cfg.categoryId,
      category_name: cfg.categoryName,
      category_slug: cfg.categorySlug,
      sku: cfg.sku,
      subcategory: cfg.subcategory,
      name: cfg.name,
      slug: cfg.slug,
      short_description: cfg.shortDescription,
      full_description: cfg.fullDescription,
      texture_grain_size: cfg.textureGrainSize,
      natural_color_appearance: cfg.naturalColorAppearance,
      ingredients_composition: cfg.ingredientsComposition,
      wholesale_info: cfg.wholesaleInfo,
      storage_instructions: cfg.storageInstructions,
      shelf_life: cfg.shelfLife,
      qa_documentation: cfg.qaDocumentation,
      grades_json: JSON.stringify(cfg.grades),
      variations_json: JSON.stringify(cfg.variations),
      packaging_options_json: JSON.stringify(cfg.packagingNames),
      applications_json: JSON.stringify(cfg.applications),
      moq: cfg.moq,
      origin: 'Khewra Salt Range, Punjab, Pakistan',
      primary_image: cfg.primaryImage,
      seo_title: cfg.seoTitle,
      seo_description: cfg.seoDescription,
      seo_keywords: cfg.seoKeywords,
      private_label_enabled: true,
      export_specs: {
        ...cfg.exportSpecs,
        origin: cfg.exportSpecs.origin || 'Pakistan (Khewra Salt Range)',
        hsCode: '',
        isVerifiedHsCode: false,
      },
      faqs: cfg.faqs,
      is_published: 1,
      featured: cfg.featured === false ? 0 : 1,
      view_count: 0,
      quote_count: 0,
      sort_order: cfg.sortOrder,
    },
    gallery: cfg.gallery,
    specifications: cfg.specifications,
  };
}

// Category-specific packaging builders (zero cross-category mismatched photos; empty images render Admin Upload Slots)

export function buildLampPackagings(productSlug: string, defaultUnitKg = 3.0): ProductPackagingItem[] {
  const safeKg = Math.max(0.4, defaultUnitKg);
  const weightLabel = `${safeKg.toFixed(safeKg < 1 ? 2 : 1)} kg unit`;
  return [
    {
      slug: `${productSlug}-epe-gift-box`,
      productSlug,
      name: 'Die-Cut Corrugated Retail Box + EPE Foam',
      packagingType: 'retail',
      material: '5-Ply Full-Color Printed Carton + Custom-Molded High-Density EPE Foam Shell + Shrink Film + Silica Gel',
      weightsAvailable: [weightLabel, 'Deluxe Corded Kit'],
      defaultWeight: weightLabel,
      weightKg: safeKg + 0.35,
      dimensions: '210 × 210 × 310 mm',
      description: 'Double shrink-wrapped lamp crystal nestled in custom shock-absorbent EPE foam with cord & spare bulb compartment.',
      images: [
        {
          view: 'front',
          url: PKG_IMAGES.lampFoamBox,
          alt: `${productSlug} EPE Foam Protective Retail Lamp Box`,
        },
      ],
      moq: 200,
      moqUnit: 'lamps',
      moqBySize: [
        { sizeLabel: weightLabel, moq: 200, weightKg: safeKg + 0.35 },
        { sizeLabel: 'Deluxe Corded Kit', moq: 200, weightKg: safeKg + 0.45 },
      ],
      pricingMode: 'quote',
      customBrandingAvailable: true,
      privateLabelAvailable: true,
      specifications: [
        { spec_key: 'Moisture Barrier', spec_value: 'Double Shrink-Wrap + Desiccant Pack', unit: 'Protection' },
        { spec_key: 'Drop Protection', spec_value: '25 mm Molded EPE Collar', unit: 'Shock' },
      ],
      sortOrder: 1,
      isActive: true,
    },
    {
      slug: `${productSlug}-ecommerce-mailer`,
      productSlug,
      name: 'ISTA-3A E-Commerce Kraft Mailer Carton',
      packagingType: 'retail',
      material: 'Reinforced Double-Wall Unbleached Kraft Mailer + 360° Honeycomb Edge Guards',
      weightsAvailable: [weightLabel],
      defaultWeight: weightLabel,
      weightKg: safeKg + 0.45,
      dimensions: '225 × 225 × 330 mm',
      description: 'Parcel-ready Amazon FBA & DTC ship-alone box engineered for heavy courier drops.',
      images: [],
      moq: 200,
      moqUnit: 'units',
      moqBySize: [{ sizeLabel: weightLabel, moq: 200, weightKg: safeKg + 0.45 }],
      pricingMode: 'quote',
      customBrandingAvailable: true,
      privateLabelAvailable: true,
      specifications: [{ spec_key: 'Wall Grade', spec_value: 'ECT-44 Double-Wall Kraft', unit: 'Box' }],
      sortOrder: 2,
      isActive: true,
    },
    {
      slug: `${productSlug}-master-pallet-crate`,
      productSlug,
      name: '4–8 Unit Master Export Carton on Pallet',
      packagingType: 'bulk',
      material: 'Heavy-Duty Export Master Carton (4–8 Lamps) Strapped on Heat-Treated ISPM-15 Pallet',
      weightsAvailable: ['Master Case (~18–26 kg)'],
      defaultWeight: 'Master Case (~18–26 kg)',
      weightKg: 22,
      dimensions: '520 × 440 × 340 mm',
      description: 'Wholesale distributor master case pack optimizing 20ft & 40ft container payload.',
      images: [],
      moq: 10,
      moqUnit: 'cases',
      moqBySize: [{ sizeLabel: 'Master Case (~18–26 kg)', moq: 10, weightKg: 22 }],
      pricingMode: 'quote',
      customBrandingAvailable: true,
      privateLabelAvailable: true,
      specifications: [{ spec_key: 'Container Fit', spec_value: '~1,800–3,200 Units / 20ft FCL', unit: 'Load' }],
      sortOrder: 3,
      isActive: true,
    },
  ];
}

export function buildCandleHolderPackagings(productSlug: string, defaultUnitKg = 1.2): ProductPackagingItem[] {
  const label = `${defaultUnitKg.toFixed(1)} kg unit`;
  return [
    {
      slug: `${productSlug}-individual-inner-box`,
      productSlug,
      name: 'Individual Partitioned Gift Box (Shrink-Wrapped)',
      packagingType: 'retail',
      material: 'Micro-Flute Corrugated Gift Box + Bubble Sleeve + Sealed Poly Shrink',
      weightsAvailable: [label, 'Gift Set of 2'],
      defaultWeight: label,
      weightKg: defaultUnitKg + 0.12,
      dimensions: '115 × 115 × 130 mm',
      description: 'Individual protective sleeve keeping crystal edges dry and chip-free for boutique retail.',
      images: [],
      moq: 500,
      moqUnit: 'pieces',
      moqBySize: [
        { sizeLabel: label, moq: 500, weightKg: defaultUnitKg + 0.12 },
        { sizeLabel: 'Gift Set of 2', moq: 500, weightKg: defaultUnitKg * 2 + 0.2 },
      ],
      pricingMode: 'quote',
      customBrandingAvailable: true,
      privateLabelAvailable: true,
      specifications: [{ spec_key: 'Humidity Guard', spec_value: 'Shrink Film + Desiccant Sachet', unit: 'Seal' }],
      sortOrder: 1,
      isActive: true,
    },
    {
      slug: `${productSlug}-master-carton-bulk`,
      productSlug,
      name: '12–24 Piece Partitioned Wholesale Master Carton',
      packagingType: 'bulk',
      material: '5-Ply Export Master Carton with Egg-Crate Corrugated Dividers on Pallet',
      weightsAvailable: ['24-Piece Master Carton (~28 kg)'],
      defaultWeight: '24-Piece Master Carton (~28 kg)',
      weightKg: 28,
      dimensions: '460 × 350 × 280 mm',
      description: 'High-density wholesale export carton protecting Hospitality & Spa supply shipments.',
      images: [],
      moq: 10,
      moqUnit: 'cartons',
      moqBySize: [{ sizeLabel: '24-Piece Master Carton (~28 kg)', moq: 10, weightKg: 28 }],
      pricingMode: 'quote',
      customBrandingAvailable: true,
      privateLabelAvailable: true,
      specifications: [{ spec_key: 'Units / Master', spec_value: '12 or 24 Pieces', unit: 'Pack' }],
      sortOrder: 2,
      isActive: true,
    },
  ];
}

export function buildBowlServewarePackagings(productSlug: string, defaultUnitKg = 2.0): ProductPackagingItem[] {
  const label = `${defaultUnitKg.toFixed(1)} kg set`;
  return [
    {
      slug: `${productSlug}-foam-gift-box`,
      productSlug,
      name: 'Molded Foam Retail Culinary Gift Box',
      packagingType: 'retail',
      material: 'Food-Contact Sealed Film + Custom Cut EPE Foam + Full-Color Kitchenware Sleeve',
      weightsAvailable: [label],
      defaultWeight: label,
      weightKg: defaultUnitKg + 0.28,
      dimensions: '260 × 260 × 125 mm',
      description: 'Shock-shielded culinary gift packaging complete with food-contact care leaflet.',
      images: [],
      moq: 250,
      moqUnit: 'sets',
      moqBySize: [{ sizeLabel: label, moq: 250, weightKg: defaultUnitKg + 0.28 }],
      pricingMode: 'quote',
      customBrandingAvailable: true,
      privateLabelAvailable: true,
      specifications: [{ spec_key: 'Food Wrapping', spec_value: 'Virgin BPA-Free Shrink Seal', unit: 'Hygiene' }],
      sortOrder: 1,
      isActive: true,
    },
    {
      slug: `${productSlug}-hospitality-bulk-case`,
      productSlug,
      name: '6-Set Hospitality & Restaurant Master Crate',
      packagingType: 'bulk',
      material: 'Reinforced Double-Wall Master Case with Individual Corner Buffers on ISPM-15 Pallet',
      weightsAvailable: ['6-Unit Case (~14–22 kg)'],
      defaultWeight: '6-Unit Case (~14–22 kg)',
      weightKg: 18,
      dimensions: '540 × 380 × 360 mm',
      description: 'Commercial kitchenware palletized case preventing hairline salt fracture in ocean transit.',
      images: [],
      moq: 10,
      moqUnit: 'cases',
      moqBySize: [{ sizeLabel: '6-Unit Case (~14–22 kg)', moq: 10, weightKg: 18 }],
      pricingMode: 'quote',
      customBrandingAvailable: true,
      privateLabelAvailable: true,
      specifications: [{ spec_key: 'Pallet Stacking', spec_value: 'Strapped Corner-Protected Tier', unit: 'Logistics' }],
      sortOrder: 2,
      isActive: true,
    },
  ];
}

export function buildTileBrickPackagings(productSlug: string, defaultBundleKg = 22): ProductPackagingItem[] {
  const bundleLabel = `${defaultBundleKg} kg Shrink Bundle (10 pcs)`;
  return [
    {
      slug: `${productSlug}-shrink-bundle-pack`,
      productSlug,
      name: 'Corner-Guarded Shrink-Wrapped Contractor Pack',
      packagingType: 'retail',
      material: 'Heavy Shrink-Wrap Bundle with High-Impact Corner Edge Protectors + Foam Interleaving',
      weightsAvailable: [bundleLabel],
      defaultWeight: bundleLabel,
      weightKg: defaultBundleKg,
      dimensions: '220 × 220 × 260 mm',
      description: 'Ready-to-carry installer packs keeping precision diamond-sawed brick edges completely chip-free.',
      images: [
        {
          view: 'front',
          url: PKG_IMAGES.tileCrate,
          alt: `${productSlug} Crated Tile & Brick Bundles`,
        },
      ],
      moq: 40,
      moqUnit: 'bundles',
      moqBySize: [{ sizeLabel: bundleLabel, moq: 40, weightKg: defaultBundleKg }],
      pricingMode: 'quote',
      customBrandingAvailable: true,
      privateLabelAvailable: true,
      specifications: [{ spec_key: 'Edge Guard', spec_value: 'EPE Foam Sheets Between Bricks', unit: 'Protection' }],
      sortOrder: 1,
      isActive: true,
    },
    {
      slug: `${productSlug}-ispm15-wooden-crate`,
      productSlug,
      name: 'ISPM-15 Heat-Treated Wooden Pallet Crate',
      packagingType: 'bulk',
      material: 'ISPM-15 Fumigated / Heat-Treated Timber Crate lined with Moisture PE Film & Strapping',
      weightsAvailable: ['1,000 kg Standard Crate (~20 m²)', '1,200 kg Project Crate'],
      defaultWeight: '1,000 kg Standard Crate (~20 m²)',
      weightKg: 1000,
      dimensions: '1,100 × 1,100 × 900 mm',
      description: 'Forklift-ready architectural stone export crate preventing shifting on ocean freight.',
      images: [
        {
          view: 'front',
          url: PKG_IMAGES.tileCrate,
          alt: `${productSlug} ISPM-15 Wooden Pallet Crate`,
        },
      ],
      moq: 1,
      moqUnit: 'crates',
      moqBySize: [
        { sizeLabel: '1,000 kg Standard Crate (~20 m²)', moq: 1, weightKg: 1000 },
        { sizeLabel: '1,200 kg Project Crate', moq: 1, weightKg: 1200 },
      ],
      pricingMode: 'quote',
      customBrandingAvailable: false,
      privateLabelAvailable: true,
      specifications: [{ spec_key: 'Phytosanitary Stamp', spec_value: 'IPPC ISPM-15 Heat Treated', unit: 'Compliance' }],
      sortOrder: 2,
      isActive: true,
    },
  ];
}

export function buildCookingSlabPackagings(productSlug: string, defaultUnitKg = 3.2): ProductPackagingItem[] {
  const unitLabel = `${defaultUnitKg.toFixed(1)} kg pack`;
  return [
    {
      slug: `${productSlug}-sleeve-gift-box`,
      productSlug,
      name: 'Shrink-Sealed Sleeve Gift Box + Care Guide',
      packagingType: 'retail',
      material: 'Shrink-Wrapped Block + 15 mm EPE Perimeter Frame + Full-Color Gift Box with Heating Guide',
      weightsAvailable: [unitLabel],
      defaultWeight: unitLabel,
      weightKg: defaultUnitKg + 0.25,
      dimensions: '320 × 220 × 70 mm',
      description: 'Turnkey retail BBQ/kitchen box detailing slow-preheating care instructions on inner & outer panels.',
      images: [],
      moq: 300,
      moqUnit: 'units',
      moqBySize: [{ sizeLabel: unitLabel, moq: 300, weightKg: defaultUnitKg + 0.25 }],
      pricingMode: 'quote',
      customBrandingAvailable: true,
      privateLabelAvailable: true,
      specifications: [{ spec_key: 'Printed Insert', spec_value: 'Bilingual Seasoning & Heating Guide', unit: 'OEM' }],
      sortOrder: 1,
      isActive: true,
    },
    {
      slug: `${productSlug}-master-export-case`,
      productSlug,
      name: '6-Unit Export Master Carton (Heavy Duty)',
      packagingType: 'bulk',
      material: 'Double-Wall Corrugated Master Carton Strapped on ISPM-15 Pallet',
      weightsAvailable: ['6-Block Case (~20 kg)'],
      defaultWeight: '6-Block Case (~20 kg)',
      weightKg: 20,
      dimensions: '350 × 250 × 440 mm',
      description: 'Wholesale export case engineered for culinary chains and hardware BBQ retailers.',
      images: [],
      moq: 10,
      moqUnit: 'cases',
      moqBySize: [{ sizeLabel: '6-Block Case (~20 kg)', moq: 10, weightKg: 20 }],
      pricingMode: 'quote',
      customBrandingAvailable: true,
      privateLabelAvailable: true,
      specifications: [{ spec_key: 'Units / Pallet', spec_value: '240–360 Slabs / Pallet', unit: 'Load' }],
      sortOrder: 2,
      isActive: true,
    },
  ];
}

export function buildBathSpaPackagings(productSlug: string, isSolidStone = false): ProductPackagingItem[] {
  return [
    {
      slug: `${productSlug}-spa-jar-pouch`,
      productSlug,
      name: isSolidStone ? 'Velvet Pouch / Cosmetic Box' : 'Frosted Cosmetic Jar & Kraft Spa Pouch',
      packagingType: 'retail',
      material: 'Cosmetic-Grade UV-Resistant Frosted Glass/PET Jar or Kraft Moisture-Lock Stand-Up Pouch',
      weightsAvailable: isSolidStone ? ['250 g stone', '500 g set'] : ['500 g', '1 kg', '2 kg'],
      defaultWeight: isSolidStone ? '250 g stone' : '500 g',
      weightKg: isSolidStone ? 0.25 : 0.5,
      dimensions: '150 × 220 × 80 mm',
      description: 'Luxury spa aesthetic keeping essential botanical oils and bath crystals aromatic and clump-free.',
      images: isSolidStone
        ? []
        : [
            {
              view: 'front',
              url: PKG_IMAGES.bathSpaSet,
              alt: `${productSlug} Frosted Bath Jar & Spa Pouch`,
            },
          ],
      moq: 500,
      moqUnit: isSolidStone ? 'pieces' : 'jars / pouches',
      moqBySize: isSolidStone
        ? [
            { sizeLabel: '250 g stone', moq: 500, weightKg: 0.25 },
            { sizeLabel: '500 g set', moq: 500, weightKg: 0.5 },
          ]
        : [
            { sizeLabel: '500 g', moq: 500, weightKg: 0.5 },
            { sizeLabel: '1 kg', moq: 500, weightKg: 1.0 },
            { sizeLabel: '2 kg', moq: 500, weightKg: 2.0 },
          ],
      pricingMode: 'quote',
      customBrandingAvailable: true,
      privateLabelAvailable: true,
      specifications: [{ spec_key: 'Cosmetic Barrier', spec_value: 'Moisture + Essential Oil Lock Seal', unit: 'Formula' }],
      sortOrder: 1,
      isActive: true,
    },
    {
      slug: `${productSlug}-25kg-spa-pail-sack`,
      productSlug,
      name: '25 kg Commercial Resort Spa Sack / HDPE Pail',
      packagingType: 'bulk',
      material: '25 kg Heavy PP Sack + Inner PE Liner or Sealed Stackable White HDPE Spa Bucket',
      weightsAvailable: ['25 kg', '20 kg Pail'],
      defaultWeight: '25 kg',
      weightKg: 25,
      dimensions: '760 × 480 × 120 mm',
      description: 'Direct bulk refill format for five-star resort hydrotherapy pools, salons, and private-label fillers.',
      images: [
        {
          view: 'front',
          url: PKG_IMAGES.bulk25kg,
          alt: `${productSlug} 25 kg Bulk Export Sack`,
        },
      ],
      moq: 10,
      moqUnit: 'bags',
      moqBySize: [
        { sizeLabel: '25 kg', moq: 10, weightKg: 25 },
        { sizeLabel: '20 kg Pail', moq: 10, weightKg: 20 },
      ],
      pricingMode: 'quote',
      customBrandingAvailable: true,
      privateLabelAvailable: true,
      specifications: [{ spec_key: 'Bulk MOQ', spec_value: '10 Bags / Pails (200–250 kg)', unit: 'MOQ' }],
      sortOrder: 2,
      isActive: true,
    },
  ];
}

export function buildDecorPackagings(productSlug: string, defaultUnitKg = 2.5): ProductPackagingItem[] {
  const label = `${defaultUnitKg.toFixed(1)} kg piece`;
  return [
    {
      slug: `${productSlug}-foam-sculpture-box`,
      productSlug,
      name: 'Custom-Molded Styrofoam & Gift Presentation Box',
      packagingType: 'retail',
      material: 'Double Shrink-Wrapped Carving + Two-Piece Molded Foam Cavity + Full-Color Display Box',
      weightsAvailable: [label],
      defaultWeight: label,
      weightKg: defaultUnitKg + 0.35,
      dimensions: '240 × 200 × 320 mm',
      description: 'Precision-cushioned sculpture box engineered to protect delicate carved facets, ears, trunks, and wings.',
      images: [],
      moq: 200,
      moqUnit: 'pieces',
      moqBySize: [{ sizeLabel: label, moq: 200, weightKg: defaultUnitKg + 0.35 }],
      pricingMode: 'quote',
      customBrandingAvailable: true,
      privateLabelAvailable: true,
      specifications: [{ spec_key: 'Cavity Armor', spec_value: 'Two-Piece Contoured EPS / EPE Shell', unit: 'Protection' }],
      sortOrder: 1,
      isActive: true,
    },
    {
      slug: `${productSlug}-pallet-master-case`,
      productSlug,
      name: '6-Piece Master Export Carton on Pallet',
      packagingType: 'bulk',
      material: '5-Ply Master Export Carton on Corner-Braced ISPM-15 Pallets',
      weightsAvailable: ['6-Piece Case (~16–24 kg)'],
      defaultWeight: '6-Piece Case (~16–24 kg)',
      weightKg: 20,
      dimensions: '520 × 420 × 360 mm',
      description: 'Wholesale gift-shop and interior staging master carton.',
      images: [],
      moq: 10,
      moqUnit: 'cases',
      moqBySize: [{ sizeLabel: '6-Piece Case (~16–24 kg)', moq: 10, weightKg: 20 }],
      pricingMode: 'quote',
      customBrandingAvailable: true,
      privateLabelAvailable: true,
      specifications: [{ spec_key: 'Pallet Stability', spec_value: 'Zero Double-Stack Crushing', unit: 'Transit' }],
      sortOrder: 2,
      isActive: true,
    },
  ];
}

export function buildAnimalLickPackagings(productSlug: string, defaultUnitKg = 3.0): ProductPackagingItem[] {
  const unitLabel = `${defaultUnitKg.toFixed(1)} kg block`;
  return [
    {
      slug: `${productSlug}-shrink-rope-pack`,
      productSlug,
      name: 'Individual Heavy Shrink-Film + Belly Brand Label',
      packagingType: 'retail',
      material: 'Thick Punctured-Resistant POF Shrink Wrap + Waterproof Veterinary Label + Natural Sisal/Hemp Rope',
      weightsAvailable: [unitLabel],
      defaultWeight: unitLabel,
      weightKg: defaultUnitKg + 0.05,
      dimensions: '180 × 150 × 120 mm',
      description: 'Weather-tight individual pasture pack ready for equestrian tack stores and farm retail shelves.',
      images: [
        {
          view: 'front',
          url: PKG_IMAGES.animalLickShrink,
          alt: `${productSlug} Shrink-Wrapped Animal Salt Lick Block with Rope`,
        },
      ],
      moq: 250,
      moqUnit: 'blocks',
      moqBySize: [{ sizeLabel: unitLabel, moq: 250, weightKg: defaultUnitKg + 0.05 }],
      pricingMode: 'quote',
      customBrandingAvailable: true,
      privateLabelAvailable: true,
      specifications: [{ spec_key: 'Cordage', spec_value: 'Braided Natural Sisal / Poly Rope (Included)', unit: 'Mounting' }],
      sortOrder: 1,
      isActive: true,
    },
    {
      slug: `${productSlug}-agro-pallet-bulk`,
      productSlug,
      name: '1,000 kg Agricultural Bulk Carton / Pallet Load',
      packagingType: 'bulk',
      material: 'Reinforced 4-Block Master Cartons stacked 1,000 kg net onto Heat-Treated ISPM-15 Pallet',
      weightsAvailable: ['4-Block Heavy Carton', '1,000 kg Agro Pallet'],
      defaultWeight: '4-Block Heavy Carton',
      weightKg: Math.max(10, defaultUnitKg * 4),
      dimensions: '400 × 300 × 220 mm',
      description: 'Wholesale agri-supply export carton optimized for feed warehouses and rural distributors.',
      images: [
        {
          view: 'front',
          url: PKG_IMAGES.animalLickShrink,
          alt: `${productSlug} Livestock Salt Lick Block`,
        },
      ],
      moq: 10,
      moqUnit: 'cartons',
      moqBySize: [
        { sizeLabel: '4-Block Heavy Carton', moq: 10, weightKg: Math.max(10, defaultUnitKg * 4) },
        { sizeLabel: '1,000 kg Agro Pallet', moq: 1, weightKg: 1000 },
      ],
      pricingMode: 'quote',
      customBrandingAvailable: true,
      privateLabelAvailable: true,
      specifications: [{ spec_key: 'Pallet Density', spec_value: 'Up to 24 MT per 20ft FCL', unit: 'Load' }],
      sortOrder: 2,
      isActive: true,
    },
  ];
}

export function buildIndustrialPackagings(productSlug: string): ProductPackagingItem[] {
  return [
    {
      slug: `${productSlug}-25kg-pp-sack`,
      productSlug,
      name: '25 kg Industrial PP Woven Bag (Lined / Unlined)',
      packagingType: 'bulk',
      material: 'Heavy-Duty 90gsm Woven Polypropylene Bag + Optional Inner LDPE Moisture Liner',
      weightsAvailable: ['25 kg'],
      defaultWeight: '25 kg',
      weightKg: 25,
      dimensions: '760 × 480 × 120 mm',
      description: 'Export standard 25 kg sack engineered for palletized or loose container stuffing (up to 1,040 bags / 20ft FCL).',
      images: [
        {
          view: 'front',
          url: PKG_IMAGES.bulk25kg,
          alt: `${productSlug} 25 kg PP Woven Bag`,
        },
      ],
      moq: 40,
      moqUnit: 'bags',
      moqBySize: [{ sizeLabel: '25 kg', moq: 40, weightKg: 25 }],
      pricingMode: 'quote',
      customBrandingAvailable: true,
      privateLabelAvailable: true,
      specifications: [{ spec_key: '20ft FCL Payload', spec_value: '25–26 MT Loose / 20–22 MT Palletized', unit: 'Container' }],
      sortOrder: 1,
      isActive: true,
    },
    {
      slug: `${productSlug}-50kg-pp-sack`,
      productSlug,
      name: '50 kg High-Payload Export Sack',
      packagingType: 'bulk',
      material: 'Double-Stitched Heavy PP Woven Bag with Stenciled Lot & Grade Marking',
      weightsAvailable: ['50 kg'],
      defaultWeight: '50 kg',
      weightKg: 50,
      dimensions: '920 × 560 × 150 mm',
      description: 'Cost-optimized 50 kg commercial sack for water treatment plants, tanneries, and municipal tenders.',
      images: [
        {
          view: 'front',
          url: PKG_IMAGES.bulk25kg,
          alt: `${productSlug} 50 kg Export Sack`,
        },
      ],
      moq: 20,
      moqUnit: 'bags',
      moqBySize: [{ sizeLabel: '50 kg', moq: 20, weightKg: 50 }],
      pricingMode: 'quote',
      customBrandingAvailable: true,
      privateLabelAvailable: true,
      specifications: [{ spec_key: 'Minimum Run', spec_value: '20 Bags (1 MT)', unit: 'MOQ' }],
      sortOrder: 2,
      isActive: true,
    },
    {
      slug: `${productSlug}-1000kg-fibc-jumbo`,
      productSlug,
      name: '1,000 kg – 1,250 kg FIBC Jumbo Super Sack',
      packagingType: 'bulk',
      material: 'UV-Stabilized 4-Loop Woven PP Bulk Bag + Duffle Top + Bottom Discharge Spout',
      weightsAvailable: ['1,000 kg (1 MT)', '1,250 kg (1.25 MT)'],
      defaultWeight: '1,000 kg (1 MT)',
      weightKg: 1000,
      dimensions: '950 × 950 × 1,250 mm',
      description: 'Industrial bulk super sack for continuous conveyor hoppers and automated brine tanks.',
      images: [
        {
          view: 'front',
          url: PKG_IMAGES.fibcJumbo,
          alt: `${productSlug} 1,000 kg FIBC Jumbo Super Sack`,
        },
      ],
      moq: 10,
      moqUnit: 'totes',
      moqBySize: [
        { sizeLabel: '1,000 kg (1 MT)', moq: 10, weightKg: 1000 },
        { sizeLabel: '1,250 kg (1.25 MT)', moq: 10, weightKg: 1250 },
      ],
      pricingMode: 'quote',
      customBrandingAvailable: false,
      privateLabelAvailable: true,
      specifications: [{ spec_key: 'Safety Factor', spec_value: '5:1 Single-Trip Certified Loops', unit: 'SWL' }],
      sortOrder: 3,
      isActive: true,
    },
  ];
}
