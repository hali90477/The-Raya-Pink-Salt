import type { ProductPackagingItem } from '../../types/raya';
import {
  buildBathSpaPackagings,
  buildCatalogEntry,
  buildCookingSlabPackagings,
  CAT_IMAGES,
  PKG_IMAGES,
  type CatalogProductDetail,
} from './catalogHelpers';

// Category 6: Salt Cooking Collection (12 Products: RY-CK-01 .. RY-CK-12)
const COOKING_CONFIGS: Array<{
  sku: string;
  slug: string;
  name: string;
  sub: string;
  short: string;
  full: string;
  dimensions: string;
  unitKg: number;
  isAccessory?: boolean;
}> = [
  {
    sku: 'RY-CK-01',
    slug: 'salt-cooking-collection',
    name: 'Rectangle Himalayan Salt Grilling & Searing Slab (30×20×5 cm)',
    sub: 'Grilling & BBQ Slabs',
    short: 'Thick thermal-rated solid Khewra salt grilling block engineered for gas grills, ovens, and tabletop searing.',
    full: 'Quarried from dense fissure-free crystalline pink seams and diamond-cut to 50 mm extra-thick slab geometry, RY-CK-01 retains radiant heat up to 400°C to sear steaks, shrimp, and scallops with delicate, balanced mineral seasoning.',
    dimensions: '30 × 20 × 5 cm · Heavy 50 mm Thermal Block',
    unitKg: 6.4,
  },
  {
    sku: 'RY-CK-02',
    slug: 'cooking-square-plating-block',
    name: 'Square Himalayan Salt Cooking & Serving Block (20×20×4 cm)',
    sub: 'Grilling & BBQ Slabs',
    short: 'Balanced 20×20 cm culinary salt block sized for compact stove burners, sushi service, and cold appetizer plating.',
    full: 'Ideal for individual tableside searing or refrigerated cold service under sashimi, carpaccio, and citrus desserts, with smooth food-contact honed top and bottom faces.',
    dimensions: '20 × 20 × 4 cm',
    unitKg: 3.4,
  },
  {
    sku: 'RY-CK-03',
    slug: 'cooking-round-pizza-grilling-stone',
    name: 'Circular Himalayan Salt Pizza & Hearth Baking Stone (25 cm Dia)',
    sub: 'Grilling & BBQ Slabs',
    short: 'Round 25 cm pink salt baking stone turning homemade flatbreads, roasted veggies, and seared tuna gourmet crisp.',
    full: 'Lathe-finished into an exact circular cooking plate that sits neatly over charcoal kettle grates or outdoor kamado grills without corner hotspots.',
    dimensions: 'Diameter 25 cm · Thickness 4 cm',
    unitKg: 4.2,
  },
  {
    sku: 'RY-CK-04',
    slug: 'cooking-oval-fajita-skillet-tray',
    name: 'Oval Salt Searing Plate in Stainless Steel Cradle Holder',
    sub: 'Framed Cooking Sets',
    short: 'Oval Khewra salt cooking block paired with a custom-fitted brushed 304 stainless-steel serving handle tray.',
    full: 'Combines heavy mineral heat retention with an ergonomic stainless-steel frame fitted with carry handles, simplifying transfer from hot BBQ grates directly to dining tables.',
    dimensions: 'Plate 28 × 18 × 3.8 cm · Frame 304 SS',
    unitKg: 4.1,
  },
  {
    sku: 'RY-CK-05',
    slug: 'cooking-thick-chopping-serving-board',
    name: 'Thick Chamfered Salt Cutting & Charcuterie Curing Slab',
    sub: 'Prep & Curing Slabs',
    short: 'Broad polished mineral prep board infusing fresh herbs, cured salumi, cheeses, and smoked salmon during slicing.',
    full: 'Finished with satin-honed chamfered edges to prevent micro-chipping in busy prep kitchens. Acts as both a chilled charcuterie surface and light curing board.',
    dimensions: '30 × 20 × 3.8 cm (Chamfered)',
    unitKg: 4.8,
  },
  {
    sku: 'RY-CK-06',
    slug: 'cooking-bamboo-framed-salt-plate',
    name: 'Bamboo-Cradled Rectangular Cold & Warm Salt Serving Slab',
    sub: 'Framed Cooking Sets',
    short: 'Polished pink salt block nested inside a moisture-sealed bamboo countertop base for table presentation.',
    full: 'Engineered for retail kitchen gift hampers, pairing an inset crystal slab over warm carbonized bamboo tray framing for sashimi, cheeses, and tapas.',
    dimensions: 'Slab 20 × 20 × 2.5 cm · Bamboo Tray 23 × 23 cm',
    unitKg: 2.5,
  },
  {
    sku: 'RY-CK-07',
    slug: 'cooking-mini-tasting-plates-set',
    name: 'Personal Tapered Appetizer & Sashimi Salt Tiles (Set of 4)',
    sub: 'Prep & Curing Slabs',
    short: 'Set of four palm-sized flat honed pink salt tasting plates for oysters, caviar canapes, and individual steak slices.',
    full: 'Pre-chilled in the freezer or warmed gently to serve individual amuse-bouche bites cleanly at tasting bars and culinary catering banquets.',
    dimensions: '10 × 10 × 2 cm each (Set of 4)',
    unitKg: 1.8,
  },
  {
    sku: 'RY-CK-08',
    slug: 'cooking-trench-juice-grooved-slab',
    name: 'Juice-Grooved Steak Resting & Carving Salt Slab (30×20×5 cm)',
    sub: 'Grilling & BBQ Slabs',
    short: 'Precision edge-channeled thick salt slab capturing flavorful beef jus while subtly seasoning rested ribeye steaks.',
    full: 'CNC-milled with a shallow perimeter juice channel, this steakhouse carving slab keeps counters dry while delicately finishing warm carved cuts.',
    dimensions: '30 × 20 × 5 cm · Perimeter Drip Channel',
    unitKg: 6.1,
  },
  {
    sku: 'RY-CK-09',
    slug: 'cooking-ceramic-burr-table-grinder',
    name: 'Refillable Acacia Wood & Stainless Ceramic Burr Salt Mill',
    sub: 'Grinders & Tabletop Kits',
    short: 'Pre-filled tall gourmet Himalayan coarse crystal salt mill equipped with corrosion-proof ceramic grinding rotor.',
    full: 'Metal-burr pepper grinders oxidize against natural halite moisture; RY-CK-09 installs high-alumina ceramic burrs with 5-click coarseness adjustment filled with optical-sorted 2–4 mm pink crystals.',
    dimensions: 'Height 21 cm · Dia 5.8 cm · Fill 180 g',
    unitKg: 0.45,
    isAccessory: true,
  },
  {
    sku: 'RY-CK-10',
    slug: 'cooking-stainless-grater-zester-set',
    name: 'Micro-Grater & Solid Pink Salt Block Flaking Set',
    sub: 'Grinders & Tabletop Kits',
    short: 'Fine stainless-steel culinary rasp grater bundled with an ergonomic tapered solid pink salt brick for tableside finishing.',
    full: 'Allows chefs and diners to shave airy gossamer salt snow directly over truffle pasta, avocado toast, and grilled seafood directly at the table.',
    dimensions: 'Salt Brick 15 × 7 × 3.5 cm + 304 SS Grater',
    unitKg: 1.1,
    isAccessory: true,
  },
  {
    sku: 'RY-CK-11',
    slug: 'cooking-curved-teppanyaki-plancha',
    name: 'Deep Lipped Teppanyaki & Campfire Roasting Salt Brick Set',
    sub: 'Grilling & BBQ Slabs',
    short: 'Heavy dual-handled campfire roasting brick designed for open charcoal cooking, cedar-plank pairing, and vegetable charring.',
    full: 'Cut cleanly at uniform 50 mm heat capacity to minimize crack propagation across open gas rings when heated gently from low to high flame.',
    dimensions: '25 × 15 × 5 cm (Beveled Grip Edges)',
    unitKg: 4.0,
  },
  {
    sku: 'RY-CK-12',
    slug: 'cooking-double-gift-bbq-kit',
    name: 'Master Chef BBQ Salt Block Gift Bundle (Slab + Holder + Book)',
    sub: 'Framed Cooking Sets',
    short: 'All-in-one gourmet gift pack uniting our 30×20×4 cm salt slab, steel tray handle, spice vial, and slow-heat manual.',
    full: 'Built ready for holiday specialty retail and subscription hamper programs, complete with retail gift sleeve and comprehensive thermal safety booklet.',
    dimensions: 'Box 34 × 24 × 8 cm · Total Kit Weight 5.6 kg',
    unitKg: 5.6,
  },
];

export const COOKING_SLABS_PRODUCTS: CatalogProductDetail[] = COOKING_CONFIGS.map((cfg, idx) =>
  buildCatalogEntry({
    id: 601 + idx,
    categoryId: 6,
    categoryName: 'Cooking Slabs',
    categorySlug: 'salt-cooking-collection',
    sku: cfg.sku,
    subcategory: cfg.sub,
    name: cfg.name,
    slug: cfg.slug,
    shortDescription: cfg.short,
    fullDescription: cfg.full,
    textureGrainSize: cfg.dimensions,
    naturalColorAppearance: 'Dense translucent pink & deep salmon crystal veining screened free of deep fissure cracks.',
    ingredientsComposition: cfg.isAccessory
      ? 'Food-Grade 100% Pure Khewra Pink Salt + Stainless 304 / Ceramic Burr / Hardwood Accents.'
      : '100% Solid Dense Culinary Grade Khewra Himalayan Rock Salt (Unsealed, Unbleached).',
    wholesaleInfo: 'MOQ 300 retail sleeve gift boxes with pre-heating manual or 10 palletized export master cases.',
    storageInstructions: 'Keep bone-dry inside moisture-barrier cartons prior to culinary retail; always air-dry 24 hours between heated cooks.',
    shelfLife: 'Long-term multi-cook culinary durability when pre-heated gradually and kept completely dry.',
    qaDocumentation: 'Food-contact thermal fissure inspection & bilingual slow-preheat care leaflets available via Admin.',
    grades: ['Thermal Cooking Grade A (Dense Seam)', 'Gift Retail Sleeve Grade', 'Hospitality Commercial Bulk'],
    variations: ['Standalone Shrink-Wrapped Block', 'With 304 Stainless Handle Holder', 'Private Label Gift Box + Care Booklet'],
    packagingNames: ['Shrink-Sealed Sleeve Gift Box + Care Guide', '6-Unit Export Master Carton'],
    applications: ['Gas grill & barbecue searing', 'Chilled sushi, sashimi & cheese presentation', 'Fine-dining tableside steak finishing', 'Gourmet kitchenware & BBQ gift hampers'],
    moq: '300 Units (Retail Box) / 10 Master Cartons (Bulk)',
    primaryImage: CAT_IMAGES.cookingSlab,
    gallery: [CAT_IMAGES.cookingSlab, CAT_IMAGES.bowlsServeware, CAT_IMAGES.edibleChunks],
    seoTitle: `${cfg.name} Wholesale Pakistan | THE RAYA`,
    seoDescription: `${cfg.short} Supplied worldwide with shrink sealing, EPE corners, and private-label sleeves.`,
    seoKeywords: `himalayan salt cooking block, salt grilling slab exporter, ${cfg.sku.toLowerCase()}`,
    specifications: [
      { spec_key: 'Dimensions', spec_value: cfg.dimensions.split('·')[0].trim(), unit: 'Size' },
      { spec_key: 'Net Weight', spec_value: `${cfg.unitKg.toFixed(1)} kg approx.`, unit: 'Mass' },
      { spec_key: 'Max Thermal Rating', spec_value: 'Up to 400°C (Gradual 45-Min Preheat)', unit: 'Temp' },
      { spec_key: 'Dishwasher Safe', spec_value: 'No — Scrape & Wipe Damp Sponge Only', unit: 'Care' },
    ],
    exportSpecs: {
      origin: 'Pakistan (Khewra Salt Range)',
      fragilityClass: 'fragile',
      careInstructions:
        'PREHEAT GRADUALLY: 15 min low heat, 15 min medium, 15 min high (up to 400°C). Never submerge hot block in water or place in dishwasher; allow full cool-down then scrape & wipe lightly with damp sponge.',
      netWeightPerUnit: `${cfg.unitKg.toFixed(1)} kg`,
      grossWeightPerUnit: `${(cfg.unitKg + 0.3).toFixed(1)} kg`,
      dimensions: cfg.dimensions,
      cartonSpecs: 'EPE foam-framed gift boxes packed 6 per double-wall export master carton',
      unitsPerCarton: '6 slabs per master carton',
      palletization: 'ISPM-15 export pallets strapped vertically to minimize edge shock',
      leadTime: '14–21 days diamond sawing + EPE packing',
      bulkAvailable: true,
      shippingMethods: 'Sea Freight (FCL / LCL), Air Freight, Express Courier',
      tradeDocuments: 'Commercial Invoice, Packing List, Certificate of Origin, Care Leaflet',
      coaAvailable: true,
    },
    faqs: [
      {
        question: 'How do buyers prevent a cooking salt block from cracking on first use?',
        answer: 'Every block includes clear 3-stage gradual heating instructions (low → medium → high over 45 minutes) so trapped trace moisture vaporizes safely without thermal shock.',
      },
      {
        question: 'Can we print our own recipe card and care instructions inside the retail box?',
        answer: 'Yes. Custom multilingual care booklets, die-cut sleeves, and logo stickers are supported from MOQ 300 units.',
      },
    ],
    sortOrder: 500 + idx,
  })
);

export const COOKING_SLABS_PACKAGING: ProductPackagingItem[] = COOKING_CONFIGS.flatMap((cfg) =>
  buildCookingSlabPackagings(cfg.slug, cfg.unitKg)
);

// Category 7: Bath & Spa Collection (10 Products: RY-SP-01 .. RY-SP-10)
const SPA_CONFIGS: Array<{
  sku: string;
  slug: string;
  name: string;
  sub: string;
  short: string;
  full: string;
  grain: string;
  isSolidStone?: boolean;
}> = [
  {
    sku: 'RY-SP-01',
    slug: 'bath-spa-collection',
    name: 'Pure Natural Himalayan Pink Coarse Bath Soak Crystals (2–5 mm)',
    sub: 'Natural Bath Salts',
    short: 'Unscented mineral-rich rosy coarse bath salt crystals screened cleanly for restorative hydrotherapy and wellness soaks.',
    full: 'Harvested from iron-rich Khewra pink seams and optically screened free of surface dust, RY-SP-01 dissolves warmly inside soaking tubs to nourish bath formulas without synthetic dyes, perfumes, or preservatives.',
    grain: 'Coarse Hydrotherapy Crystals (2.0 – 5.0 mm)',
  },
  {
    sku: 'RY-SP-02',
    slug: 'bath-salt-fine-body-scrub',
    name: 'Ultra-Fine Exfoliating Salt Polish & Body Scrub Grade (40–60 Mesh)',
    sub: 'Exfoliating & Scrub Grades',
    short: 'Gentle rounded-edge micro-fine pink crystals formulated for oil-blended body scrubs, salon pedicures, and exfoliating soaps.',
    full: 'Sieved evenly between 40 and 60 mesh so crystals buff dead skin cleanly without harsh scratching, pairing smoothly with sweet almond, jojoba, or fractionated coconut carrier oils.',
    grain: 'Soft-Touch Micro Scrub Grains (0.25 – 0.45 mm)',
  },
  {
    sku: 'RY-SP-03',
    slug: 'bath-salt-lavender-calm-blend',
    name: 'French Lavender & Chamomile Infused Himalayan Bath Soak',
    sub: 'Botanical Infused Blends',
    short: 'Mineral pink bath salt delicately scented with pure steamed lavender essential oil and dried botanical petals.',
    full: 'Turnkey private-label spa blend combining natural mineral electrolytes with aromatherapy lavender oil inside vapor-barrier jars and kraft pouches to lock fragrance potency across international shipping.',
    grain: 'Medium Bath Crystals (1.5 – 3.5 mm) + Whole Botanical Buds',
  },
  {
    sku: 'RY-SP-04',
    slug: 'bath-salt-eucalyptus-mint-detox',
    name: 'Eucalyptus & Peppermint Muscle Recovery Spa Foot & Bath Soak',
    sub: 'Botanical Infused Blends',
    short: 'Cooling aromatherapy bath mineral soak blended with Australian eucalyptus oil and crisp peppermint leaves.',
    full: 'Popular across sports recovery lounges, reflexology clinics, and men’s grooming sets, providing invigorating herbal vapor inside warm bath or steam-shower trays.',
    grain: 'Medium Crystals (1.5 – 3.0 mm) + Herbal Leaf',
  },
  {
    sku: 'RY-SP-05',
    slug: 'bath-salt-rose-petal-luxury',
    name: 'Damask Rose Petal & Sweet Almond Aromatherapy Pink Salt Blend',
    sub: 'Botanical Infused Blends',
    short: 'Romantic spa crystal infusion dotted with dried Damask rose petals and skin-conditioning almond oil.',
    full: 'Designed for boutique hotel amenities and seasonal gift jars, marrying blush mineral crystals with delicate floral aroma and silky skin hydration.',
    grain: 'Medium-Coarse Crystal (2–4 mm) + Rose Petals',
  },
  {
    sku: 'RY-SP-06',
    slug: 'spa-massage-stones-oval-set',
    name: 'Hand-Polished Oval Pink Salt Massage Stones (Set of 2 / Heated or Cold)',
    sub: 'Spa Treatment Stones',
    short: 'Palm-contoured ultra-smooth mineral stones warmed gently or chilled for reflexology, hot-stone facial, and Swedish massage.',
    full: 'Buffed silk-smooth with zero sharp crystal corners, RY-SP-06 slides smoothly across massage oils while retaining comforting warmth throughout 45-minute spa sessions.',
    grain: 'Flat Contoured Pebble ~8 × 6 × 2.5 cm (~250 g/stone)',
    isSolidStone: true,
  },
  {
    sku: 'RY-SP-07',
    slug: 'spa-heart-deodorant-sole-bar',
    name: 'Carved Oval Natural Mineral Deodorant & Razor Relief Salt Bar',
    sub: 'Spa Treatment Stones',
    short: 'Solid zero-waste mineral crystal bar delivering natural astringent protection and post-shave skin calming.',
    full: 'Hand-shaped into an easy-grip smooth soap-bar profile without aluminum chlorohydrate, synthetic fragrance, or plastic aerosol waste.',
    grain: 'Ergonomic Bar 8.5 × 5.5 × 2.5 cm (~220 g)',
    isSolidStone: true,
  },
  {
    sku: 'RY-SP-08',
    slug: 'spa-foot-detox-dome-pair',
    name: 'Heated Dome Himalayan Salt Foot Detox & Reflexology Resting Blocks',
    sub: 'Spa Treatment Stones',
    short: 'Paired low-profile heated convex pink salt domes where salon clients rest bare feet for warm mineral reflexology.',
    full: 'Engineered with internal UL/CE warming core or standalone oven-warming option for pedicure salons, reflexology parlors, and wellness retreats.',
    grain: '15 cm Convex Foot Rest Pair (~2.2 kg pair)',
    isSolidStone: true,
  },
  {
    sku: 'RY-SP-09',
    slug: 'bath-salt-dead-sea-epsom-blend',
    name: 'Tri-Mineral Recovery Bath Salt (Himalayan + Magnesium Epsom Blend)',
    sub: 'Natural Bath Salts',
    short: 'Balanced mineral bath blend combining Himalayan pink crystal trace iron with cosmetic USP magnesium sulfate flakes.',
    full: 'Created for athletic recovery brands and pharmacy shelves seeking elevated magnesium muscle-soothing label claims alongside pastel pink visual appeal.',
    grain: 'Blended 1–4 mm Mineral & Magnesium Crystals',
  },
  {
    sku: 'RY-SP-10',
    slug: 'spa-pedicure-granules-25kg-bulk',
    name: 'Commercial Salon Pedicure & Floatation Spa Pink Salt (1–2 mm Bulk)',
    sub: 'Exfoliating & Scrub Grades',
    short: 'High-solubility optical-sorted clean fine crystals bulk-packed in 20 kg pails and 25 kg bags for nail bars and float pods.',
    full: 'Triple-washed to eliminate sand residue and protect sensitive jet pumps inside commercial salon pedicure basins and sensory-deprivation floatation spas.',
    grain: 'Washed Quick-Dissolve Granules (1.0 – 2.0 mm)',
  },
];

export const BATH_SPA_PRODUCTS: CatalogProductDetail[] = SPA_CONFIGS.map((cfg, idx) =>
  buildCatalogEntry({
    id: 701 + idx,
    categoryId: 7,
    categoryName: 'Bath & Spa',
    categorySlug: 'bath-spa-collection',
    sku: cfg.sku,
    subcategory: cfg.sub,
    name: cfg.name,
    slug: cfg.slug,
    shortDescription: cfg.short,
    fullDescription: cfg.full,
    textureGrainSize: cfg.grain,
    naturalColorAppearance: 'Clean pale coral, blush rose & botanical petal contrast tones with zero synthetic FD&C dyes.',
    ingredientsComposition:
      '100% Cosmetic-Grade Natural Khewra Halite Crystal; optional pure steam-distilled essential oils and food/cosmetic botanicals.',
    wholesaleInfo: 'MOQ 500 private-label cosmetic jars/pouches or 10 bulk 25 kg sacks / 20 kg sealed HDPE resort pails.',
    storageInstructions: 'Keep air-tight sealed away from sunlight and humidity (<25°C) to preserve natural essential oil bouquet.',
    shelfLife: '24 months for essential-oil infused blends; 36+ months for unscented minerals.',
    qaDocumentation: 'MSDS & Cosmetic Heavy-Metal Skin Safety batch data configurable in Admin Vault.',
    grades: ['Unscented Natural Mineral', 'Pure Botanical Essential Oil Infused', 'Commercial Spa Pump-Safe Clean Wash'],
    variations: ['Frosted Glass / PET Jar', 'Kraft Barrier Tear Pouch', '20 kg Pail / 25 kg Resort Sack'],
    packagingNames: cfg.isSolidStone
      ? ['Velvet Pouch / Cosmetic Box', '25 kg Commercial Resort Spa Sack']
      : ['Frosted Cosmetic Jar & Kraft Spa Pouch', '25 kg Commercial Resort Spa Sack / HDPE Pail'],
    applications: ['Five-star hotel spa hydrotherapy', 'Cosmetic & beauty retail private label', 'Nail salon pedicure & reflexology', 'Home bath gift hampers'],
    moq: '500 Cosmetic Jars / Pouches · 10 Bulk Sacks / Pails',
    primaryImage: CAT_IMAGES.bathSpa,
    gallery: [CAT_IMAGES.bathSpa, PKG_IMAGES.bathSpaSet, CAT_IMAGES.edibleFine],
    seoTitle: `${cfg.name} OEM Exporter | THE RAYA`,
    seoDescription: `${cfg.short} Supplied in frosted spa jars, barrier pouches, and 25 kg bulk bags.`,
    seoKeywords: `himalayan bath salt wholesale, private label spa salt, massage stones pakistan, ${cfg.sku.toLowerCase()}`,
    specifications: [
      { spec_key: 'Particle / Profile', spec_value: cfg.grain, unit: 'Texture' },
      { spec_key: 'Colorants / SLS', spec_value: '0% Artificial Dyes or Detergents', unit: 'Clean Formula' },
      { spec_key: 'Grade Purity', spec_value: 'Cosmetic Spa Screened (97.8%+ NaCl)', unit: 'Purity' },
      { spec_key: 'MOQ Tiers', spec_value: '500 Retail Jars / 10 Bulk Bags', unit: 'MOQ' },
    ],
    exportSpecs: {
      origin: 'Pakistan (Khewra Salt Range)',
      fragilityClass: 'standard',
      careInstructions: cfg.isSolidStone
        ? 'Warm massage stones gently in clean towel warmer or dry oven (<55°C); rinse swiftly and pat bone-dry immediately after treatment.'
        : 'Store sealed in cool dry bathroom pantry away from open shower steam.',
      netWeightPerUnit: cfg.isSolidStone ? '220 g – 500 g' : '500 g – 1 kg (Retail) / 20–25 kg (Bulk)',
      grossWeightPerUnit: cfg.isSolidStone ? '280 g – 580 g' : '580 g – 1.15 kg / 25.2 kg',
      dimensions: 'Spa Box: 150 × 220 × 80 mm | Sack: 760 × 480 × 120 mm',
      cartonSpecs: 'Partitioned inner boxes protecting frosted glass jars or velvet stone sleeves',
      unitsPerCarton: '12 or 24 jars per carton',
      palletization: 'ISPM-15 export pallets; moisture stretch-wrapped',
      leadTime: '14–21 days blending & filling',
      bulkAvailable: true,
      shippingMethods: 'Sea Freight (FCL / LCL), Air Freight, Express Courier',
      tradeDocuments: 'Commercial Invoice, Packing List, Certificate of Origin, Cosmetic MSDS',
      coaAvailable: true,
    },
    faqs: [
      {
        question: 'Can you match our brand fragrance profile (e.g., Lavender, Eucalyptus, Rose)?',
        answer: 'Yes. We blend skin-safe essential oils and botanical buds inside stainless-steel tumblers from 500 jars per scent SKU.',
      },
      {
        question: 'Do your commercial pedicure bath salts clog salon spa pipework?',
        answer: 'No. Our Commercial Spa grades undergo triple washing and insoluble removal for smooth dissolution.',
      },
    ],
    sortOrder: 600 + idx,
  })
);

export const BATH_SPA_PACKAGING: ProductPackagingItem[] = SPA_CONFIGS.flatMap((cfg) =>
  buildBathSpaPackagings(cfg.slug, Boolean(cfg.isSolidStone))
);
