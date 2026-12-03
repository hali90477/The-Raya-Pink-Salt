import type { ProductPackagingItem } from '../../types/raya';
import {
  buildBowlServewarePackagings,
  buildCatalogEntry,
  buildTileBrickPackagings,
  CAT_IMAGES,
  PKG_IMAGES,
  type CatalogProductDetail,
} from './catalogHelpers';

// Category 4: Salt Bowls & Serveware (12 Products: RY-BW-01 .. RY-BW-12)
const BOWL_CONFIGS: Array<{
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
    sku: 'RY-BW-01',
    slug: 'salt-bowls-serveware',
    name: 'Solid Carved Deep Pink Salt Mixing & Salad Bowl',
    sub: 'Culinary Bowls',
    short: 'Heavy food-contact solid Khewra salt bowl imparting natural trace salinity to tossed salads, ceviche, and fresh fruit.',
    full: 'Hand-lathed from dense food-grade Himalayan halite without artificial glazes, RY-BW-01 chills beautifully in the refrigerator and gently seasons crisp greens, melon salads, or cured carpaccio simply through brief contact during serving.',
    dimensions: 'Diameter 20–22 cm · Depth 9 cm',
    unitKg: 2.8,
  },
  {
    sku: 'RY-BW-02',
    slug: 'serveware-oval-serving-platter',
    name: 'Oblong Chilled Sushi & Tapas Salt Serving Platter',
    sub: 'Platters & Trays',
    short: 'Boat-shaped honed salt serving dish engineered for nigiri sushi, sashimi flights, and restaurant appetizer courses.',
    full: 'Diamond-sawed and hand-contoured with gently raised lip edges, this food-safe platter holds pre-chilled seafood crisp at the table while lending delicate mineral salinity.',
    dimensions: 'Length 28 cm · Width 15 cm · Thickness 3.5 cm',
    unitKg: 2.4,
  },
  {
    sku: 'RY-BW-03',
    slug: 'serveware-round-charger-plate',
    name: 'Round Honed Gourmet Salt Dinner Charger Plate',
    sub: 'Platters & Trays',
    short: 'Polished circular culinary presentation plate ideal for chilled desserts, oysters, and artisanal hors d’oeuvres.',
    full: 'Sleek flat eating deck framed by a subtly beveled outer rim, allowing fine-dining chefs to chill plates for tableside sashimi or caramel chocolate tastings.',
    dimensions: 'Diameter 23 cm · Thickness 2.8 cm',
    unitKg: 2.1,
  },
  {
    sku: 'RY-BW-04',
    slug: 'serveware-tequila-shot-glasses',
    name: 'Hand-Lathed Pink Salt Tequila Shot Glasses (Set of 4)',
    sub: 'Barware & Drinkware',
    short: 'Machined solid Himalayan pink salt tasting tumblers removing the need for separate salted glass rims.',
    full: 'Bored smoothly inside dense pink halite cylinders, these reusable shot vessels add an authentic savory mineral sip to agave tequila, mezcal flights, and citrus shooters. Includes carved acacia tray option.',
    dimensions: 'Height 8 cm · Dia 5 cm · Vol ~45 ml (4 pcs)',
    unitKg: 1.4,
  },
  {
    sku: 'RY-BW-05',
    slug: 'serveware-mortar-pestle-heavy',
    name: 'Heavy Monolithic Pink Salt Mortar & Pestle Grinder',
    sub: 'Kitchen Prepware',
    short: 'Dense rock salt apothecary mortar paired with a turned salt pestle that infuses pure mineral seasoning into herbs and salsas.',
    full: 'Unlike porous stone or glazed ceramic, pounding roasted garlic, basil leaves, or whole peppercorns inside a solid salt mortar gently seasons pastes directly with micro-mineral dust.',
    dimensions: 'Mortar Dia 13 cm × H 10 cm · Pestle 15 cm',
    unitKg: 2.6,
  },
  {
    sku: 'RY-BW-06',
    slug: 'serveware-mini-dip-pinch-bowls',
    name: 'Nested Condiment & Salt Pinch Bowls (4-Piece Set)',
    sub: 'Culinary Bowls',
    short: 'Petite lathe-turned pink salt pinch pots and condiment dishes sized for tabletop olive oils, soy sauces, and spices.',
    full: 'Sold in coordinated multi-bowl gift sleeves for home cooks and dining rooms, each smooth cup stacks neatly beside spice sets or sushi settings.',
    dimensions: 'Diameter 8 cm · Height 4.5 cm (Set of 4)',
    unitKg: 1.1,
  },
  {
    sku: 'RY-BW-07',
    slug: 'serveware-wine-bottle-chiller',
    name: 'Carved Salt Wine & Champagne Bottle Chiller Cylinder',
    sub: 'Barware & Drinkware',
    short: 'Thick-walled natural mineral thermal sleeve keeping pre-chilled wine or prosecco crisp on tables without dripping.',
    full: 'Pre-chilled in freezer or fridge prior to dinner service, this dense solid halite cylinder acts as an architectural thermal insulator with striking rose glow.',
    dimensions: 'Outer Dia 14 cm · Inner Bore 10.5 cm · H 18 cm',
    unitKg: 3.4,
  },
  {
    sku: 'RY-BW-08',
    slug: 'serveware-lemon-rimmed-drink-coaster',
    name: 'Hand-Polished Pink Salt Beverage Coasters (Set of 4)',
    sub: 'Barware & Drinkware',
    short: 'Square chamfered natural mineral stone drink coasters fitted with protective felt or cork underside pads.',
    full: 'Highlighting marbled coral striations inside compact honed slabs, complete with non-scratch cork base pads protecting dining wood veneers.',
    dimensions: '9.5 × 9.5 × 1.8 cm each (Set of 4)',
    unitKg: 1.5,
  },
  {
    sku: 'RY-BW-09',
    slug: 'serveware-butter-dish-block',
    name: 'Solid Pink Salt French-Style Salted Butter Keeper',
    sub: 'Kitchen Prepware',
    short: 'Hollowed rectangular mineral salt cradle naturally firming and lightly brining softened unsalted gourmet butter.',
    full: 'Built for bakery restaurants and breakfast hospitality boards, placing chilled farmstead butter onto raw Khewra stone creates an aromatic delicate brine crust.',
    dimensions: '15 × 10 × 4.5 cm',
    unitKg: 1.3,
  },
  {
    sku: 'RY-BW-10',
    slug: 'serveware-scalloped-fruit-basin',
    name: 'Wide Fluted Pink Salt Fruit & Dessert Basin',
    sub: 'Culinary Bowls',
    short: 'Architectural shallow wide centerpiece bowl featuring chiseled rim flutes for citrus fruits, figs, or iced desserts.',
    full: 'Combining sculpted exterior texture with a satin smooth dish cavity, RY-BW-10 stands out on buffet banquet tables and luxury catering spreads.',
    dimensions: 'Diameter 25 cm · Height 8 cm',
    unitKg: 3.3,
  },
  {
    sku: 'RY-BW-11',
    slug: 'serveware-oyster-caviar-bed',
    name: 'Carved Chilled Seafood & Caviar Salt Presentation Bed',
    sub: 'Platters & Trays',
    short: 'Recessed heavy rectangular chilled display tray crafted to hold raw oysters on the half shell or ice-cold canapés.',
    full: 'Designed for coastal oyster bars and banquet caterers, keeping shellfish appetizingly chilled while offering a luminous mineral backdrop.',
    dimensions: '30 × 18 × 4 cm',
    unitKg: 3.6,
  },
  {
    sku: 'RY-BW-12',
    slug: 'serveware-cheese-charcuterie-board',
    name: 'Solid Pink Salt Charcuterie Slab with Brass Handles',
    sub: 'Platters & Trays',
    short: 'Heavy gourmet serving board anchored with brushed steel or brass carrying handles for cold meats, aged cheeses, and figs.',
    full: 'Ready for upscale dining service and holiday gifting, marrying solid rose crystal veining with bolted stainless or brass handles that lift seamlessly onto the table.',
    dimensions: '30 × 20 × 3 cm (Board + Handles)',
    unitKg: 3.9,
  },
];

export const BOWLS_SERVEWARE_PRODUCTS: CatalogProductDetail[] = BOWL_CONFIGS.map((cfg, idx) =>
  buildCatalogEntry({
    id: 401 + idx,
    categoryId: 4,
    categoryName: 'Salt Bowls & Serveware',
    categorySlug: 'salt-bowls-serveware',
    sku: cfg.sku,
    subcategory: cfg.sub,
    name: cfg.name,
    slug: cfg.slug,
    shortDescription: cfg.short,
    fullDescription: cfg.full,
    textureGrainSize: cfg.dimensions,
    naturalColorAppearance: 'Satin-honed coral pink & marbled white translucent stone crystal.',
    ingredientsComposition: '100% Pure Monolithic Food-Contact Himalayan Pink Halite Crystal (Zero Lacquer, Zero Chemical Sealer).',
    wholesaleInfo: 'MOQ 250 individual EPE foam retail boxes or 10 hospitality bulk export cartons (6 sets/case).',
    storageInstructions: 'Keep dry when stored; wrap briefly in food wrap only inside chilled display fridges.',
    shelfLife: 'Long-term reusable kitchenware durability when wiped dry after service.',
    qaDocumentation: 'Food-contact stone inspection & batch drop-test QC logged per export order in Admin.',
    grades: ['Satin Honed Food-Contact Surface', 'Chiseled Outer Rim Finish', 'Chilled Service Grade'],
    variations: ['Custom Laser-Etched Gift Box Sleeve', 'Hospitality Commercial Multipack'],
    packagingNames: ['Molded Foam Retail Culinary Gift Box', '6-Set Hospitality Master Crate'],
    applications: ['Fine dining hospitality presentation', 'Home kitchen & entertaining retail', 'Cocktail barware & seafood displays', 'Gourmet giftware sets'],
    moq: '250 Sets / Pieces (Retail) · 10 Master Cases (Bulk)',
    primaryImage: CAT_IMAGES.bowlsServeware,
    gallery: [CAT_IMAGES.bowlsServeware, CAT_IMAGES.cookingSlab],
    seoTitle: `${cfg.name} Wholesale Exporter | THE RAYA`,
    seoDescription: `${cfg.short} Crafted food-contact solid salt serveware exported directly from Pakistan.`,
    seoKeywords: `himalayan salt bowl, salt serveware wholesale, ${cfg.sku.toLowerCase()}`,
    specifications: [
      { spec_key: 'Dimensions', spec_value: cfg.dimensions, unit: 'Size' },
      { spec_key: 'Unit Weight', spec_value: `${cfg.unitKg.toFixed(1)} kg`, unit: 'Mass' },
      { spec_key: 'Thermal Service', spec_value: 'Chilled to Room Temperature (Not for Oven)', unit: 'Range' },
      { spec_key: 'Food Safety Finish', spec_value: 'Unsealed Raw Food-Contact Halite', unit: 'Hygiene' },
    ],
    exportSpecs: {
      origin: 'Pakistan (Khewra Salt Range)',
      fragilityClass: 'fragile',
      careInstructions: 'Wipe lightly with damp cloth and dry immediately with paper towel. Never soak in standing water or place in dishwashers.',
      netWeightPerUnit: `${cfg.unitKg} kg`,
      grossWeightPerUnit: `${(cfg.unitKg + 0.30).toFixed(2)} kg (with EPE foam box)`,
      dimensions: cfg.dimensions,
      cartonSpecs: 'Corrugated 5-ply export cartons with perimeter foam shielding',
      unitsPerCarton: '6 sets per master carton',
      palletization: 'Heat-treated ISPM-15 export pallets',
      leadTime: '16–22 days production',
      bulkAvailable: true,
      shippingMethods: 'Sea Freight (FCL / LCL), Air Freight, Express Courier',
      tradeDocuments: 'Commercial Invoice, Packing List, Certificate of Origin',
      coaAvailable: false,
    },
    faqs: [
      {
        question: 'How should hospitality kitchens clean solid salt bowls and shot glasses?',
        answer: 'Rinse briefly or wipe immediately with a damp sponge and pat bone dry with a clean towel. Salt is naturally antimicrobial so dish soap and dishwashers are never used.',
      },
    ],
    sortOrder: 300 + idx,
  })
);

export const BOWLS_SERVEWARE_PACKAGING: ProductPackagingItem[] = BOWL_CONFIGS.flatMap((cfg) =>
  buildBowlServewarePackagings(cfg.slug, cfg.unitKg)
);

// Category 5: Salt Tiles & Panels (10 Products: RY-TL-01 .. RY-TL-10)
const TILE_CONFIGS: Array<{
  sku: string;
  slug: string;
  name: string;
  sub: string;
  short: string;
  full: string;
  dimensions: string;
  bundleKg: number;
}> = [
  {
    sku: 'RY-TL-01',
    slug: 'salt-tiles-bricks-wall-panels',
    name: 'Standard Halotherapy Salt Brick (200×100×50 mm)',
    sub: 'Structural Wall Bricks',
    short: 'Classic 50 mm thick diamond-sawed Himalayan pink salt construction brick built for freestanding salt therapy walls and backlit saunas.',
    full: 'Precision milled to ±1.0 mm tolerance for tight mortar-less dry stacking or translucent adhesive bonding. Selected specifically from uniform translucent mineral strata so rear LED backlighting spreads rich glowing warmth evenly across salt cave installations.',
    dimensions: '200 × 100 × 50 mm · ~2.1 kg/pc · ~50 pcs/m²',
    bundleKg: 21,
  },
  {
    sku: 'RY-TL-02',
    slug: 'salt-wall-tile-slim-25mm',
    name: 'Slim Backlit Salt Wall Cladding Tile (200×100×25 mm)',
    sub: 'Backlit Wall Tiles',
    short: 'Half-thickness architectural cladding tile cutting wall load in half while maximizing LED glow transmission.',
    full: 'Engineered at 25 mm profile specifically for drywall-anchored sauna backsplashes, restaurant illuminated bar fronts, and spa accent strips where structural weight savings are essential.',
    dimensions: '200 × 100 × 25 mm · ~1.1 kg/pc · ~50 pcs/m²',
    bundleKg: 22,
  },
  {
    sku: 'RY-TL-03',
    slug: 'salt-square-tile-200x200',
    name: 'Large Square Modular Salt Wall Panel Tile (200×200×25 mm)',
    sub: 'Backlit Wall Tiles',
    short: 'Wide square grid tile minimizing visible joint lines inside contemporary luxury wellness centers and backlit bars.',
    full: 'Diamond-sawed flat on all six faces to build sleek modern grid patterns quickly. Ideal for backlit polycarbonate diffuser frames in fitness recovery studios.',
    dimensions: '200 × 200 × 25 mm · ~2.1 kg/pc · 25 pcs/m²',
    bundleKg: 21,
  },
  {
    sku: 'RY-TL-04',
    slug: 'salt-split-face-3d-brick',
    name: 'Natural Split-Face 3D Textured Wall Brick (200×100×50 mm)',
    sub: 'Architectural Relief Bricks',
    short: 'Sawn flat on rear & stacking edges while preserving rugged crystalline stone texture across the front wall surface.',
    full: 'Creates rich organic light-and-shadow stone depth on feature fireplaces, spa corridors, and halotherapy lounges while keeping stackable flat top/bottom joints.',
    dimensions: '200 × 100 × 45–55 mm · ~2.1 kg/pc',
    bundleKg: 21,
  },
  {
    sku: 'RY-TL-05',
    slug: 'salt-interlocking-tongue-groove',
    name: 'Interlocking Tongue-and-Groove Salt Brick (200×100×50 mm)',
    sub: 'Structural Wall Bricks',
    short: 'Precision channel-milled brick locking securely onto vertical steel rods or interlocking courses without adhesive.',
    full: 'Eliminates vertical mortar gaps inside seismic zones and dry infrared saunas by incorporating hidden aluminum profile channels along longitudinal brick edges.',
    dimensions: '200 × 100 × 50 mm (Milled Channel Groove)',
    bundleKg: 20,
  },
  {
    sku: 'RY-TL-06',
    slug: 'salt-double-brick-heavy-vault',
    name: 'Extra-Thick Double Vault Salt Block (200×100×100 mm)',
    sub: 'Structural Wall Bricks',
    short: 'Heavyweight 100 mm freestanding partition block engineered for load-bearing architectural arches and partitions.',
    full: 'Cut cleanly at double brick depth for double-sided translucent room dividers between massage suites where strength and zero light bleed are critical.',
    dimensions: '200 × 100 × 100 mm · ~4.3 kg/pc',
    bundleKg: 21.5,
  },
  {
    sku: 'RY-TL-07',
    slug: 'salt-framed-led-wall-panel',
    name: 'Pre-Assembled Aluminum Frame Backlit LED Salt Panel',
    sub: 'Modular Pre-Built Panels',
    short: 'Turnkey contractor-ready steel/aluminum framed module containing mounted translucent salt tiles over dimmable LED array.',
    full: 'Slashes on-site sauna contractor installation time by arriving ready to mount onto studs and plug into standard regional dimmer drivers.',
    dimensions: '600 × 600 × 65 mm (Modular Framed Panel)',
    bundleKg: 24,
  },
  {
    sku: 'RY-TL-08',
    slug: 'salt-curved-pillar-column-tile',
    name: 'Radiused Arc Salt Tile for Column Cladding',
    sub: 'Architectural Relief Bricks',
    short: 'Custom beveled & arc-trimmed salt brick engineered to wrap cylindrical structural columns inside hotel spas.',
    full: 'Trapezoidal bevel edges eliminate wide angular gaps when wrapping circular concrete pillars in five-star hospitality lobbies.',
    dimensions: '200 × 100 × 35 mm (15° Bevel Cut)',
    bundleKg: 21,
  },
  {
    sku: 'RY-TL-09',
    slug: 'salt-dry-aging-beef-block',
    name: 'Butcher-Grade Dry-Aging Beef Chamber Salt Brick (200×100×50 mm)',
    sub: 'Dry-Aging Chambers',
    short: 'Selected ultra-dense low-porosity Himalayan halite bricks regulating meat locker humidity and culinary aroma.',
    full: 'Used by commercial steakhouses, gourmet butcheries, and meat curing cabinets to naturally pull ambient moisture and ionize cold dry-aging chambers.',
    dimensions: '200 × 100 × 50 mm · Food-Grade Screened',
    bundleKg: 21,
  },
  {
    sku: 'RY-TL-10',
    slug: 'salt-non-toxic-install-adhesive',
    name: 'Zero-Water Structural Clear Adhesive & Edge Track Kit',
    sub: 'Installation Supplies',
    short: 'Solvent-free anhydrous construction adhesive + aluminum C-channel rails formulated to bond heavy salt bricks without dissolving crystal seams.',
    full: 'Water-based tile mastics melt pink salt joints over time; RY-TL-10 supplies specialized moisture-free polyurethane/MS-polymer bonding tubes alongside corrosion-protected mounting track.',
    dimensions: 'Case of 12 × 310 ml Cartridges + Track',
    bundleKg: 14,
  },
];

export const TILES_BRICKS_PRODUCTS: CatalogProductDetail[] = TILE_CONFIGS.map((cfg, idx) =>
  buildCatalogEntry({
    id: 501 + idx,
    categoryId: 5,
    categoryName: 'Salt Tiles & Panels',
    categorySlug: 'salt-tiles-bricks-wall-panels',
    sku: cfg.sku,
    subcategory: cfg.sub,
    name: cfg.name,
    slug: cfg.slug,
    shortDescription: cfg.short,
    fullDescription: cfg.full,
    textureGrainSize: cfg.dimensions,
    naturalColorAppearance: 'Selected backlit-grade translucent coral rose, amber salmon & natural crystal strata.',
    ingredientsComposition:
      cfg.sku === 'RY-TL-10'
        ? 'Anhydrous Zero-Water MS-Polymer Adhesive & Anodized Aluminum Mounting Channels.'
        : '100% Solid Architectural Grade Khewra Himalayan Salt Block (Precision Diamond-Sawed).',
    wholesaleInfo: 'MOQ 1 ISPM-15 wooden crate (~1,000 kg / ~20 m²) or 40 contractor shrink bundles; FCL container volume pricing supported.',
    storageInstructions: 'Keep crated under waterproof tarpaulin in dry climate-controlled warehouse floors prior to wall installation.',
    shelfLife: 'Permanent architectural mineral fixture indoors (<65% relative humidity).',
    qaDocumentation: 'Diamond-cut ±1.0 mm dimensional tolerances & ISPM-15 heat-treatment crate stamp provided.',
    grades: ['Backlit Translucent Grade A', 'Mixed Vein Wall Grade', 'Dry-Aging Cooler Grade'],
    variations: ['6-Face Smooth Honed', 'Split-Face Front Texture', 'Anodized Frame Channel Ready'],
    packagingNames: ['Corner-Guarded Shrink Contractor Pack', 'ISPM-15 Heat-Treated Wooden Pallet Crate'],
    applications: ['Halotherapy salt caves & wellness clinics', 'Infrared & Finnish sauna feature walls', 'Steakhouse dry-aging beef lockers', 'Illuminated hotel & spa bar facades'],
    moq: '1 Wooden Crate (~1,000 kg / ~20 m²) or 40 Contractor Bundles',
    primaryImage: CAT_IMAGES.tilesBricks,
    gallery: [CAT_IMAGES.tilesBricks, PKG_IMAGES.tileCrate, CAT_IMAGES.mineBulk],
    seoTitle: `${cfg.name} Manufacturer Pakistan | THE RAYA`,
    seoDescription: `${cfg.short} Precision ±1mm architectural cut delivered globally in ISPM-15 wooden crates.`,
    seoKeywords: `himalayan salt bricks, backlit salt tiles, halotherapy salt wall exporter, ${cfg.sku.toLowerCase()}`,
    specifications: [
      { spec_key: 'Dimensions', spec_value: cfg.dimensions.split('·')[0].trim(), unit: 'Cut' },
      { spec_key: 'Tolerance', spec_value: '± 1.0 (Diamond-Sawed Precision)', unit: 'mm' },
      { spec_key: 'Crystal Density', spec_value: '2.16', unit: 'g/cm³' },
      { spec_key: 'Crate Export Prep', spec_value: 'ISPM-15 Timber Crate + Corner Guard + PE Liner', unit: 'Logistics' },
    ],
    exportSpecs: {
      origin: 'Pakistan (Khewra Salt Range)',
      fragilityClass: 'oversized-crate',
      careInstructions: 'Install strictly using anhydrous non-water adhesive or mechanical track framing; keep ventilated away from direct steam-jet outlets.',
      netWeightPerUnit: '1,000 kg standard project crate (~20 m²)',
      grossWeightPerUnit: '1,065 kg crated gross weight',
      dimensions: 'Crate: 1,100 × 1,100 × 900 mm',
      cartonSpecs: 'Heavy shrink bundles cushioned inside ISPM-15 timber pallet crates',
      unitsPerCarton: '10 tiles per contractor pack / 450–900 tiles per crate',
      palletization: 'ISPM-15 IPPC certified fumigated/heat-treated heavy wooden crates',
      leadTime: '14–21 days diamond cutting + crating',
      bulkAvailable: true,
      shippingMethods: 'Sea Freight (LCL Crated / 20ft FCL Container), Air Cargo (Urgent)',
      tradeDocuments: 'Commercial Invoice, Packing List, Certificate of Origin, ISPM-15 Timber Stamp',
      coaAvailable: false,
    },
    faqs: [
      {
        question: 'How many standard 200×100 mm salt bricks are needed per square meter?',
        answer: 'One square meter requires exactly 50 standard bricks (200×100 mm). We recommend ordering 5% spare tiles for wall edge trimming.',
      },
      {
        question: 'Can salt bricks ship LCL without chipping corners?',
        answer: 'Yes. Each 10-brick bundle is shrink-wrapped with foam interleaving and packed tightly inside ISPM-15 wooden crates braced for forklift transit.',
      },
    ],
    sortOrder: 400 + idx,
  })
);

export const TILES_BRICKS_PACKAGING: ProductPackagingItem[] = TILE_CONFIGS.flatMap((cfg) =>
  buildTileBrickPackagings(cfg.slug, cfg.bundleKg)
);
