import type {
  BlogPost,
  Certification,
  DesignTokens,
  ExportDestination,
  NavItem,
  PackagingOption,
  PageSection,
  Product,
  ProductCategory,
  Testimonial,
} from '../types/raya';
import { ALL_CATALOG_PRODUCTS } from './catalog/index';

export const IMG_HERO = '/src/assets/images/hero_himalayan_salt_1795883456386.jpg';
export const IMG_CHUNKS_BLOCKS = '/src/assets/images/salt_chunks_blocks_1795883456518.jpg';
export const IMG_FINE_GRANULES = '/src/assets/images/salt_fine_granules_1795883456404.jpg';
export const IMG_LAMP = '/src/assets/images/himalayan_salt_lamp_1795883455844.jpg';
export const IMG_SHIP = '/src/assets/images/cargo_export_ship_1795883457344.jpg';
export const IMG_MINE = '/src/assets/images/himalayan_salt_mine_1795883456622.jpg';
export const IMG_CAT_CANDLE = '/src/assets/images/cat_candle_holders_1796267914175.jpg';
export const IMG_CAT_BOWLS = '/src/assets/images/cat_bowls_serveware_1796267914343.jpg';
export const IMG_CAT_TILES = '/src/assets/images/cat_salt_tiles_bricks_1796267916684.jpg';
export const IMG_COOKING_SLAB = '/src/assets/images/cooking_salt_slab_1796293448923.jpg';
export const IMG_CAT_SPA = '/src/assets/images/cat_bath_spa_salt_1796267915530.jpg';
export const IMG_CAT_DECOR = '/src/assets/images/cat_decorative_salt_1796267915737.jpg';
export const IMG_CAT_LICKS = '/src/assets/images/cat_animal_salt_licks_1796267915427.jpg';
export const OFFICIAL_LOGO = '/assets/aistudio/file_000000009368820b89c7ec43a7a6edab_d3283cd1.png';

export const DEFAULT_SITE_SETTINGS: Record<string, string> = {
  site_name: 'THE RAYA',
  site_tagline: 'PURE ORIGINS. GLOBAL QUALITY.',
  logo_url: OFFICIAL_LOGO,
  announcement_enabled: '1',
  announcement_text:
    'Exporting 100% Natural Himalayan Pink Salt from Pakistan to the World  ·  International B2B Inquiries Welcome  ·  Custom Private-Label Packaging',
  contact_email: 'info@rayapinksalt.store',
  contact_phone: '+92 322 3895306',
  whatsapp_number: '923223895306',
  whatsapp_enabled: '1',
  business_address: '90 A-Waseem St, Nazir Garden Sociaty, Lahore, Pakistan',
  default_language: 'EN',
  currency_display: 'USD',
  export_countries_stat: '40+',
  satisfaction_stat: '100%',
  experience_stat: '10+',
  seo_default_title: 'THE RAYA — Pure Himalayan Pink Salt Exports from Pakistan',
  seo_default_description:
    'International Himalayan Pink Salt export platform supplying bulk chunks, fine & granular edible grades, salt blocks, lamps, and private-label packaging worldwide.',
  analytics_id: '',
  maintenance_mode: '0',
  social_linkedin: 'https://linkedin.com',
  social_instagram: 'https://instagram.com',
  social_facebook: 'https://facebook.com',
  social_youtube: 'https://youtube.com',
  trusted_partners_json: '[]',
};

export const DEFAULT_DESIGN_TOKENS: DesignTokens = {
  primaryColor: '#6E202A',
  secondaryColor: '#BD7770',
  accentPink: '#D98594',
  blushSurface: '#FAF2F1',
  canvasBg: '#FFFFFF',
  textCharcoal: '#292426',
  mutedText: '#777174',
  headingFont: 'Cormorant Garamond',
  bodyFont: 'Plus Jakarta Sans',
  headingScale: 'standard',
  sectionSpacing: 'comfortable',
  containerWidth: '1200px',
  buttonRadius: '8px',
  cardBorderStyle: 'hairline',
};

export const DEFAULT_NAVIGATION: NavItem[] = [
  { id: 1, location: 'header', label: 'Home', url: '/', parent_id: null, sort_order: 1 },
  { id: 2, location: 'header', label: 'About Us', url: '/about', parent_id: null, sort_order: 2 },
  { id: 3, location: 'header', label: 'Products', url: '/products', parent_id: null, sort_order: 3 },
  { id: 4, location: 'header', label: 'Why Pink Salt', url: '/why-pink-salt', parent_id: null, sort_order: 4 },
  { id: 5, location: 'header', label: 'Export', url: '/export', parent_id: null, sort_order: 5 },
  { id: 6, location: 'header', label: 'Resources', url: '/resources', parent_id: null, sort_order: 6 },
  { id: 7, location: 'header', label: 'Contact Us', url: '/contact', parent_id: null, sort_order: 7 },
];

export const DEFAULT_CATEGORIES: ProductCategory[] = [
  { id: 1, name: 'Edible Pink Salt', slug: 'edible-himalayan-pink-salt', description: 'Extra fine, fine, coarse grains, crystals, and gourmet edible salts.', image_url: IMG_FINE_GRANULES, sort_order: 1, is_active: 1 },
  { id: 2, name: 'Salt Lamps', slug: 'himalayan-salt-lamps', description: 'Artisan-carved natural and geometric salt lamps with UL/CE fittings.', image_url: IMG_LAMP, sort_order: 2, is_active: 1 },
  { id: 3, name: 'Candle Holders', slug: 'salt-candle-holders', description: 'Hand-crafted natural and carved pink salt candle holders.', image_url: IMG_CAT_CANDLE, sort_order: 3, is_active: 1 },
  { id: 4, name: 'Bowls & Serveware', slug: 'salt-bowls-serveware', description: 'Artisanal salt bowls, serving plates, and gourmet platters.', image_url: IMG_CAT_BOWLS, sort_order: 4, is_active: 1 },
  { id: 5, name: 'Tiles & Bricks', slug: 'salt-tiles-bricks-wall-panels', description: 'Precision-cut salt tiles and backlit wall panels for wellness.', image_url: IMG_CAT_TILES, sort_order: 5, is_active: 1 },
  { id: 6, name: 'Cooking Slabs', slug: 'salt-cooking-collection', description: 'Salt cooking slabs, grilling blocks, and gourmet grinders.', image_url: IMG_COOKING_SLAB, sort_order: 6, is_active: 1 },
  { id: 7, name: 'Bath & Spa', slug: 'bath-spa-collection', description: 'Pure Himalayan bath salts, soak crystals, and spa minerals.', image_url: IMG_CAT_SPA, sort_order: 7, is_active: 1 },
  { id: 8, name: 'Salt Decor', slug: 'decorative-salt-collection', description: 'Salt sculptures, crystal spheres, and decorative ornaments.', image_url: IMG_CAT_DECOR, sort_order: 8, is_active: 1 },
  { id: 9, name: 'Animal Salt Licks', slug: 'animal-salt-licks', description: 'Mineral-rich livestock salt licks for horses, cattle, and goats.', image_url: IMG_CAT_LICKS, sort_order: 9, is_active: 1 },
  { id: 10, name: 'Industrial & Bulk', slug: 'industrial-bulk-salt', description: 'Bulk rock salt and industrial grade pink salt for global supply.', image_url: IMG_MINE, sort_order: 10, is_active: 1 },
];

export interface DefaultProductDetail {
  product: Product;
  gallery: string[];
  specifications: Array<{ spec_key: string; spec_value: string; unit: string }>;
}

export const DEFAULT_PRODUCT_DETAILS: DefaultProductDetail[] = ALL_CATALOG_PRODUCTS;

export const DEFAULT_DESTINATIONS: ExportDestination[] = [
  { id: 1, country_name: 'United Arab Emirates', country_code: 'AE', region: 'Middle East', shipping_methods: 'Sea Freight (Jebel Ali), Air Freight', transit_time_days: '7–12 Days', min_order_volume: '1 x 20ft FCL / LCL', notes: 'GCC halal & municipality documentation supported.', map_x: 63, map_y: 46, is_active: 1 },
  { id: 2, country_name: 'United States', country_code: 'US', region: 'North America', shipping_methods: 'Sea Freight (FCL/LCL), Air Express', transit_time_days: '26–35 Days', min_order_volume: '1 x 20ft FCL (24 MT)', notes: 'FDA prior notice & US customs documentation ready.', map_x: 22, map_y: 38, is_active: 1 },
  { id: 3, country_name: 'United Kingdom', country_code: 'GB', region: 'Europe', shipping_methods: 'Sea Freight (Felixstowe/Southampton)', transit_time_days: '22–28 Days', min_order_volume: '1 x 20ft FCL / LCL', notes: 'UK port health & food-grade lab certificates.', map_x: 47, map_y: 28, is_active: 1 },
  { id: 4, country_name: 'Germany', country_code: 'DE', region: 'Europe', shipping_methods: 'Sea Freight (Hamburg/Bremerhaven)', transit_time_days: '21–27 Days', min_order_volume: '1 x 20ft FCL', notes: 'EU food safety & heavy-metal batch test sheets.', map_x: 51, map_y: 29, is_active: 1 },
  { id: 5, country_name: 'Saudi Arabia', country_code: 'SA', region: 'Middle East', shipping_methods: 'Sea Freight (Jeddah/Dammam)', transit_time_days: '9–14 Days', min_order_volume: '1 x 20ft FCL', notes: 'SFDA & SABER compliant packing lists.', map_x: 59, map_y: 47, is_active: 1 },
  { id: 6, country_name: 'Japan', country_code: 'JP', region: 'Asia Pacific', shipping_methods: 'Sea Freight (Tokyo/Osaka), Air', transit_time_days: '18–24 Days', min_order_volume: '10 MT LCL / FCL', notes: 'Optical color-sorted low-insoluble edible grades.', map_x: 84, map_y: 39, is_active: 1 },
  { id: 7, country_name: 'Australia', country_code: 'AU', region: 'Oceania', shipping_methods: 'Sea Freight (Sydney/Melbourne)', transit_time_days: '20–26 Days', min_order_volume: '1 x 20ft FCL', notes: 'Biosecurity & fumigation certificates included.', map_x: 84, map_y: 74, is_active: 1 },
  { id: 8, country_name: 'Canada', country_code: 'CA', region: 'North America', shipping_methods: 'Sea Freight (Vancouver/Montreal)', transit_time_days: '28–36 Days', min_order_volume: '1 x 20ft FCL', notes: 'CFIA-ready bilingual labeling for private label.', map_x: 21, map_y: 27, is_active: 1 },
];

export const DEFAULT_PACKAGING: PackagingOption[] = [
  { id: 1, name: 'Retail Stand-Up Zip Pouches', category_type: 'Retail & Private Label', sizes_available: '250g, 500g, 1 kg, 2 kg', material: 'Food-grade laminated matte PET/PE barrier pouch with resealable zip', private_label_supported: 1, moq: '2,000 Pouches per SKU', description: 'High-barrier matte or kraft-finish retail pouches with custom brand printing, nutrition panel localization, and barcode placement.', image_url: IMG_HERO },
  { id: 2, name: 'Glass & PET Tabletop Grinders', category_type: 'Retail & Private Label', sizes_available: '90g, 110g, 200g, 380g', material: 'Flint glass or crystal-clear PET body with adjustable ceramic burr cap', private_label_supported: 1, moq: '1,500 Units per SKU', description: 'Tamper-evident shrink-banded salt grinders ready for specialty grocery shelves with wrap-around or sleeve labels.', image_url: IMG_FINE_GRANULES },
  { id: 3, name: '25 kg & 50 kg PP Woven Sacks', category_type: 'Wholesale & Industrial', sizes_available: '25 kg, 50 kg', material: 'Heavy-duty woven polypropylene with moisture-barrier inner PE liner', private_label_supported: 1, moq: '10 MT (400 x 25kg Bags)', description: 'Standard international export sacks designed for palletized container loading, double-stitched with batch lot tracking.', image_url: IMG_CHUNKS_BLOCKS },
  { id: 4, name: '1,000 kg – 1,250 kg FIBC Jumbo Bags', category_type: 'Bulk Industrial', sizes_available: '1,000 kg, 1,250 kg', material: 'UV-stabilized woven PP with 4 lifting loops and bottom discharge spout', private_label_supported: 1, moq: '20 MT (20ft Container)', description: 'Cost-efficient bulk super sacks engineered for industrial food processors, water-softening plants, and re-packers.', image_url: IMG_MINE },
];

export const DEFAULT_BLOG_POSTS: BlogPost[] = [
  {
    id: 1,
    category_id: 2,
    category_name: 'Origin & Purity',
    category_slug: 'origin-purity',
    title: 'Understanding Himalayan Pink Salt Mineral Composition & Lab Testing',
    slug: 'himalayan-pink-salt-mineral-composition-lab-testing',
    excerpt: 'A factual breakdown of naturally occurring trace elements in Khewra rock salt and what international food importers should inspect on a Certificate of Analysis.',
    content:
      'Formed over 250 million years ago during the evaporation of ancient marine basins beneath the Himalayan foothills, Pakistan\'s Khewra Salt Range preserves unrefined crystalline halite deposits shielded from modern surface pollutants.\n\nFor commercial food importers and private-label brands, verifying quality relies on laboratory analytical chemistry rather than marketing claims. A standard batch Certificate of Analysis (COA) evaluates Sodium Chloride (NaCl) concentration—typically between 97.2% and 98.6%—alongside naturally occurring trace minerals such as Potassium, Calcium, Magnesium, and Iron (which imparts the signature rose-pink hue).\n\nEqually critical for regulatory clearance in the EU, US, GCC, and Japan are moisture content (<0.25%), water-insoluble matter (<0.45%), and heavy-metal screening (Lead, Arsenic, Cadmium, Mercury) compliant with Codex Alimentarius food-grade salt limits.\n\nAt THE RAYA, every export lot undergoes multi-stage washing, magnetic separation, sieve grading, and batch laboratory inspection before container stuffing.',
    featured_image: IMG_HERO,
    author_name: 'THE RAYA Export Desk',
    seo_title: 'Understanding Himalayan Pink Salt Mineral Composition & Lab Testing | THE RAYA',
    seo_description: 'A factual breakdown of naturally occurring trace elements in Khewra rock salt and Certificate of Analysis metrics.',
    status: 'published',
    published_at: '2026-10-14',
  },
  {
    id: 2,
    category_id: 1,
    category_name: 'Export & Logistics',
    category_slug: 'export-logistics',
    title: 'FOB Karachi vs. CIF Destination: Choosing the Right Incoterm for Bulk Salt Orders',
    slug: 'fob-karachi-vs-cif-bulk-salt-orders',
    excerpt: 'How international salt wholesalers optimize landed container costs across 20ft FCL shipments, palletization, and moisture-barrier packaging.',
    content:
      'When importing 20ft Full Container Loads (24 to 26 metric tons) of Himalayan Pink Salt from Pakistan, selecting the right Incoterm directly affects freight control, marine insurance, and landed unit cost.\n\nUnder FOB (Free On Board) Karachi or Port Qasim, THE RAYA manages mining, processing, export packaging, inland haulage, Pakistani customs clearance, and vessel loading—giving experienced importers full control over their preferred ocean carrier and freight rates.\n\nUnder CIF (Cost, Insurance & Freight) or CFR, our export logistics desk arranges ocean freight and marine insurance directly to your destination port such as Jebel Ali, Felixstowe, Hamburg, Rotterdam, or New York.\n\nFor humid maritime routes, we recommend moisture-barrier PE inner liners inside 25 kg PP woven bags, silica desiccant packs in container corners, and heat-treated ISPM-15 export pallets.',
    featured_image: IMG_SHIP,
    author_name: 'THE RAYA Export Desk',
    seo_title: 'FOB Karachi vs. CIF Destination for Bulk Salt Orders | THE RAYA',
    seo_description: 'How international salt wholesalers optimize landed container costs across 20ft FCL shipments.',
    status: 'published',
    published_at: '2026-09-28',
  },
  {
    id: 3,
    category_id: 3,
    category_name: 'Culinary & Commercial',
    category_slug: 'culinary-commercial',
    title: 'Selecting the Right Mesh & Crystal Size for Food Processing vs. Retail Grinders',
    slug: 'selecting-right-mesh-crystal-size-pink-salt',
    excerpt: 'From 100-mesh extra-fine bakery salt to 2–4 mm grinder crystals and solid searing blocks, matching particle size to commercial application.',
    content:
      'Particle size uniformity determines flowability in automated filling lines, dissolution rate in food manufacturing, and visual appeal on retail shelves.\n\n1. Extra Fine (60–100 Mesh): Ideal for dry spice mixes, snack coatings, and bakery dough where rapid, even dispersion is essential.\n2. Table Fine (20–50 Mesh): The global standard for retail shakers, pouches, and foodservice sachets.\n3. Granules (1–2 mm & 2–4 mm): Screened to eliminate fine dust so ceramic and stainless tabletop grinders dispense crisp crystals cleanly.\n4. Chunks (2–5 cm & 5–10 cm): Preferred by industrial re-grinders, livestock mineral suppliers, and natural brine makers.\n\nRequesting calibrated sieve samples prior to placing a bulk container order ensures seamless compatibility with your machinery and retail specifications.',
    featured_image: IMG_FINE_GRANULES,
    author_name: 'THE RAYA Export Desk',
    seo_title: 'Selecting Mesh & Crystal Size for Pink Salt | THE RAYA',
    seo_description: 'Matching Himalayan pink salt particle size from 100-mesh powder to 2-4 mm crystals to commercial application.',
    status: 'published',
    published_at: '2026-09-05',
  },
];

export const DEFAULT_TESTIMONIALS: Testimonial[] = [
  {
    id: 1,
    customer_name: 'Ahmed R. (Sample Entry)',
    company_name: 'Gulf Gourmet Imports LLC',
    country: 'United Arab Emirates',
    quote_text: 'Sample buyer reference — replace with verified client feedback in Admin > Content Manager. Consistent grain sizing, clean moisture-lined 25kg export bags, and timely Karachi port dispatch.',
    rating: 5,
    is_sample: 1,
    is_published: 1,
  },
  {
    id: 2,
    customer_name: 'Elena K. (Sample Entry)',
    company_name: 'Nordic Pantry Foods GmbH',
    country: 'Germany',
    quote_text: 'Sample buyer reference — editable in Admin. Seamless private-label pouch coordination and complete COA documentation for EU customs clearance.',
    rating: 5,
    is_sample: 1,
    is_published: 1,
  },
];

export const DEFAULT_CERTIFICATIONS: Certification[] = [];

export const DEFAULT_HOME_SECTIONS: PageSection[] = [
  {
    id: 1,
    section_key: 'hero',
    section_type: 'hero',
    title: 'Pakistan Pink Salt',
    subtitle: 'Pure. Natural. Powerful.',
    content_json: JSON.stringify({
      kicker: '100% NATURAL | PREMIUM QUALITY',
      description: 'We export premium quality Himalayan Pink Salt from Pakistan to the world with trust, quality, and integrity.',
      primaryCtaLabel: 'Explore Products',
      primaryCtaUrl: '/products',
      secondaryCtaLabel: 'Get a Quote',
      secondaryCtaUrl: '/quote',
      image: IMG_HERO,
      highlights: [
        { title: 'Proudly From Pakistan', subtitle: 'Direct Khewra Mine Origin' },
        { title: 'Worldwide Shipping', subtitle: 'FOB, CIF & LCL Freight' },
        { title: 'Secure Packaging', subtitle: 'Moisture-Lined Export Ready' },
      ],
    }),
    layout_variant: 'default',
    sort_order: 1,
    is_enabled: 1,
  },
  {
    id: 2,
    section_key: 'quality_highlights',
    section_type: 'feature_strip',
    title: 'Quality Highlights',
    subtitle: '',
    content_json: JSON.stringify({
      items: [
        { title: '100% Natural', subtitle: 'No Additives', icon: 'leaf' },
        { title: 'Rich in Minerals', subtitle: '84+ Trace Minerals', icon: 'gem' },
        { title: 'Lab Tested', subtitle: 'Verified Batch Purity', icon: 'flask' },
        { title: 'Hygienically Processed', subtitle: 'Food-Grade Facilities', icon: 'shield' },
        { title: 'Custom Packaging', subtitle: 'Retail & Private Label', icon: 'package' },
        { title: 'Competitive Pricing', subtitle: 'Direct Exporter Value', icon: 'tag' },
      ],
    }),
    layout_variant: 'default',
    sort_order: 2,
    is_enabled: 1,
  },
  {
    id: 3,
    section_key: 'products_range',
    section_type: 'products',
    title: 'Explore Our Salt Categories',
    subtitle: 'PRODUCT CATEGORIES',
    content_json: JSON.stringify({ ctaLabel: 'Browse Full Catalog', ctaUrl: '/products' }),
    layout_variant: 'default',
    sort_order: 3,
    is_enabled: 1,
  },
  {
    id: 4,
    section_key: 'export_solutions',
    section_type: 'export_solutions',
    title: 'Delivering Quality to 40+ Countries Worldwide',
    subtitle: 'EXPORT SOLUTIONS',
    content_json: JSON.stringify({
      description: 'We provide complete export solutions with moisture-protected packaging, reliable port dispatch, and full customs documentation support.',
      bullets: [
        'Bulk Orders & Wholesale Supply',
        'Custom Packaging & Private Label',
        'All Export Documentation Support',
        'Flexible Payment Terms (TT / LC)',
      ],
      ctaLabel: 'Export Information',
      ctaUrl: '/export',
      image: IMG_SHIP,
    }),
    layout_variant: 'default',
    sort_order: 4,
    is_enabled: 1,
  },
  {
    id: 5,
    section_key: 'why_pink_salt',
    section_type: 'minerals',
    title: "Nature's Gift Packed with Minerals",
    subtitle: 'WHY PINK SALT?',
    content_json: JSON.stringify({
      description: 'Formed over 250 million years ago beneath the Himalayan foothills, authentic Khewra pink salt retains natural mineral composition verified by batch lab analysis.',
      minerals: [
        { name: 'Calcium', value: '~1.6 g/kg', note: 'Naturally Occurring Mineral', icon: 'bone' },
        { name: 'Iron', value: '~38.9 mg/kg', note: 'Imparts Natural Rose Hue', icon: 'droplet' },
        { name: 'Magnesium', value: '~1.06 g/kg', note: 'Trace Element Balance', icon: 'hexagon' },
        { name: 'Potassium', value: '~3.5 g/kg', note: 'Essential Mineral Salt', icon: 'sparkles' },
        { name: '84+ Trace Minerals', value: '97.5% NaCl', note: 'Unrefined Halite Crystal', icon: 'award' },
      ],
    }),
    layout_variant: 'default',
    sort_order: 5,
    is_enabled: 1,
  },
  {
    id: 6,
    section_key: 'process_timeline',
    section_type: 'timeline',
    title: 'From Mine to Your Table',
    subtitle: 'OUR PROCESS',
    content_json: JSON.stringify({
      steps: [
        { step: '01', title: 'Sourced from Himalayan Mines', icon: 'mountain' },
        { step: '02', title: 'Carefully Mined', icon: 'truck' },
        { step: '03', title: 'Washed & Purified', icon: 'droplets' },
        { step: '04', title: 'Dried', icon: 'sun' },
        { step: '05', title: 'Quality Checked', icon: 'search' },
        { step: '06', title: 'Packed with Care', icon: 'box' },
        { step: '07', title: 'Delivered Worldwide', icon: 'ship' },
      ],
    }),
    layout_variant: 'default',
    sort_order: 6,
    is_enabled: 1,
  },
  {
    id: 7,
    section_key: 'about_preview',
    section_type: 'split_story',
    title: 'Rooted in the Khewra Salt Range, Built for Global Trade',
    subtitle: 'ABOUT THE RAYA',
    content_json: JSON.stringify({
      description: 'THE RAYA partners directly with licensed Pakistani mines and modern food-grade milling facilities to supply consistent, traceable Himalayan Pink Salt to importers, wholesalers, and private-label brands across five continents.',
      ctaLabel: 'Learn More About Us',
      ctaUrl: '/about',
      image: IMG_MINE,
    }),
    layout_variant: 'default',
    sort_order: 7,
    is_enabled: 1,
  },
  {
    id: 8,
    section_key: 'why_choose_raya',
    section_type: 'feature_grid',
    title: 'Why Importers Choose THE RAYA',
    subtitle: 'OUR COMMITMENT',
    content_json: JSON.stringify({
      items: [
        { title: 'Consistent Product Quality', description: 'Uniform grain screening, optical color sorting, and moisture control on every lot.' },
        { title: 'Custom Packaging', description: 'Tailored retail pouches, glass grinders, and 25 kg to 1,250 kg bulk sacks.' },
        { title: 'Bulk Export Capability', description: 'Scalable monthly container capacity via Karachi Port and Port Qasim.' },
        { title: 'Buyer-Focused Service', description: 'Dedicated export account desk with clear sampling and rapid B2B quoting.' },
        { title: 'Quality Documentation', description: 'Complete COA, packing list, certificate of origin, and phytosanitary papers.' },
        { title: 'International Shipping Support', description: 'FOB, CFR, and CIF ocean & air logistics tailored to destination port rules.' },
      ],
    }),
    layout_variant: 'default',
    sort_order: 8,
    is_enabled: 1,
  },
  { id: 9, section_key: 'testimonials', section_type: 'testimonials', title: 'Trusted by Buyers Globally', subtitle: 'BUYER FEEDBACK', content_json: '{}', layout_variant: 'default', sort_order: 9, is_enabled: 1 },
  { id: 10, section_key: 'global_reach', section_type: 'global_reach', title: 'Global Export Footprint', subtitle: 'WORLDWIDE LOGISTICS', content_json: JSON.stringify({ description: 'Active freight corridors from Pakistan to North America, Europe, the Middle East, and Asia-Pacific.' }), layout_variant: 'default', sort_order: 10, is_enabled: 1 },
  { id: 11, section_key: 'latest_insights', section_type: 'blog_preview', title: 'Latest Insights & Updates', subtitle: 'FROM OUR BLOG', content_json: JSON.stringify({ ctaLabel: 'View All Articles', ctaUrl: '/resources' }), layout_variant: 'default', sort_order: 11, is_enabled: 1 },
  { id: 12, section_key: 'newsletter', section_type: 'newsletter', title: "Let's Build a Healthy Business Together", subtitle: 'Subscribe to receive product specification updates, seasonal export schedules, and B2B trade insights.', content_json: JSON.stringify({ image: IMG_HERO, buttonLabel: 'Subscribe' }), layout_variant: 'default', sort_order: 12, is_enabled: 1 },
  { id: 13, section_key: 'trusted_partners', section_type: 'partners', title: 'Trusted Export Standards & Verified Partners', subtitle: 'TRUSTED PARTNERS', content_json: '{}', layout_variant: 'default', sort_order: 13, is_enabled: 1 },
];

export interface DefaultCmsPage {
  slug: string;
  pageTitle: string;
  seoTitle: string;
  seoDescription: string;
  content: Record<string, unknown>;
}

export const DEFAULT_CMS_PAGES: DefaultCmsPage[] = [
  {
    slug: 'about',
    pageTitle: 'About THE RAYA',
    seoTitle: 'About Us — Pakistani Himalayan Pink Salt Exporter | THE RAYA',
    seoDescription: 'Learn about THE RAYA, our direct Khewra Salt Range sourcing in Pakistan, hygienic milling standards, and global B2B export mission.',
    content: {
      heroTitle: 'Pure Origins. Global Quality.',
      heroSubtitle: 'Direct Pakistani Himalayan Pink Salt Exporter',
      intro: 'THE RAYA is a dedicated Pakistani international export enterprise specializing in authentic, unrefined Himalayan Pink Salt sourced from the historic Salt Range of Punjab, Pakistan.',
      story: 'From raw hand-selected rock salt boulders to calibrated food-grade mesh cuts and custom retail grinders, we bridge Pakistan’s ancient mineral heritage with strict modern international supply-chain standards.',
      mission: 'To deliver pure, traceable, laboratory-verified Himalayan Pink Salt to global food brands, wholesalers, and retailers with reliable logistics and transparent documentation.',
      vision: 'To set the international benchmark for Pakistani mineral exports through ethical sourcing, modern hygienic processing, and enduring B2B partnerships.',
    },
  },
  {
    slug: 'why-pink-salt',
    pageTitle: 'Why Himalayan Pink Salt',
    seoTitle: 'Why Himalayan Pink Salt — Origin & Mineral Analysis | THE RAYA',
    seoDescription: 'Explore the geological origin of Pakistani Himalayan Pink Salt, laboratory mineral composition, commercial grades, and frequently asked questions.',
    content: {
      heroTitle: 'Formed Over 250 Million Years Beneath the Himalayas',
      intro: 'Authentic Himalayan Pink Salt comes exclusively from the Salt Range in Punjab, Pakistan. Shielded underground for millennia, the crystalline halite remains naturally free of modern ocean microplastics and industrial additives.',
      faqs: [
        { q: 'Where is THE RAYA Himalayan Pink Salt sourced?', a: 'All of our pink salt is sourced from licensed mines in the Khewra / Salt Range region of Punjab, Pakistan.' },
        { q: 'What gives the salt its pink color?', a: 'Trace iron oxide and natural mineral inclusions embedded inside the halite crystal lattice create hues ranging from translucent white-rose to deep coral pink.' },
        { q: 'Do you add anti-caking agents or bleaching chemicals?', a: 'No. Our edible, fine, granular, and chunk grades are 100% natural and unbleached without chemical anti-caking additives.' },
        { q: 'Can you supply Certificate of Analysis (COA) for every shipment?', a: 'Yes. Every export batch can be accompanied by a batch COA, Certificate of Origin, Packing List, and Commercial Invoice.' },
      ],
    },
  },
  {
    slug: 'faq',
    pageTitle: 'Frequently Asked Questions',
    seoTitle: 'Export & Product FAQs | THE RAYA',
    seoDescription: 'Answers to common B2B buyer questions on MOQ, shipping lead times, private labeling, sample orders, and documentation.',
    content: {
      faqs: [
        { q: 'What is your Minimum Order Quantity (MOQ)?', a: 'For bulk 25 kg bags, our standard FCL is 1 x 20ft container (24–26 MT). Trial LCL shipments from 5–10 MT and sample courier parcels are also available.' },
        { q: 'How many metric tons fit in a 20ft container?', a: 'Depending on packaging type and destination road-weight limits, a 20ft container holds 24 to 26 MT loose-loaded or 20 to 22 MT palletized.' },
        { q: 'What payment terms do you accept?', a: 'Standard international terms are Telegraphic Transfer (TT — 50% advance, 50% against B/L copy) or Irrevocable Letter of Credit (L/C at sight) for qualified orders.' },
        { q: 'What is the typical production lead time?', a: 'Standard bulk orders dispatch within 10–15 business days; custom-printed private-label retail orders take 21–30 days after artwork approval.' },
      ],
    },
  },
  {
    slug: 'privacy-policy',
    pageTitle: 'Privacy Policy',
    seoTitle: 'Privacy Policy | THE RAYA',
    seoDescription: 'How THE RAYA collects, protects, and uses B2B buyer inquiry and contact information.',
    content: {
      body: 'THE RAYA respects the confidentiality of every international buyer, importer, and website visitor.\n\n1. Information We Collect: When you submit a Request a Quote form, contact inquiry, or newsletter subscription, we collect only the business details you voluntarily provide (name, company, email, phone/WhatsApp, country, and product specifications).\n\n2. Purpose of Processing: Information is used strictly to prepare B2B quotations, coordinate export samples and logistics, and send requested trade updates.\n\n3. Data Protection & Non-Disclosure: We never sell or rent buyer contact records to third parties. Data is stored with strict access controls and retained only as needed for commercial communication and export compliance.\n\n4. Your Rights: You may request access, correction, or deletion of your contact details at any time by writing to info@rayapinksalt.store.',
    },
  },
  {
    slug: 'terms-and-conditions',
    pageTitle: 'Terms & Conditions',
    seoTitle: 'Terms & Conditions | THE RAYA',
    seoDescription: 'Standard B2B export quotation, order, shipping, and website terms of use for THE RAYA.',
    content: {
      body: '1. Quotations & Validity: Formal B2B quotations issued by THE RAYA are valid strictly until the stated expiry date due to ocean freight and raw material fluctuations. Issuing a quotation does not constitute a binding sales contract until a signed Proforma Invoice and advance payment or L/C is confirmed.\n\n2. Incoterms & Risk Transfer: All shipments are governed by the agreed ICC Incoterms® 2020 (FOB Karachi, CFR, or CIF Destination Port).\n\n3. Quality Claims: Natural Himalayan rock salt exhibits organic variation in pink shading and crystal veining. Any packaging or specification discrepancy must be reported with photographic evidence and batch numbers within 14 days of port arrival.\n\n4. Intellectual Property: THE RAYA brand name, official logo, and product photography remain the exclusive property of THE RAYA.',
    },
  },
  {
    slug: 'shipping-delivery',
    pageTitle: 'Shipping & Delivery',
    seoTitle: 'Shipping & International Delivery | THE RAYA',
    seoDescription: 'Ocean freight, air cargo, container loading, moisture protection, and transit timelines from Pakistan.',
    content: {
      body: 'Ports of Loading: Karachi International Container Terminal (KICT), SAPT, and Port Qasim, Pakistan.\n\nContainer Configurations:\n• 20ft FCL Standard Dry Container: 24–26 MT loose bags / 20–22 MT palletized.\n• 40ft FCL High-Cube: Volume-optimized for lightweight salt lamps and retail cartons.\n• LCL Consolidation & Air Freight: Available for trial orders and urgent commercial samples.\n\nMoisture Protection: All hygroscopic salt shipments utilize inner polyethylene (PE) liners, container desiccant strips, and heat-treated ISPM-15 wooden pallets on request.',
    },
  },
  {
    slug: 'cookie-policy',
    pageTitle: 'Cookie Policy',
    seoTitle: 'Cookie Policy | THE RAYA',
    seoDescription: 'Cookie and local browser preference usage on THE RAYA export platform.',
    content: {
      body: 'THE RAYA uses minimal essential browser storage solely to remember your selected display language and preserve security during form submissions. We do not deploy intrusive third-party advertising trackers. If optional analytics are configured by the site administrator, usage metrics remain aggregated.',
    },
  },
];
