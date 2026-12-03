import type { ProductPackagingItem } from '../../types/raya';
import {
  buildAnimalLickPackagings,
  buildCatalogEntry,
  buildDecorPackagings,
  buildIndustrialPackagings,
  CAT_IMAGES,
  PKG_IMAGES,
  type CatalogProductDetail,
} from './catalogHelpers';

// Category 8: Salt Decor (10 Products: RY-DC-01 .. RY-DC-10)
const DECOR_CONFIGS: Array<{
  sku: string;
  slug: string;
  name: string;
  sub: string;
  short: string;
  full: string;
  dimensions: string;
  unitKg: number;
}> = [
  {
    sku: 'RY-DC-01',
    slug: 'decorative-salt-collection',
    name: 'Hand-Carved Sculptural Himalayan Salt Horse Statue',
    sub: 'Wildlife & Artisan Carvings',
    short: 'Detailed artisan-sculpted galloping horse monument carved cleanly from multi-toned Khewra pink salt crystal.',
    full: 'Hand-chiseled and rasped by heritage stone artisans, RY-DC-01 serves as an executive desk centerpiece or interior display sculpture, resting cleanly on a felt-padded hardwood plinth.',
    dimensions: 'Height 20–24 cm · Width 18 cm · Wood Base',
    unitKg: 3.6,
  },
  {
    sku: 'RY-DC-02',
    slug: 'decor-sculpted-owl-figurine',
    name: 'Carved Crystal Wisdom Owl Salt Decor Figurine',
    sub: 'Wildlife & Artisan Carvings',
    short: 'Charming feather-etched pink salt owl statue celebrating textured natural crystal sparkle for bookshelves and gifting.',
    full: 'Combines crisp carved facial relief with satin-smoothed plumage shading along rosy crystal grain veins, popular in boutique gift stores and library staging.',
    dimensions: 'Height 16–18 cm · Dia 11 cm',
    unitKg: 2.3,
  },
  {
    sku: 'RY-DC-03',
    slug: 'decor-sculpted-elephant-pair',
    name: 'Symbolic Upright-Trunk Pink Salt Elephant Sculpture',
    sub: 'Wildlife & Artisan Carvings',
    short: 'Prosperity-themed carved salt crystal elephant ornament on oiled timber stand for entryways and corporate gifting.',
    full: 'Crafted from rich peach-coral boulders with fine trunk curvature and subtle natural translucency that catches soft daylight or accent lighting.',
    dimensions: 'Height 17 cm · Length 19 cm',
    unitKg: 2.8,
  },
  {
    sku: 'RY-DC-04',
    slug: 'decor-decorative-chunk-bowl-basket',
    name: 'Hammered Wire Hearth Basket Filled with Raw Salt Stones',
    sub: 'Accent Crystal Pieces',
    short: 'No-cord sculptural tabletop wireframe vessel displaying hand-broken sparkling pink rock salt crystals.',
    full: 'Built for daylight console styling, garden patios, and coffee tables where electrical cords are unwanted, adding organic tactile rose crystal texture.',
    dimensions: 'Basket Dia 20 cm · Height 16 cm',
    unitKg: 3.4,
  },
  {
    sku: 'RY-DC-05',
    slug: 'decor-display-sphere-wood-ring',
    name: 'Polished Crystal Salt Sphere on Rosewood Ring Stand',
    sub: 'Geometric Accents',
    short: 'Cordless 15 cm decorative satin pink halite orb cradling cleanly inside a turned hardwood tabletop collar.',
    full: 'Appeals to Scandinavian and minimalist interior designers seeking raw natural stone focal objects alongside books, travertine trays, and brass vases.',
    dimensions: 'Sphere Dia 15 cm · Stand Dia 9 cm',
    unitKg: 3.2,
  },
  {
    sku: 'RY-DC-06',
    slug: 'decor-faceted-obelisk-tower',
    name: 'Honed Faceted Mineral Obelisk Point Tower',
    sub: 'Geometric Accents',
    short: 'Six-sided architectural crystal obelisk highlighting dramatic natural amber-rose banding inside vertical salt facets.',
    full: 'Cut and hand-honed with razor-crisp apex bevels for luxury curio shelves, wellness waiting rooms, and boutique crystal collections.',
    dimensions: 'Height 24 cm · Base 8 × 8 cm',
    unitKg: 2.4,
  },
  {
    sku: 'RY-DC-07',
    slug: 'decor-carved-heart-plinth',
    name: 'Double-Honed Love Heart Pink Salt Sculpture on Timber Plinth',
    sub: 'Seasonal & Gift Ornaments',
    short: 'Smooth puffed mineral crystal heart ornament presented on an engraved hardwood gift base.',
    full: 'Top-selling Valentine’s Day, Mother’s Day, and wedding keepsake silhouette packed cleanly inside cushioned gift presentation cartons.',
    dimensions: 'Width 16 cm · Height 18 cm',
    unitKg: 2.1,
  },
  {
    sku: 'RY-DC-08',
    slug: 'decor-halotherapy-bowl-nuggets',
    name: '10 kg Graded Large Decorative Halotherapy Display Crystal Nuggets',
    sub: 'Accent Crystal Pieces',
    short: 'Hand-graded 4–8 cm shimmering coral salt rocks for hotel lobby dry-basin planters, spa trays, and showcase fills.',
    full: 'Low-dust rinsed decorative crystals ideal for filling architectural glass hurricane vases, decorative dry gardens, and halotherapy booth shelves.',
    dimensions: 'Lump Span 40 – 80 mm · Bulk 10 kg Box',
    unitKg: 10.0,
  },
  {
    sku: 'RY-DC-09',
    slug: 'decor-star-festive-holiday-set',
    name: 'Carved Five-Point Star & Moon Duo Salt Tabletop Ornaments',
    sub: 'Seasonal & Gift Ornaments',
    short: 'Festive celestial crystal desk ornaments hand-finished in frosted pale blush and soft terracotta crystal hues.',
    full: 'Designed for winter holiday gifting, Ramadan/Eid shelf styling, and boutique seasonal displays without fragile battery glass parts.',
    dimensions: 'Star 14 cm · Crescent 15 cm',
    unitKg: 1.9,
  },
  {
    sku: 'RY-DC-10',
    slug: 'decor-bookends-pair-slab',
    name: 'Diamond-Sawed Raw-Edge Himalayan Salt Bookends (Matched Pair)',
    sub: 'Geometric Accents',
    short: 'Heavyweight cut mineral slab bookends combining sawn 90-degree flat edges with raw sparkly rock crystal fronts.',
    full: 'Bottom-fitted with dark cork non-slip mats to anchor tall hardcover libraries cleanly while catching ambient window light.',
    dimensions: '15 × 12 × 7 cm each (Weighted Pair)',
    unitKg: 4.5,
  },
];

export const SALT_DECOR_PRODUCTS: CatalogProductDetail[] = DECOR_CONFIGS.map((cfg, idx) =>
  buildCatalogEntry({
    id: 801 + idx,
    categoryId: 8,
    categoryName: 'Salt Decor',
    categorySlug: 'decorative-salt-collection',
    sku: cfg.sku,
    subcategory: cfg.sub,
    name: cfg.name,
    slug: cfg.slug,
    shortDescription: cfg.short,
    fullDescription: cfg.full,
    textureGrainSize: cfg.dimensions,
    naturalColorAppearance: 'Unique hand-selected rose gold, deep salmon & frosted coral crystal grain patterns.',
    ingredientsComposition: '100% Solid Natural Khewra Rock Salt Crystal (Optional Felt/Cork Pad & Sheesham Stand).',
    wholesaleInfo: 'MOQ 200 individual custom styrofoam gift boxes or 10 export master cases.',
    storageInstructions: 'Display strictly in dry indoor spaces away from condensation; wipe dust lightly with completely dry microfiber brush.',
    shelfLife: 'Long-term ornamental durability indoors.',
    qaDocumentation: 'Molded cavity impact QC & hand-carving inspection tracked in Admin.',
    grades: ['Satin Hand-Honed Polish', 'Raw Split-Crystal Texture', 'Dark Rose Striated Seam'],
    variations: ['Freestanding Stone Finish', 'With Oiled Wood Display Plinth', 'Private Label Gift Box'],
    packagingNames: ['Custom-Molded Styrofoam & Gift Box', '6-Piece Master Export Carton on Pallet'],
    applications: ['Interior staging & home decor boutiques', 'Executive desk & corporate gifting', 'Holiday gift shop shelves', 'Hospitality lobby & spa shelf styling'],
    moq: '200 Pieces (Mixed Carvings Supported) / 10 Master Cases',
    primaryImage: CAT_IMAGES.saltDecor,
    gallery: [CAT_IMAGES.saltDecor, CAT_IMAGES.candleHolders],
    seoTitle: `${cfg.name} Wholesale Pakistan | THE RAYA`,
    seoDescription: `${cfg.short} Molded styrofoam cushioned for damage-free global gift wholesale.`,
    seoKeywords: `himalayan salt sculpture, salt decor ornament exporter, ${cfg.sku.toLowerCase()}`,
    specifications: [
      { spec_key: 'Dimensions', spec_value: cfg.dimensions.split('·')[0].trim(), unit: 'Size' },
      { spec_key: 'Unit Weight', spec_value: `${cfg.unitKg.toFixed(1)} kg approx.`, unit: 'Mass' },
      { spec_key: 'Base Padding', spec_value: 'Cork / Felt Non-Scratch Furniture Guard', unit: 'Detail' },
      { spec_key: 'Impact Shield', spec_value: 'Two-Piece Contoured EPS/EPE Molded Cavity', unit: 'Packing' },
    ],
    exportSpecs: {
      origin: 'Pakistan (Khewra Salt Range)',
      fragilityClass: 'fragile',
      careInstructions: 'Dust with dry soft brush only; never submerge or spray mist onto carved crystal carvings.',
      netWeightPerUnit: `${cfg.unitKg.toFixed(1)} kg`,
      grossWeightPerUnit: `${(cfg.unitKg + 0.35).toFixed(1)} kg`,
      dimensions: cfg.dimensions,
      cartonSpecs: 'Molded protective EPS/EPE cavity gift box packed 6 pcs per master carton',
      unitsPerCarton: '6–8 pieces per master carton',
      palletization: 'ISPM-15 corner-braced export pallets (non-double-stacked)',
      leadTime: '18–24 days artisan carving + molding',
      bulkAvailable: true,
      shippingMethods: 'Sea Freight (FCL / LCL), Air Freight, Express Courier',
      tradeDocuments: 'Commercial Invoice, Packing List, Certificate of Origin',
      coaAvailable: false,
    },
    faqs: [
      {
        question: 'Can intricate carved shapes survive container transit safely?',
        answer: 'Yes. Every carved sculpture is individually shrink-sealed and cradled inside a two-piece contoured foam cavity box inside double-wall master cartons.',
      },
    ],
    sortOrder: 700 + idx,
  })
);

export const SALT_DECOR_PACKAGING: ProductPackagingItem[] = DECOR_CONFIGS.flatMap((cfg) =>
  buildDecorPackagings(cfg.slug, cfg.unitKg)
);

// Category 9: Animal Salt Licks (8 Products: RY-AL-01 .. RY-AL-08)
const LICK_CONFIGS: Array<{
  sku: string;
  slug: string;
  name: string;
  sub: string;
  short: string;
  full: string;
  species: string;
  dimensions: string;
  unitKg: number;
}> = [
  {
    sku: 'RY-AL-01',
    slug: 'animal-salt-licks',
    name: 'Equine Solid Rock Pink Salt Lick on Hemp Hanging Rope (2.5–3 kg)',
    sub: 'Equine & Stables',
    short: 'Weather-hard solid Khewra mineral salt boulder drilled centrally with natural sisal rope for stable & paddock hanging.',
    full: 'Unlike pressed powder licks that dissolve rapidly in rain or crumble under hard equine teeth, RY-AL-01 is quarried straight from solid rock salt seams, discouraging bored stall chewing while replenishing electrolytes naturally.',
    species: 'Horses, Ponies, Donkeys & Endurance Equines',
    dimensions: 'Solid Drilled Lump ~18 × 14 × 11 cm · 2.5–3.0 kg',
    unitKg: 3.0,
  },
  {
    sku: 'RY-AL-02',
    slug: 'animal-lick-heavy-equine-5kg',
    name: 'Heavyweight Saddle & Paddock Equine Salt Lick Block (5 kg)',
    sub: 'Equine & Stables',
    short: 'Extra-large 5 kg drilled hanging pink rock salt block engineered for long turnout seasons and multi-horse pastures.',
    full: 'Selected from dense unfractured mineral seams to withstand outdoor rain and sun exposure while providing vital trace iron, magnesium, and potassium across dry summer grazing.',
    species: 'Horses, Warmbloods & Breeding Mares',
    dimensions: 'Solid Block ~22 × 16 × 13 cm · 5.0 kg',
    unitKg: 5.0,
  },
  {
    sku: 'RY-AL-03',
    slug: 'animal-lick-cattle-dairy-10kg',
    name: 'High-Density Cattle & Dairy Ranch Pink Salt Block (10 kg)',
    sub: 'Cattle & Dairy Farms',
    short: 'Industrial farm-size 10 kg cylindrical or rectangular mineral block built for cattle feedlots and open dairy troughs.',
    full: 'Supports healthy milk yield, rumen hydration, and coat gloss across commercial beef herds and pasture-raised dairy stock without synthetic binders or artificial flavor sprays.',
    species: 'Dairy Cows, Beef Cattle, Buffalo & Bison',
    dimensions: '26 × 18 × 14 cm · 10.0 kg',
    unitKg: 10.0,
  },
  {
    sku: 'RY-AL-04',
    slug: 'animal-lick-cylindrical-hole-spool',
    name: 'Lathe-Turned Cylindrical Post-Mount Salt Lick Wheel (2–4 kg)',
    sub: 'Equine & Stables',
    short: 'Precision-bored cylindrical salt wheel designed to spin freely over wooden fence posts or steel stable bracket pins.',
    full: 'Smooth rounded profile prevents lip abrasion while mounting cleanly over existing standard 25–30 mm ranch stall bracket holders.',
    species: 'Horses, Goats & Captive Zoo Ungulates',
    dimensions: 'Dia 14 cm × Height 13 cm · Center Bore 28 mm',
    unitKg: 3.0,
  },
  {
    sku: 'RY-AL-05',
    slug: 'animal-lick-sheep-goat-1-5kg',
    name: 'Compact Barn & Flock Sheep & Goat Mineral Salt Lick (1.5 kg)',
    sub: 'Sheep, Goats & Small Ruminants',
    short: 'Sized specifically for easy sheep and goat access on low pen rails with double-knotted natural cotton/sisal hanging cord.',
    full: 'Trace mineral supplementation critical for kidding, wool strength, and warm-weather flock hydration inside organic goat dairies and sheep farms.',
    species: 'Sheep, Dairy Goats, Alpacas & Llamas',
    dimensions: '14 × 11 × 9 cm · 1.5 kg',
    unitKg: 1.5,
  },
  {
    sku: 'RY-AL-06',
    slug: 'animal-lick-deer-wildlife-10kg',
    name: 'Deep Forest Wildlife & Deer Mineral Attractant Boulder (10 kg+)',
    sub: 'Wildlife & Game Management',
    short: 'Unbleached raw quarry pink mineral rock boulder engineered for long-lasting wildlife trail and game preserve placement.',
    full: 'Blends naturally into woodland ground terrain while gradually leaching trace sodium and minerals into mineral licks without plastic packaging waste left outdoors.',
    species: 'White-Tail Deer, Elk, Moose & Wildlife Reserves',
    dimensions: 'Irregular Quarry Lump ~10–15 kg',
    unitKg: 10.0,
  },
  {
    sku: 'RY-AL-07',
    slug: 'animal-lick-mineral-pressed-cubic',
    name: 'Compressed Trace-Mineral Square Pasture Brick (2 kg / 5 kg)',
    sub: 'Cattle & Dairy Farms',
    short: 'Uniform hydraulic-compressed natural pink salt cube engineered to lock cleanly into standard barn salt-brick wall holders.',
    full: 'Strict rectangular dimensioning guarantees snug fit inside metal farm feed trays and equestrian tack wall brackets.',
    species: 'Dairy Herds, Calves & Equine Stalls',
    dimensions: '15 × 15 × 10 cm (Square Holder Fit)',
    unitKg: 4.0,
  },
  {
    sku: 'RY-AL-08',
    slug: 'animal-lick-small-pet-rodent-200g',
    name: 'Small Pet Rabbit, Guinea Pig & Hamster Natural Mineral Chew Ring',
    sub: 'Small Pets & Exotic Care',
    short: 'Pet-safe petite solid mineral chew disc on braided natural chew-safe grass cord for hutches and small-animal cages.',
    full: 'Zero artificial food coloring or glue binders—helps wear growing teeth naturally while restoring trace electrolytes for pet rabbits and rodents.',
    species: 'Rabbits, Chinchillas, Guinea Pets & Aviary Birds',
    dimensions: 'Dia 6.5 cm × 2.5 cm · 180–220 g',
    unitKg: 0.25,
  },
];

export const ANIMAL_LICKS_PRODUCTS: CatalogProductDetail[] = LICK_CONFIGS.map((cfg, idx) =>
  buildCatalogEntry({
    id: 901 + idx,
    categoryId: 9,
    categoryName: 'Animal Salt Licks',
    categorySlug: 'animal-salt-licks',
    sku: cfg.sku,
    subcategory: cfg.sub,
    name: cfg.name,
    slug: cfg.slug,
    shortDescription: cfg.short,
    fullDescription: cfg.full,
    textureGrainSize: cfg.dimensions,
    naturalColorAppearance: 'Hard dense rose, coral-orange, and earthy mineral-veined crystalline stone.',
    ingredientsComposition: `100% Natural Unrefined Himalayan Halite Rock Salt (97.0–98.5% NaCl) · Safe for ${cfg.species}.`,
    wholesaleInfo: 'MOQ 250 shrink-wrapped individual retail blocks or 1 ISPM-15 agricultural pallet (~1,000 kg) up to 24 MT FCL.',
    storageInstructions: 'Store stacked pallets indoors under dry shed cover; outdoor blocks resist rain wash-off better than compressed salt.',
    shelfLife: 'Indefinite natural quarry mineral stability.',
    qaDocumentation: 'Agricultural NaCl assay, heavy-metal trace scan & feed safety sheets configurable in Admin.',
    grades: ['Solid Quarried Natural Rock', 'Lathe-Turned Cylindrical Spool', 'Hydraulic Compressed Square Brick'],
    variations: ['Drilled with Hemp / Sisal Rope', 'Plain Un-drilled Pasture Block', 'Private Label Belly Band'],
    packagingNames: ['Individual Heavy Shrink-Film + Belly Brand Label', '1,000 kg Agricultural Bulk Carton / Pallet Load'],
    applications: [`Mineral hydration for ${cfg.species}`, 'Equestrian saddlery & tack retail stores', 'Agricultural & livestock feed distributors', 'Wildlife reserve mineral plots'],
    moq: '250 Blocks / 1 Pallet (~1,000 kg Bulk)',
    primaryImage: CAT_IMAGES.animalLicks,
    gallery: [CAT_IMAGES.animalLicks, PKG_IMAGES.animalLickShrink, CAT_IMAGES.mineBulk],
    seoTitle: `${cfg.name} Wholesale Exporter | THE RAYA`,
    seoDescription: `${cfg.short} Supplied with braided hanging rope and shrink wrap from Pakistan.`,
    seoKeywords: `animal salt lick wholesale, horse salt lick pakistan, livestock mineral lick, ${cfg.sku.toLowerCase()}`,
    specifications: [
      { spec_key: 'Target Livestock Species', spec_value: cfg.species, unit: 'Vet Spec' },
      { spec_key: 'NaCl Mineral Purity', spec_value: '97.0 – 98.5', unit: '%' },
      { spec_key: 'Block Weight', spec_value: `${cfg.unitKg} kg`, unit: 'Nominal' },
      { spec_key: 'Rope Hardware', spec_value: 'Natural Hemp / Sisal / Poly Hanging Cord', unit: 'Included' },
    ],
    exportSpecs: {
      origin: 'Pakistan (Khewra Salt Range)',
      fragilityClass: 'heavy-bulk',
      careInstructions: 'Hang 15–20 cm away from stall wood walls or steel drinking bowls to limit moisture transfer; ensure continuous clean drinking water access for animals.',
      netWeightPerUnit: `${cfg.unitKg} kg block`,
      grossWeightPerUnit: `${(cfg.unitKg + 0.08).toFixed(2)} kg (Shrink Wrapped)`,
      dimensions: cfg.dimensions,
      cartonSpecs: '4-block heavy double-wall agro carton or shrink-wrapped bare pallet blocks',
      unitsPerCarton: '2–6 blocks per heavy carton',
      palletization: '1,000 kg ISPM-15 strapped agro pallets (20–24 MT / 20ft FCL)',
      leadTime: '10–15 days drilling & wrapping',
      bulkAvailable: true,
      shippingMethods: 'Sea Freight (20ft FCL / LCL Pallet), Land/Rail',
      tradeDocuments: 'Commercial Invoice, Packing List, Certificate of Origin, Vet Non-Harm Assay',
      coaAvailable: true,
    },
    faqs: [
      {
        question: 'Why do farmers prefer solid rock salt licks over pressed salt blocks?',
        answer: 'Natural quarried rock salt has crystal density 2.16 g/cm³, so horses cannot easily bite off large chunks and outdoor rain dissolves it 3–4× slower than compressed powder blocks.',
      },
    ],
    sortOrder: 800 + idx,
  })
);

export const ANIMAL_LICKS_PACKAGING: ProductPackagingItem[] = LICK_CONFIGS.flatMap((cfg) =>
  buildAnimalLickPackagings(cfg.slug, cfg.unitKg)
);

// Category 10: Industrial & Bulk Salt (10 Products: RY-IN-01 .. RY-IN-10)
const INDUSTRIAL_CONFIGS: Array<{
  sku: string;
  slug: string;
  name: string;
  sub: string;
  short: string;
  full: string;
  meshSize: string;
  purity: string;
  image: string;
}> = [
  {
    sku: 'RY-IN-01',
    slug: 'industrial-bulk-salt',
    name: 'Industrial Quarry Raw Pink Rock Salt Lumps (10–30 cm)',
    sub: 'Raw Quarry Feedstock',
    short: 'Unprocessed natural Khewra rock salt quarry boulders for chlor-alkali brine dissolution, leather tanneries, and re-grinding plants.',
    full: 'Extracted cleanly from bulk industrial halite seams in the Khewra Salt Range, RY-IN-01 minimizes fines and offers cost-effective tonnage pricing delivered in jumbo super sacks or loose bulk container loads.',
    meshSize: 'Oversized Lumps 100 – 300 mm',
    purity: '96.5 – 98.2% NaCl',
    image: CAT_IMAGES.mineBulk,
  },
  {
    sku: 'RY-IN-02',
    slug: 'industrial-water-softener-crystals',
    name: 'Coarse Water-Softener Ion Exchange Resin Regeneration Salt (4–10 mm)',
    sub: 'Water Treatment & Brine',
    short: 'Low-insoluble coarse screened crystal pebbles formulated for commercial boiler & ion-exchange water softening tanks.',
    full: 'Screened strictly between 4 and 10 mm to prevent brine bridging and channeling inside hospital, textile factory, and municipal reverse-osmosis pre-treatment vessels.',
    meshSize: 'Screened Pebbles 4.0 – 10.0 mm',
    purity: '97.5 – 98.5% NaCl · Low Ca/Mg Hardness',
    image: CAT_IMAGES.edibleChunks,
  },
  {
    sku: 'RY-IN-03',
    slug: 'industrial-deicing-road-salt',
    name: 'Highway & Commercial Runway De-Icing Coarse Grit Salt (1–5 mm)',
    sub: 'De-Icing & Winter Maintenance',
    short: 'Rapid-bite graded coarse grit rock salt stocked by municipal highway contractors, parking lots, and airport apron crews.',
    full: 'Graded mixture blending fine fast-acting melt particles (1 mm) with heavy penetration nuggets (4–5 mm) that stay anchored in high winter winds and scatter evenly from mechanical truck spreaders.',
    meshSize: 'Graded Road Spread 1.0 – 5.0 mm',
    purity: '96.0 – 97.5% NaCl · Free-Flowing Treated Option',
    image: CAT_IMAGES.mineBulk,
  },
  {
    sku: 'RY-IN-04',
    slug: 'industrial-chloralkali-chemical-salt',
    name: 'Washed High-Purity Chlor-Alkali Chemical Industry Salt (1–4 mm)',
    sub: 'Chemical & Process Grade',
    short: 'Hydro-washed, centrifuged low-sulfate halite crystals tailored for caustic soda, soda ash, and chlorine electrolysis brine streams.',
    full: 'Multiple fresh-water brine wash cycles lower calcium, magnesium, and acid-insoluble impurities, protecting costly membrane electrolysis cells.',
    meshSize: 'Washed Crystal Granules 1.0 – 4.0 mm',
    purity: '98.5 – 99.1% Dry Basis NaCl',
    image: CAT_IMAGES.edibleCoarse,
  },
  {
    sku: 'RY-IN-05',
    slug: 'industrial-leather-tannery-curing',
    name: 'Hide Curing & Leather Tannery Preservation Bulk Fine-Medium Salt',
    sub: 'Textile & Tannery Grade',
    short: 'Clean fast-penetrating 10–30 mesh halite crystal engineered for wet-salted bovine and ovine hide dehydration and pickling drums.',
    full: 'Sized so particles draw cellular moisture out of fresh hides swiftly without coarse pebble pitting marks across delicate grain leather faces.',
    meshSize: '10 – 30 Mesh (0.6 – 2.0 mm)',
    purity: '97.0 – 98.0% NaCl',
    image: CAT_IMAGES.edibleFine,
  },
  {
    sku: 'RY-IN-06',
    slug: 'industrial-textile-dye-fixing-salt',
    name: 'Iron-Screened Textile Dye-Bath Fixing & Effluent Industrial Salt',
    sub: 'Textile & Tannery Grade',
    short: 'Low-iron light white/pale mineral industrial fine salt ensuring consistent reactive dye exhaustion on cotton & denim mills.',
    full: 'Magnetically screened white and light seams eliminate stray iron specks inside jet-dye machines, maintaining shade repeatability across commercial fabric dye-houses.',
    meshSize: 'Fine Dye-Bath Crystal 20 – 40 Mesh',
    purity: '98.4%+ NaCl · Ultra-Low Fe (<5 ppm)',
    image: CAT_IMAGES.edibleExtraFine,
  },
  {
    sku: 'RY-IN-07',
    slug: 'industrial-oilfield-drilling-brine',
    name: 'Oilfield Drilling Mud Weighting & Completion Brine Rock Salt',
    sub: 'Energy & Drilling Grade',
    short: 'Fast-dissolving screened halite packed in 1,250 kg sling-lift FIBC totes for saturated kill-fluid and salt-dome mud systems.',
    full: 'Meets oilfield logistics rigor with UV-stabilized waterproof jumbo sacks stacked cleanly at offshore supply bases and desert rig sites.',
    meshSize: 'Fast-Dissolve Drill Granules 0.5 – 3.0 mm',
    purity: '97.5%+ NaCl',
    image: CAT_IMAGES.mineBulk,
  },
  {
    sku: 'RY-IN-08',
    slug: 'industrial-pool-chlorinator-crystal',
    name: 'Swimming Pool Salt-Water Chlorinator Fast-Dissolve Pure Crystals',
    sub: 'Water Treatment & Brine',
    short: 'Ultra-clean dust-free 1–3 mm white/blush crystalline pool salt dissolving instantly over electrolytic chlorine generator cells.',
    full: 'Triple-washed and completely free of copper, iron flocculants, or anti-caking yellow prussiate additives that stain pool plaster or damage chlorinator titanium plates.',
    meshSize: 'Pool Grade Pure Crystal 1.0 – 3.0 mm',
    purity: '99.0%+ Washed NaCl · Zero Staining Metals',
    image: CAT_IMAGES.edibleCoarse,
  },
  {
    sku: 'RY-IN-09',
    slug: 'industrial-animal-feed-premix-powder',
    name: 'Fine Livestock Feed Mill Mineral Premix Bulk Powder (40–60 Mesh)',
    sub: 'Raw Quarry Feedstock',
    short: 'Free-flowing agricultural grade trace mineral pink salt powder mixed straight into poultry, dairy, and cattle TMR feed rations.',
    full: 'Uniform fine sieve distribution prevents settling in giant horizontal ribbon feed mixers while supplying clean bio-available sodium chloride.',
    meshSize: 'Feed Mill Fine 40 – 60 Mesh',
    purity: '97.5% NaCl · Screened Free of Foreign Stone',
    image: CAT_IMAGES.edibleFine,
  },
  {
    sku: 'RY-IN-10',
    slug: 'industrial-repacker-wholesale-chunks',
    name: 'Commercial Re-Packer Graded Pink Crystal Chunks (2–5 cm Bulk Tote)',
    sub: 'Raw Quarry Feedstock',
    short: 'Clean magnetically sorted 2–5 cm solid crystal nuggets shipped in 1 MT FIBC jumbo totes for international grinding & jar filling plants.',
    full: 'Helps overseas brands minimize oceanic dust losses by importing raw crystal chunks cleanly in 25 MT container loads for in-country final milling.',
    meshSize: 'Re-Milling Graded Lumps 20 – 50 mm',
    purity: '97.8 – 98.6% NaCl',
    image: CAT_IMAGES.edibleChunks,
  },
];

export const INDUSTRIAL_BULK_PRODUCTS: CatalogProductDetail[] = INDUSTRIAL_CONFIGS.map((cfg, idx) =>
  buildCatalogEntry({
    id: 1001 + idx,
    categoryId: 10,
    categoryName: 'Industrial & Bulk',
    categorySlug: 'industrial-bulk-salt',
    sku: cfg.sku,
    subcategory: cfg.sub,
    name: cfg.name,
    slug: cfg.slug,
    shortDescription: cfg.short,
    fullDescription: cfg.full,
    textureGrainSize: cfg.meshSize,
    naturalColorAppearance: 'Selected raw white, pale blush, or natural banded rock halite screened for industrial specification.',
    ingredientsComposition: `Natural Industrial Halite (${cfg.purity}); unrefined Khewra geological deposit.`,
    wholesaleInfo: 'MOQ 40 × 25 kg bags, 20 × 50 kg bags (1 MT) or 10 × 1,000 kg FIBC totes; monthly supply capacity 5,000+ MT via Karachi Port.',
    storageInstructions: 'Cover palletized/loose stacked PP woven sacks or UV-stabilized FIBC jumbo totes under weatherproof shed tarps.',
    shelfLife: 'Indefinite industrial shelf stability under dry pallet storage.',
    qaDocumentation: 'Batch NaCl purity assay, moisture %, acid-insoluble matter %, and sieve curve report configurable in Admin.',
    grades: [cfg.meshSize, 'Washed & Centrifuged Option', 'Custom Buyer Mesh Screening'],
    variations: ['25 kg Woven PP Bag', '50 kg High-Payload Export Bag', '1,000–1,250 kg FIBC Super Sack'],
    packagingNames: ['25 kg Industrial PP Woven Bag', '50 kg High-Payload Export Sack', '1,000–1,250 kg FIBC Jumbo Super Sack'],
    applications: ['Water softening & boiler regeneration', 'Chlor-alkali & chemical brine processing', 'Road de-icing & hide curing tanneries', 'Offshore milling & feed pre-mixes'],
    moq: '20 Bags × 50 kg (1 MT) / 10 FIBC Totes / 20ft FCL (25 MT)',
    primaryImage: cfg.image,
    gallery: [cfg.image, PKG_IMAGES.fibcJumbo, PKG_IMAGES.bulk25kg],
    seoTitle: `${cfg.name} Bulk Supplier | THE RAYA`,
    seoDescription: `${cfg.short} Exported in 25 kg, 50 kg sacks & 1,000 kg FIBC jumbo totes from Pakistan.`,
    seoKeywords: `industrial rock salt exporter, bulk water softener salt, fibc jumbo bag salt pakistan, ${cfg.sku.toLowerCase()}`,
    specifications: [
      { spec_key: 'Chemical Purity (NaCl)', spec_value: cfg.purity, unit: 'Assay' },
      { spec_key: 'Particle Mesh / Span', spec_value: cfg.meshSize, unit: 'Grade' },
      { spec_key: 'Moisture Limit', spec_value: '< 0.30', unit: '%' },
      { spec_key: 'Supply Capacity', spec_value: '5,000+ Metric Tons / Month', unit: 'Capacity' },
    ],
    exportSpecs: {
      origin: 'Pakistan (Khewra / Punjab Salt Range)',
      fragilityClass: 'heavy-bulk',
      careInstructions: 'Verify crane sling safe-working-load (5:1 ratio) when lifting 1,000 kg FIBC loops; maintain dry floor dunnage.',
      netWeightPerUnit: '25 kg / 50 kg / 1,000 kg / 1,250 kg',
      grossWeightPerUnit: '25.15 kg / 50.25 kg / 1,003 kg',
      dimensions: '50 kg Bag: 920 × 560 × 150 mm | FIBC: 950 × 950 × 1,250 mm',
      cartonSpecs: '90gsm UV-stabilized woven PP bags or 4-loop duffle-top / spout-bottom FIBC',
      unitsPerCarton: 'Loose container load (520 × 50kg / 20 × 1MT) or 20 ISPM-15 pallets',
      palletization: '20–22 MT palletized or 25–26 MT loose-stuffed per 20ft FCL',
      leadTime: '7–14 days high-volume screening & stuffing',
      bulkAvailable: true,
      shippingMethods: 'Sea Freight (20ft FCL, Bulk Vessel), Rail/Inland',
      tradeDocuments: 'Commercial Invoice, Packing List, Certificate of Origin, Batch Chemical Assay',
      coaAvailable: true,
    },
    faqs: [
      {
        question: 'How many metric tons load inside one 20ft FCL container for industrial salt?',
        answer: 'A standard 20ft dry container carries 25–26 Metric Tons loose-stowed (25 kg or 50 kg sacks), or 20–22 Metric Tons stacked cleanly in 1 MT FIBC totes on ISPM-15 pallets.',
      },
      {
        question: 'Can we purchase mixed industrial sieve sizes in a single FCL?',
        answer: 'Yes. We can split a 20ft FCL container across coarse water-softening crystals and fine tannery or chemical grades with distinct lot stenciling.',
      },
    ],
    sortOrder: 900 + idx,
  })
);

export const INDUSTRIAL_BULK_PACKAGING: ProductPackagingItem[] = INDUSTRIAL_CONFIGS.flatMap((cfg) =>
  buildIndustrialPackagings(cfg.slug)
);
