import { getDb } from './db.ts';
import { hashPassword } from './auth.ts';
import { isValidEmail } from './validation.ts';

export const IMG_HERO = '/src/assets/images/hero_himalayan_salt_1795883456386.jpg';
export const IMG_CHUNKS_BLOCKS = '/src/assets/images/salt_chunks_blocks_1795883456518.jpg';
export const IMG_FINE_GRANULES = '/src/assets/images/salt_fine_granules_1795883456404.jpg';
export const IMG_LAMP = '/src/assets/images/himalayan_salt_lamp_1795883455844.jpg';
export const IMG_SHIP = '/src/assets/images/cargo_export_ship_1795883457344.jpg';
export const IMG_MINE = '/src/assets/images/himalayan_salt_mine_1795883456622.jpg';
export const OFFICIAL_LOGO = '/assets/aistudio/file_000000009368820b89c7ec43a7a6edab_d3283cd1.png';

export async function seedInitialData(): Promise<void> {
  const db = getDb();

  // 1. Seed Roles & Permissions
  const roles = [
    { slug: 'super_admin', name: 'Super Admin', description: 'Full unrestricted system, security, user, and backup control.' },
    { slug: 'administrator', name: 'Administrator', description: 'Full operational access to catalog, CRM, quotations, CMS, and settings.' },
    { slug: 'content_manager', name: 'Content Manager', description: 'Manage website content, design customizer, page builder, blog, and media.' },
    { slug: 'sales_manager', name: 'Sales Manager', description: 'Manage B2B inquiries, CRM notes, quotations, and export destinations.' },
  ];

  for (const r of roles) {
    await db.prepare('INSERT OR IGNORE INTO roles (slug, name, description) VALUES (?, ?, ?)').run(r.slug, r.name, r.description);
  }

  const perms = [
    { key: 'dashboard.view', label: 'View Dashboard', module: 'Dashboard' },
    { key: 'products.manage', label: 'Manage Products & Categories', module: 'Catalog' },
    { key: 'inquiries.manage', label: 'Manage Inquiries & CRM', module: 'CRM' },
    { key: 'quotations.manage', label: 'Create & Send Quotations', module: 'CRM' },
    { key: 'export.manage', label: 'Manage Export & Packaging', module: 'Logistics' },
    { key: 'cms.manage', label: 'Manage Content & Page Builder', module: 'CMS' },
    { key: 'design.manage', label: 'Customize Theme & Design', module: 'CMS' },
    { key: 'blog.manage', label: 'Manage Blog Articles', module: 'CMS' },
    { key: 'media.manage', label: 'Manage Media Library', module: 'Media' },
    { key: 'certifications.manage', label: 'Manage Certifications', module: 'Compliance' },
    { key: 'newsletter.manage', label: 'Manage Newsletter Subscribers', module: 'Marketing' },
    { key: 'seo.manage', label: 'Manage SEO & Sitemaps', module: 'SEO' },
    { key: 'settings.manage', label: 'Manage Website Settings', module: 'Settings' },
    { key: 'users.manage', label: 'Manage Admin Users & Roles', module: 'Security' },
    { key: 'security.manage', label: 'Security Logs & Backups', module: 'Security' },
  ];

  for (const p of perms) {
    await db.prepare('INSERT OR IGNORE INTO permissions (perm_key, label, module) VALUES (?, ?, ?)').run(p.key, p.label, p.module);
  }

  const roleRows = await db.prepare('SELECT id, slug FROM roles').all<{ id: number; slug: string }>();
  const permRows = await db.prepare('SELECT id, perm_key FROM permissions').all<{ id: number; perm_key: string }>();
  const permMap = new Map(permRows.map((p) => [p.perm_key, p.id]));

  const rolePerms: Record<string, string[]> = {
    super_admin: perms.map((p) => p.key),
    administrator: perms.filter((p) => p.key !== 'users.manage' && p.key !== 'security.manage').map((p) => p.key),
    content_manager: ['dashboard.view', 'products.manage', 'cms.manage', 'design.manage', 'blog.manage', 'media.manage', 'certifications.manage', 'seo.manage'],
    sales_manager: ['dashboard.view', 'inquiries.manage', 'quotations.manage', 'export.manage', 'newsletter.manage'],
  };

  for (const role of roleRows) {
    for (const key of rolePerms[role.slug] || []) {
      const pid = permMap.get(key);
      if (pid) {
        await db.prepare('INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)').run(role.id, pid);
      }
    }
  }

  // Optional env-configured initial admin (supports ADMIN_INITIAL_EMAIL or ADMIN_EMAIL)
  const rawEnvEmail = (process.env.ADMIN_INITIAL_EMAIL || process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const configuredAdminEmail = isValidEmail(rawEnvEmail) ? rawEnvEmail : '';
  const initialAdminEmail = configuredAdminEmail || 'info@rayapinksalt.store';
  const initialAdminPassword = process.env.ADMIN_INITIAL_PASSWORD || process.env.ADMIN_PASSWORD || '';

  const adminCount = Number((await db.prepare('SELECT COUNT(*) as c FROM admin_users').get<{ c: number }>())?.c ?? 0);
  if (adminCount === 0 && initialAdminPassword.length >= 8) {
    const superRole = roleRows.find((r) => r.slug === 'super_admin');
    if (superRole) {
      await db.prepare(
        'INSERT OR IGNORE INTO admin_users (full_name, email, password_hash, role_id) VALUES (?, ?, ?, ?)'
      ).run('THE RAYA Super Admin', initialAdminEmail, hashPassword(initialAdminPassword), superRole.id);
    }
  } else if (adminCount === 1 && configuredAdminEmail && configuredAdminEmail !== 'admin@theraya.pk') {
    const defaultSeeded = await db
      .prepare("SELECT id FROM admin_users WHERE email = 'admin@theraya.pk' AND full_name = 'THE RAYA Super Admin'")
      .get<{ id: number }>();
    if (defaultSeeded) {
      await db.prepare('UPDATE admin_users SET email = ? WHERE id = ?').run(configuredAdminEmail, defaultSeeded.id);
    }
  }

  // 2. Seed Product Categories & Products (only if empty)
  const catCount = Number((await db.prepare('SELECT COUNT(*) as c FROM product_categories').get<{ c: number }>())?.c ?? 0);
  if (catCount === 0) {
    const categories = [
      { name: 'Edible Himalayan Pink Salt', slug: 'edible-himalayan-pink-salt', desc: 'Extra fine, fine, coarse grains, crystals, and gourmet flavoured edible salts.', img: IMG_FINE_GRANULES, order: 1 },
      { name: 'Himalayan Salt Lamps', slug: 'himalayan-salt-lamps', desc: 'Artisan-carved natural and geometric salt lamps with UL/CE electrical fittings.', img: IMG_LAMP, order: 2 },
      { name: 'Salt Candle Holders', slug: 'salt-candle-holders', desc: 'Hand-crafted natural and carved pink salt candle holders for ambient lighting.', img: IMG_CHUNKS_BLOCKS, order: 3 },
      { name: 'Salt Bowls & Serveware', slug: 'salt-bowls-serveware', desc: 'Artisanal salt bowls, serving plates, and trays for gourmet culinary presentation.', img: IMG_CHUNKS_BLOCKS, order: 4 },
      { name: 'Salt Tiles, Bricks & Wall Panels', slug: 'salt-tiles-bricks-wall-panels', desc: 'Precision-cut Himalayan salt tiles and backlit panels for wellness and interior cladding.', img: IMG_CHUNKS_BLOCKS, order: 5 },
      { name: 'Salt Cooking Collection', slug: 'salt-cooking-collection', desc: 'Salt cooking slabs, grilling blocks, chopping boards, and gourmet spice grinders.', img: IMG_CHUNKS_BLOCKS, order: 6 },
      { name: 'Bath & Spa Collection', slug: 'bath-spa-collection', desc: 'Pure Himalayan bath salts, soak crystals, and spa minerals for wellness.', img: IMG_HERO, order: 7 },
      { name: 'Decorative Salt Collection', slug: 'decorative-salt-collection', desc: 'Salt sculptures, animal figurines, lanterns, and custom decorative ornaments.', img: IMG_LAMP, order: 8 },
      { name: 'Animal Salt Licks', slug: 'animal-salt-licks', desc: 'Mineral-rich livestock salt licks for horses, cattle, sheep, and goats.', img: IMG_CHUNKS_BLOCKS, order: 9 },
      { name: 'Industrial & Bulk Salt', slug: 'industrial-bulk-salt', desc: 'Bulk rock salt and industrial grade pink salt for large scale applications.', img: IMG_MINE, order: 10 },
    ];

    for (const c of categories) {
      await db.prepare(
        'INSERT INTO product_categories (name, slug, description, image_url, sort_order) VALUES (?, ?, ?, ?, ?)'
      ).run(c.name, c.slug, c.desc, c.img, c.order);
    }

    const catRows = await db.prepare('SELECT id, slug FROM product_categories').all<{ id: number; slug: string }>();
    const catBySlug = new Map(catRows.map((c) => [c.slug, c.id]));

    const products = [
      {
        catSlug: 'edible-himalayan-pink-salt',
        name: 'Edible Himalayan Pink Salt (Fine, Coarse & Gourmet)',
        slug: 'edible-himalayan-pink-salt',
        shortDesc: 'Pure 100% natural food-grade Himalayan pink salt available in extra fine, fine, coarse grains, and gourmet blends.',
        fullDesc:
          'Extracted from deep Khewra Salt Range seams and processed in certified food-grade stainless-steel facilities, THE RAYA Edible Pink Salt is rich in trace minerals with zero anti-caking additives or artificial bleaching. Supplied worldwide to food manufacturers, spice packers, and retail distributors.',
        grades: ['Extra Fine Powder (100 Mesh)', 'Table Fine (50 Mesh)', 'Medium Grain (2–3 mm)', 'Coarse Grinder (3–5 mm)', 'Gourmet Smoked / Garlic Blends'],
        variations: ['Natural Pure Pink', 'Dark Mineral Rich', 'White Himalayan Salt', 'Herbed & Spiced Blends'],
        packaging: ['25 kg / 50 kg PP Lined Bags', '1,000 kg Jumbo FIBC Bags', '500g / 1kg Stand-Up Zip Pouches', 'Glass & PET Grinder Jars'],
        applications: ['Commercial food processing & bakeries', 'Retail tabletop seasoning & grinders', 'Meat curing & snack seasoning', 'Gourmet culinary packaging'],
        moq: '1 x 20ft FCL (24–26 MT) or 5 MT LCL',
        img: IMG_FINE_GRANULES,
        gallery: [IMG_FINE_GRANULES, IMG_HERO, IMG_MINE],
        featured: 1,
        order: 1,
        specs: [
          ['NaCl Purity', '97.5 – 98.6', '%'],
          ['Moisture Content', '< 0.20', '%'],
          ['Water Insoluble Matter', '< 0.15', '%'],
          ['Heavy Metals', 'Below Codex Alimentarius Limits', 'ppm'],
          ['Origin', 'Khewra Salt Range, Pakistan', 'Geo'],
        ],
      },
      {
        catSlug: 'himalayan-salt-lamps',
        name: 'Artisan Himalayan Salt Lamps',
        slug: 'himalayan-salt-lamps',
        shortDesc: 'Hand-carved natural rock and geometric Himalayan salt lamps fitted with kiln-dried wood bases and UL/CE electrical cords.',
        fullDesc:
          'Expertly hand-carved by master artisans in Pakistan from authentic pink salt boulders. Each lamp rests upon a kiln-dried Sheesham wood base and includes a heat-resistant socket with certified dimmer cords for ambient wellness and hospitality lighting.',
        grades: ['Natural Shape (2–3 kg, 3–5 kg, 5–7 kg, 7–10 kg)', 'Crafted Sphere / Pyramid / Cylinder', 'USB Mini Night Lights'],
        variations: ['UL Listed US Plug', 'CE Certified EU Plug', 'BS Certified UK Plug', 'SAA Certified AU Plug'],
        packaging: ['Individual Color Gift Box with EPE Foam', '4–8 Units per Master Export Carton', 'Palletized Crates'],
        applications: ['Home decor & wellness retail chains', 'Hospitality, hotel rooms & spa ambiance', 'Corporate & seasonal gifting', 'E-commerce private label brands'],
        moq: '200 Units (Mixed Sizes)',
        img: IMG_LAMP,
        gallery: [IMG_LAMP, IMG_MINE],
        featured: 1,
        order: 2,
        specs: [
          ['Weight Options', '2–3 kg / 3–5 kg / 5–7 kg / 7–10 kg', 'Weight'],
          ['Base Material', 'Kiln-Dried Sheesham Rosewood / Marble', 'Base'],
          ['Electrical', 'E12 / E14 Heat-Resistant Lamp Fitting (15W)', 'Power'],
          ['Compliance', 'UL / CE / UKCA / SAA Certified Cords', 'Safety'],
          ['Moisture Protection', 'Double Shrink-Wrap + Silica Gel Pouch', 'Packaging'],
        ],
      },
      {
        catSlug: 'salt-candle-holders',
        name: 'Hand-Carved Salt Candle Holders',
        slug: 'salt-candle-holders',
        shortDesc: 'Natural rock and precision-carved tealight candle holders designed for soothing ambient table lighting.',
        fullDesc:
          'Crafted from solid pink salt crystals, these candle holders emit a warm amber glow when illuminated by tealight or votive candles. Ideal for restaurant table settings, spa relaxation rooms, and gift retail collections.',
        grades: ['Natural Rock Tealight', 'Cylindrical & Spherical Carved', 'Heart & Star Festive Shapes', 'Metal Stand Multi-Holder Sets'],
        variations: ['Natural Polished Top', 'Raw Chiseled Surface', 'Dark Rose Mineral Finish'],
        packaging: ['Individual Inner Box with Protective Padding', '12–24 Units per Master Carton', 'Secure Export Pallets'],
        applications: ['Restaurant & hotel hospitality tabletop', 'Spa & wellness centers', 'Gift retail & home decor boutiques', 'Holiday seasonal displays'],
        moq: '500 Pieces',
        img: IMG_CHUNKS_BLOCKS,
        gallery: [IMG_CHUNKS_BLOCKS, IMG_LAMP],
        featured: 1,
        order: 3,
        specs: [
          ['Height', '7 – 12', 'cm'],
          ['Diameter', '8 – 12', 'cm'],
          ['Weight', '0.8 – 2.2', 'kg'],
          ['Candle Compatibility', 'Standard Tea-Light / Votive', 'Fit'],
          ['Finish', 'Hand-Polished or Natural Chiseled', 'Surface'],
        ],
      },
      {
        catSlug: 'salt-bowls-serveware',
        name: 'Gourmet Salt Bowls & Serveware',
        slug: 'salt-bowls-serveware',
        shortDesc: 'Solid carved salt bowls, platters, serving trays, and mortar & pestle sets for culinary presentation.',
        fullDesc:
          'Carved from single blocks of pure pink salt, THE RAYA salt serveware imparts a subtle, elegant salinity to chilled foods, salads, sushi, and carpaccio while offering stunning tableside presentation for gourmet catering.',
        grades: ['Round & Oval Salt Bowls', 'Sushi & Appetizer Platters', 'Salt Shot Glasses', 'Mortar & Pestle Sets'],
        variations: ['Polished Food-Contact Surface', 'Natural Exterior Crust', 'Nested Serving Sets'],
        packaging: ['Gift Box with Moulded Foam Protection', 'Export Master Cartons', 'Palletized Transport'],
        applications: ['Fine dining restaurants & catering', 'Seafood & sushi display bars', 'Gourmet kitchenware retail', 'Boutique hospitality'],
        moq: '250 Sets / Pieces',
        img: IMG_CHUNKS_BLOCKS,
        gallery: [IMG_CHUNKS_BLOCKS, IMG_HERO],
        featured: 1,
        order: 4,
        specs: [
          ['Material', '100% Natural Solid Himalayan Salt', 'Purity'],
          ['Food Suitability', 'Certified Food-Contact Safe', 'Grade'],
          ['Care Instructions', 'Wipe clean with damp cloth (No dishwasher)', 'Maintenance'],
          ['Temperature Limit', 'Chilled to Room Temperature (Not Oven Safe)', 'Rating'],
        ],
      },
      {
        catSlug: 'salt-tiles-bricks-wall-panels',
        name: 'Himalayan Salt Tiles, Bricks & Wall Panels',
        slug: 'salt-tiles-bricks-wall-panels',
        shortDesc: 'Precision-sawed solid pink salt tiles, architectural bricks, and backlit wall cladding panels.',
        fullDesc:
          'Diamond-sawed to exact architectural dimensions with smooth, square edges. Designed for constructing halotherapy salt caves, sauna backsplashes, luxury spa feature walls, and dry-aging meat room insulation.',
        grades: ['Standard Brick (20x10x5 cm)', 'Wall Tile (20x10x2.5 cm)', 'Interlocking Backlit Panels', 'Custom Sized Slabs'],
        variations: ['Smooth Honed Finish', 'Natural Split Face', 'Backlit Translucent Grade'],
        packaging: ['Shrink-Wrapped Bundles with Corner Protection', 'Heavy-Duty Export Cartons', 'Fumigated Wooden Crates'],
        applications: ['Halotherapy salt rooms & wellness spas', 'Sauna wall construction', 'Dry-aging beef chambers', 'Architectural interior feature walls'],
        moq: '1 Pallet (~20 Square Meters)',
        img: IMG_CHUNKS_BLOCKS,
        gallery: [IMG_CHUNKS_BLOCKS, IMG_MINE],
        featured: 1,
        order: 5,
        specs: [
          ['Standard Brick Size', '200 x 100 x 50', 'mm'],
          ['Standard Tile Size', '200 x 100 x 25', 'mm'],
          ['Dimensional Tolerance', '± 1.0', 'mm'],
          ['Backlighting Compatibility', 'High Translucency Grade', 'Feature'],
          ['Density', '2.16 g/cm³', 'Physical'],
        ],
      },
      {
        catSlug: 'salt-cooking-collection',
        name: 'Salt Cooking Slabs & Grilling Blocks',
        slug: 'salt-cooking-collection',
        shortDesc: 'Gourmet salt cooking plates, grilling slabs, chopping boards, and salt grinder sets.',
        fullDesc:
          'Tested and verified thermal salt blocks for cooking on gas stoves, grills, or chilling in refrigerators. Imparts naturally balanced mineral seasoning to meats, seafood, and vegetables without added table salt.',
        grades: ['Grilling Slab (30x20x5 cm)', 'Square Cooking Plate (20x20x4 cm)', 'Ceramic Burr Salt Grinders', 'Gourmet Gift Sets'],
        variations: ['Stainless Steel Holder Frame', 'Standalone Slab', 'With Recipe & Care Booklet'],
        packaging: ['Shrink-Wrapped in Protective EPE Foam', 'Individual Retail Gift Boxes', 'Master Cartons'],
        applications: ['BBQ grilling & stovetop searing', 'Chilled dessert & sushi presentation', 'Specialty kitchenware retail', 'Gourmet food gift hampers'],
        moq: '300 Units',
        img: IMG_CHUNKS_BLOCKS,
        gallery: [IMG_CHUNKS_BLOCKS, IMG_HERO],
        featured: 1,
        order: 6,
        specs: [
          ['Thermal Limit', 'Up to 400°C (Preheat Gradually)', 'Limit'],
          ['Thickness', '40 – 50', 'mm'],
          ['Food Safety', 'Tested Food-Contact Compliant', 'Grade'],
          ['Cleaning', 'Scrape & Wipe with Damp Sponge', 'Care'],
        ],
      },
      {
        catSlug: 'bath-spa-collection',
        name: 'Himalayan Bath & Spa Collection',
        slug: 'bath-spa-collection',
        shortDesc: 'Pure pink bath soak crystals, foot soak granules, salt scrub bars, and spa mineral packs.',
        fullDesc:
          'Formulated for luxury bath and body care lines, THE RAYA Bath & Spa collection harnesses mineral-rich Himalayan pink salt crystals infused with botanical extracts for relaxing hydrotherapy and exfoliating skin treatments.',
        grades: ['Coarse Bath Crystals (2–5 mm)', 'Fine Foot Soak Granules', 'Mineral Bath Salt Blends', 'Massage Salt Stones'],
        variations: ['Unscented Natural Mineral', 'Lavender Infused', 'Eucalyptus & Mint', 'Rose Petal Botanical'],
        packaging: ['500g / 1kg Cosmetic Jars', 'Stand-Up Pouches with Tear Notch', 'Bulk 25 kg Spa Buckets'],
        applications: ['Luxury hotels & resort spas', 'Cosmetic brands & white-label lines', 'Retail bath & body boutiques', 'E-commerce beauty sets'],
        moq: '500 Units or 1 MT Bulk',
        img: IMG_HERO,
        gallery: [IMG_HERO, IMG_FINE_GRANULES],
        featured: 1,
        order: 7,
        specs: [
          ['Mineral Content', 'Rich in Magnesium, Potassium & Calcium', 'Profile'],
          ['Formulation', '100% Natural Salt + Certified Fragrances', 'Ingredients'],
          ['Cosmetic Compliance', 'Batch-Tested for Skin Safety', 'Quality'],
          ['Shelf Life', '36 Months', 'Duration'],
        ],
      },
      {
        catSlug: 'decorative-salt-collection',
        name: 'Decorative Salt Sculptures & Ornaments',
        slug: 'decorative-salt-collection',
        shortDesc: 'Hand-carved salt sculptures, animal figures, decorative baskets, and festive ornaments.',
        fullDesc:
          'Artisanal sculptures carved from rare multi-toned salt crystal blocks. Ranging from wildlife figures to decorative fire baskets filled with salt crystal stones, perfect for high-end home decor and souvenir retail.',
        grades: ['Animal Sculptures (Horses, Owls, Elephants)', 'Decorative Fire Baskets', 'Floral & Heart Carvings', 'Holiday Ornaments'],
        variations: ['Polished Gloss Finish', 'Natural Crystal Textures', 'Mounted on Wooden Bases'],
        packaging: ['Moulded Styrofoam / EPE Foam Protection', 'Individual Gift Boxes', 'Export Cartons'],
        applications: ['Home decor & furniture stores', 'Gift & souvenir shops', 'Interior styling & staging', 'Corporate holiday gifting'],
        moq: '200 Pieces',
        img: IMG_LAMP,
        gallery: [IMG_LAMP, IMG_CHUNKS_BLOCKS],
        featured: 1,
        order: 8,
        specs: [
          ['Carving Style', 'Hand-Carved Artisan Detail', 'Craft'],
          ['Height Range', '15 – 40', 'cm'],
          ['Weight', '1.5 – 6.0', 'kg'],
          ['Fragility', 'Careful Handling Required', 'Notice'],
        ],
      },
      {
        catSlug: 'animal-salt-licks',
        name: 'Mineral Animal Salt Licks',
        slug: 'animal-salt-licks',
        shortDesc: 'Natural rock mineral salt licks with suspension ropes for horses, cattle, sheep, and goats.',
        fullDesc:
          'Naturally compressed or solid rock salt licks containing vital macro and trace minerals for livestock health. Equipped with weather-resistant natural hemp or polypropylene ropes for secure pasture and stable hanging.',
        grades: ['Equine Horse Salt Lick (2–3 kg, 5 kg)', 'Cattle & Dairy Block (10 kg)', 'Sheep & Goat Lick', 'Rope-Mounted Hanging Blocks'],
        variations: ['Natural Pierced with Hemp Rope', 'Plain Rock Salt', 'Trace Mineral Enriched'],
        packaging: ['Individual Shrink Film with Label', '2–4 Blocks per Heavy Carton', 'Palletized Bulk Stacking'],
        applications: ['Livestock & dairy farming', 'Equine stables & equestrian centers', 'Veterinary & agricultural supply stores', 'Organic animal feed distributors'],
        moq: '1 Pallet (~1 MT)',
        img: IMG_CHUNKS_BLOCKS,
        gallery: [IMG_CHUNKS_BLOCKS, IMG_MINE],
        featured: 1,
        order: 9,
        specs: [
          ['NaCl Content', '97.0 – 98.5', '%'],
          ['Target Animals', 'Horses, Cattle, Sheep, Goats, Deer', 'Species'],
          ['Mounting', 'Drilled with Sisal / Poly Rope', 'Setup'],
          ['Weather Durability', 'High Density Outdoor Rock', 'Quality'],
        ],
      },
      {
        catSlug: 'industrial-bulk-salt',
        name: 'Industrial & Bulk Rock Salt',
        slug: 'industrial-bulk-salt',
        shortDesc: 'Raw Himalayan rock salt lumps, bulk coarse grades, and industrial chemical feedstock.',
        fullDesc:
          'Supplied in large tonnage quantities for chemical manufacturing, water softening regeneration, de-icing, and industrial processing. Tested for consistent purity and delivered via containerized sea freight or bulk shipments.',
        grades: ['Raw Quarry Lumps', 'Industrial Coarse Granules', 'Water Softening Grade', 'Chemical Feedstock Salt'],
        variations: ['Unwashed Industrial Grade', 'Washed & Screened Bulk', 'Custom Mesh Sizing'],
        packaging: ['50 kg PP Woven Bags', '1,000 kg / 1,250 kg Jumbo Super Sacks', 'Bulk Vessel / Container Load'],
        applications: ['Water softening equipment regeneration', 'Chemical industry raw material', 'Road de-icing & environmental control', 'Industrial manufacturing'],
        moq: '1 x 20ft FCL (25 Metric Tons)',
        img: IMG_MINE,
        gallery: [IMG_MINE, IMG_CHUNKS_BLOCKS],
        featured: 1,
        order: 10,
        specs: [
          ['Bulk Purity (NaCl)', '96.5 – 98.0', '%'],
          ['Moisture', '< 0.30', '%'],
          ['Supply Capacity', '5,000 Metric Tons / Month', 'Volume'],
          ['Shipping Terms', 'FOB Karachi / CFR / CIF Worldwide', 'Terms'],
        ],
      },
    ];

    for (const p of products) {
      const res = await db
        .prepare(
          `INSERT INTO products (
            category_id, name, slug, short_description, full_description,
            grades_json, variations_json, packaging_options_json, applications_json,
            moq, origin, primary_image, seo_title, seo_description, is_published, featured, sort_order
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
        )
        .run(
          catBySlug.get(p.catSlug) ?? null,
          p.name,
          p.slug,
          p.shortDesc,
          p.fullDesc,
          JSON.stringify(p.grades),
          JSON.stringify(p.variations),
          JSON.stringify(p.packaging),
          JSON.stringify(p.applications),
          p.moq,
          'Khewra Salt Range, Punjab, Pakistan',
          p.img,
          `${p.name} Exporter from Pakistan | THE RAYA`,
          p.shortDesc,
          p.featured,
          p.order
        );

      const productId = Number(res.lastInsertRowid);
      for (const [idx, imgUrl] of p.gallery.entries()) {
        await db.prepare(
          'INSERT INTO product_images (product_id, image_url, alt_text, sort_order) VALUES (?, ?, ?, ?)'
        ).run(productId, imgUrl, `${p.name} view ${idx + 1}`, idx);
      }

      for (const [idx, [k, v, u]] of p.specs.entries()) {
        await db.prepare(
          'INSERT INTO product_specifications (product_id, spec_key, spec_value, unit, sort_order) VALUES (?, ?, ?, ?, ?)'
        ).run(productId, k, v, u, idx);
      }
    }
  }

  // 3. Seed Export Destinations
  const destCount = Number((await db.prepare('SELECT COUNT(*) as c FROM export_destinations').get<{ c: number }>())?.c ?? 0);
  if (destCount === 0) {
    const destinations = [
      { name: 'United Arab Emirates', code: 'AE', region: 'Middle East', methods: 'Sea Freight (Jebel Ali), Air Freight', transit: '7–12 Days', vol: '1 x 20ft FCL / LCL', notes: 'GCC halal & municipality documentation supported.', x: 63, y: 46 },
      { name: 'United States', code: 'US', region: 'North America', methods: 'Sea Freight (FCL/LCL), Air Express', transit: '26–35 Days', vol: '1 x 20ft FCL (24 MT)', notes: 'FDA prior notice & US customs documentation ready.', x: 22, y: 38 },
      { name: 'United Kingdom', code: 'GB', region: 'Europe', methods: 'Sea Freight (Felixstowe/Southampton)', transit: '22–28 Days', vol: '1 x 20ft FCL / LCL', notes: 'UK port health & food-grade lab certificates.', x: 47, y: 28 },
      { name: 'Germany', code: 'DE', region: 'Europe', methods: 'Sea Freight (Hamburg/Bremerhaven)', transit: '21–27 Days', vol: '1 x 20ft FCL', notes: 'EU food safety & heavy-metal batch test sheets.', x: 51, y: 29 },
      { name: 'Saudi Arabia', code: 'SA', region: 'Middle East', methods: 'Sea Freight (Jeddah/Dammam)', transit: '9–14 Days', vol: '1 x 20ft FCL', notes: 'SFDA & SABER compliant packing lists.', x: 59, y: 47 },
      { name: 'Japan', code: 'JP', region: 'Asia Pacific', methods: 'Sea Freight (Tokyo/Osaka), Air', transit: '18–24 Days', vol: '10 MT LCL / FCL', notes: 'Optical color-sorted low-insoluble edible grades.', x: 84, y: 39 },
      { name: 'Australia', code: 'AU', region: 'Oceania', methods: 'Sea Freight (Sydney/Melbourne)', transit: '20–26 Days', vol: '1 x 20ft FCL', notes: 'Biosecurity & fumigation certificates included.', x: 84, y: 74 },
      { name: 'Canada', code: 'CA', region: 'North America', methods: 'Sea Freight (Vancouver/Montreal)', transit: '28–36 Days', vol: '1 x 20ft FCL', notes: 'CFIA-ready bilingual labeling for private label.', x: 21, y: 27 },
    ];
    for (const d of destinations) {
      await db.prepare(
        `INSERT INTO export_destinations (country_name, country_code, region, shipping_methods, transit_time_days, min_order_volume, notes, map_x, map_y)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(d.name, d.code, d.region, d.methods, d.transit, d.vol, d.notes, d.x, d.y);
    }
  }

  // 4. Seed Packaging Options
  const pkgCount = Number((await db.prepare('SELECT COUNT(*) as c FROM packaging_options').get<{ c: number }>())?.c ?? 0);
  if (pkgCount === 0) {
    const pkgs = [
      {
        name: 'Retail Stand-Up Zip Pouches',
        type: 'Retail & Private Label',
        sizes: '250g, 500g, 1 kg, 2 kg',
        material: 'Food-grade laminated matte PET/PE barrier pouch with resealable zip',
        moq: '2,000 Pouches per SKU',
        desc: 'High-barrier matte or kraft-finish retail pouches with custom brand printing, nutrition panel localization, and barcode placement.',
        img: IMG_HERO,
      },
      {
        name: 'Glass & PET Tabletop Grinders',
        type: 'Retail & Private Label',
        sizes: '90g, 110g, 200g, 380g',
        material: 'Flint glass or crystal-clear PET body with adjustable ceramic burr cap',
        moq: '1,500 Units per SKU',
        desc: 'Tamper-evident shrink-banded salt grinders ready for specialty grocery shelves with wrap-around or sleeve labels.',
        img: IMG_FINE_GRANULES,
      },
      {
        name: '25 kg & 50 kg PP Woven Sacks',
        type: 'Wholesale & Industrial',
        sizes: '25 kg, 50 kg',
        material: 'Heavy-duty woven polypropylene with moisture-barrier inner PE liner',
        moq: '10 MT (400 x 25kg Bags)',
        desc: 'Standard international export sacks designed for palletized container loading, double-stitched with batch lot tracking.',
        img: IMG_CHUNKS_BLOCKS,
      },
      {
        name: '1,000 kg – 1,250 kg FIBC Jumbo Bags',
        type: 'Bulk Industrial',
        sizes: '1,000 kg, 1,250 kg',
        material: 'UV-stabilized woven PP with 4 lifting loops and bottom discharge spout',
        moq: '20 MT (20ft Container)',
        desc: 'Cost-efficient bulk super sacks engineered for industrial food processors, water-softening plants, and re-packers.',
        img: IMG_MINE,
      },
    ];
    for (const pk of pkgs) {
      await db.prepare(
        `INSERT INTO packaging_options (name, category_type, sizes_available, material, private_label_supported, moq, description, image_url)
         VALUES (?, ?, ?, ?, 1, ?, ?, ?)`
      ).run(pk.name, pk.type, pk.sizes, pk.material, pk.moq, pk.desc, pk.img);
    }
  }

  // 5. Seed Blog Categories & Posts
  const blogCatCount = Number((await db.prepare('SELECT COUNT(*) as c FROM blog_categories').get<{ c: number }>())?.c ?? 0);
  if (blogCatCount === 0) {
    const bCats = [
      { name: 'Export & Logistics', slug: 'export-logistics', desc: 'International shipping, Incoterms, and bulk procurement guides.' },
      { name: 'Origin & Purity', slug: 'origin-purity', desc: 'Khewra geological formation, mineral profiles, and quality testing.' },
      { name: 'Culinary & Commercial', slug: 'culinary-commercial', desc: 'Product grades, private-label packaging, and commercial applications.' },
    ];
    for (const bc of bCats) {
      await db.prepare('INSERT INTO blog_categories (name, slug, description) VALUES (?, ?, ?)').run(bc.name, bc.slug, bc.desc);
    }
    const bcRows = await db.prepare('SELECT id, slug FROM blog_categories').all<{ id: number; slug: string }>();
    const bcMap = new Map(bcRows.map((b) => [b.slug, b.id]));

    const posts = [
      {
        cat: 'origin-purity',
        title: 'Understanding Himalayan Pink Salt Mineral Composition & Lab Testing',
        slug: 'himalayan-pink-salt-mineral-composition-lab-testing',
        excerpt: 'A factual breakdown of naturally occurring trace elements in Khewra rock salt and what international food importers should inspect on a Certificate of Analysis.',
        content: `Formed over 250 million years ago during the evaporation of ancient marine basins beneath the Himalayan foothills, Pakistan's Khewra Salt Range preserves unrefined crystalline halite deposits shielded from modern surface pollutants.\n\nFor commercial food importers and private-label brands, verifying quality relies on laboratory analytical chemistry rather than marketing claims. A standard batch Certificate of Analysis (COA) evaluates Sodium Chloride (NaCl) concentration—typically between 97.2% and 98.6%—alongside naturally occurring trace minerals such as Potassium, Calcium, Magnesium, and Iron (which imparts the signature rose-pink hue).\n\nEqually critical for regulatory clearance in the EU, US, GCC, and Japan are moisture content (<0.25%), water-insoluble matter (<0.45%), and heavy-metal screening (Lead, Arsenic, Cadmium, Mercury) compliant with Codex Alimentarius food-grade salt limits.\n\nAt THE RAYA, every export lot undergoes multi-stage washing, magnetic separation, sieve grading, and batch laboratory inspection before container stuffing.`,
        img: IMG_HERO,
        date: '2026-10-14',
      },
      {
        cat: 'export-logistics',
        title: 'FOB Karachi vs. CIF Destination: Choosing the Right Incoterm for Bulk Salt Orders',
        slug: 'fob-karachi-vs-cif-bulk-salt-orders',
        excerpt: 'How international salt wholesalers optimize landed container costs across 20ft FCL shipments, palletization, and moisture-barrier packaging.',
        content: `When importing 20ft Full Container Loads (24 to 26 metric tons) of Himalayan Pink Salt from Pakistan, selecting the right Incoterm directly affects freight control, marine insurance, and landed unit cost.\n\nUnder FOB (Free On Board) Karachi or Port Qasim, THE RAYA manages mining, processing, export packaging, inland haulage, Pakistani customs clearance, and vessel loading—giving experienced importers full control over their preferred ocean carrier and freight rates.\n\nUnder CIF (Cost, Insurance & Freight) or CFR, our export logistics desk arranges ocean freight and marine insurance directly to your destination port such as Jebel Ali, Felixstowe, Hamburg, Rotterdam, or New York.\n\nFor humid maritime routes, we recommend moisture-barrier PE inner liners inside 25 kg PP woven bags, silica desiccant packs in container corners, and heat-treated ISPM-15 export pallets.`,
        img: IMG_SHIP,
        date: '2026-09-28',
      },
      {
        cat: 'culinary-commercial',
        title: 'Selecting the Right Mesh & Crystal Size for Food Processing vs. Retail Grinders',
        slug: 'selecting-right-mesh-crystal-size-pink-salt',
        excerpt: 'From 100-mesh extra-fine bakery salt to 2–4 mm grinder crystals and solid searing blocks, matching particle size to commercial application.',
        content: `Particle size uniformity determines flowability in automated filling lines, dissolution rate in food manufacturing, and visual appeal on retail shelves.\n\n1. Extra Fine (60–100 Mesh): Ideal for dry spice mixes, snack coatings, and bakery dough where rapid, even dispersion is essential.\n2. Table Fine (20–50 Mesh): The global standard for retail shakers, pouches, and foodservice sachets.\n3. Granules (1–2 mm & 2–4 mm): Screened to eliminate fine dust so ceramic and stainless tabletop grinders dispense crisp crystals cleanly.\n4. Chunks (2–5 cm & 5–10 cm): Preferred by industrial re-grinders, livestock mineral suppliers, and natural brine makers.\n\nRequesting calibrated sieve samples prior to placing a bulk container order ensures seamless compatibility with your machinery and retail specifications.`,
        img: IMG_FINE_GRANULES,
        date: '2026-09-05',
      },
    ];

    for (const post of posts) {
      await db.prepare(
        `INSERT INTO blog_posts (category_id, title, slug, excerpt, content, featured_image, author_name, seo_title, seo_description, status, published_at)
         VALUES (?, ?, ?, ?, ?, ?, 'THE RAYA Export Desk', ?, ?, 'published', ?)`
      ).run(
        bcMap.get(post.cat) ?? null,
        post.title,
        post.slug,
        post.excerpt,
        post.content,
        post.img,
        `${post.title} | THE RAYA`,
        post.excerpt,
        post.date
      );
    }
  }

  // 6. Seed Sample Testimonials (explicitly marked is_sample = 1)
  const testCount = Number((await db.prepare('SELECT COUNT(*) as c FROM testimonials').get<{ c: number }>())?.c ?? 0);
  if (testCount === 0) {
    await db.prepare(
      `INSERT INTO testimonials (customer_name, company_name, country, quote_text, rating, is_sample, is_published, sort_order)
       VALUES (?, ?, ?, ?, ?, 1, 1, 1)`
    ).run(
      'Ahmed R. (Sample Entry)',
      'Gulf Gourmet Imports LLC',
      'United Arab Emirates',
      'Sample buyer reference — replace with verified client feedback in Admin > Content Manager. Consistent grain sizing, clean moisture-lined 25kg export bags, and timely Karachi port dispatch.',
      5
    );
    await db.prepare(
      `INSERT INTO testimonials (customer_name, company_name, country, quote_text, rating, is_sample, is_published, sort_order)
       VALUES (?, ?, ?, ?, ?, 1, 1, 2)`
    ).run(
      'Elena K. (Sample Entry)',
      'Nordic Pantry Foods GmbH',
      'Germany',
      'Sample buyer reference — editable in Admin. Seamless private-label pouch coordination and complete COA documentation for EU customs clearance.',
      5
    );
  }

  // 7. Seed Website Settings
  const settingsDefaults: [string, string, string, number][] = [
    ['site_name', 'THE RAYA', 'general', 0],
    ['site_tagline', 'PURE ORIGINS. GLOBAL QUALITY.', 'general', 0],
    ['logo_url', OFFICIAL_LOGO, 'general', 0],
    ['announcement_enabled', '1', 'announcement', 0],
    ['announcement_text', 'Exporting 100% Natural Himalayan Pink Salt from Pakistan to the World  ·  International B2B Inquiries Welcome  ·  Custom Private-Label Packaging', 'announcement', 0],
    ['contact_email', initialAdminEmail, 'contact', 0],
    ['contact_phone', '+92 322 3895306', 'contact', 0],
    ['whatsapp_number', '923223895306', 'contact', 0],
    ['whatsapp_enabled', '1', 'contact', 0],
    ['business_address', 'Plot 14, Export Processing & Logistics Zone, Islamabad / Khewra Salt Range, Pakistan', 'contact', 0],
    ['default_language', 'EN', 'general', 0],
    ['currency_display', 'USD', 'general', 0],
    ['export_countries_stat', '40+', 'stats', 0],
    ['satisfaction_stat', '100%', 'stats', 0],
    ['experience_stat', '10+', 'stats', 0],
    ['seo_default_title', 'THE RAYA — Pure Himalayan Pink Salt Exports from Pakistan', 'seo', 0],
    ['seo_default_description', 'International Himalayan Pink Salt export platform supplying bulk chunks, fine & granular edible grades, salt blocks, lamps, and private-label packaging worldwide.', 'seo', 0],
    ['analytics_id', '', 'seo', 0],
    ['maintenance_mode', '0', 'general', 0],
    ['social_linkedin', 'https://linkedin.com', 'social', 0],
    ['social_instagram', 'https://instagram.com', 'social', 0],
    ['social_facebook', 'https://facebook.com', 'social', 0],
    ['social_youtube', 'https://youtube.com', 'social', 0],
    ['trusted_partners_json', JSON.stringify([]), 'partners', 0],
    ['smtp_host', process.env.SMTP_HOST || '', 'smtp', 0],
    ['smtp_port', process.env.SMTP_PORT || '587', 'smtp', 0],
    ['smtp_user', process.env.SMTP_USER || '', 'smtp', 0],
    ['smtp_pass', process.env.SMTP_PASS || '', 'smtp', 1],
    ['smtp_from', process.env.SMTP_FROM || initialAdminEmail, 'smtp', 0],
  ];

  for (const [k, v, g, sec] of settingsDefaults) {
    await db.prepare(
      'INSERT OR IGNORE INTO website_settings (setting_key, setting_value, setting_group, is_secret) VALUES (?, ?, ?, ?)'
    ).run(k, v, g, sec);
  }

  // Upgrade legacy placeholder contact numbers to official company details
  await db.prepare(
    "UPDATE website_settings SET setting_value = '+92 322 3895306' WHERE setting_key = 'contact_phone' AND (setting_value = '+92 300 000 0000' OR setting_value = '' OR setting_value IS NULL)"
  ).run();
  await db.prepare(
    "UPDATE website_settings SET setting_value = '923223895306' WHERE setting_key = 'whatsapp_number' AND (setting_value = '923000000000' OR setting_value = '' OR setting_value IS NULL)"
  ).run();

  // 8. Seed Navigation Menus
  const navCount = Number((await db.prepare('SELECT COUNT(*) as c FROM navigation_menus').get<{ c: number }>())?.c ?? 0);
  if (navCount === 0) {
    const headerItems = [
      { label: 'Home', url: '/', order: 1 },
      { label: 'About Us', url: '/about', order: 2 },
      { label: 'Products', url: '/products', order: 3 },
      { label: 'Why Pink Salt', url: '/why-pink-salt', order: 4 },
      { label: 'Export', url: '/export', order: 5 },
      { label: 'Resources', url: '/resources', order: 6 },
      { label: 'Contact Us', url: '/contact', order: 7 },
    ];
    for (const item of headerItems) {
      await db.prepare('INSERT INTO navigation_menus (location, label, url, sort_order) VALUES (?, ?, ?, ?)').run(
        'header',
        item.label,
        item.url,
        item.order
      );
    }
  }

  // 9. Seed Homepage Sections (published + draft)
  const secCount = Number((await db.prepare("SELECT COUNT(*) as c FROM page_sections WHERE page_slug = 'home'").get<{ c: number }>())?.c ?? 0);
  if (secCount === 0) {
    const homeSections = [
      {
        key: 'hero',
        type: 'hero',
        title: 'Pakistan Pink Salt',
        subtitle: 'Pure. Natural. Powerful.',
        content: {
          kicker: '100% NATURAL | PREMIUM QUALITY',
          description:
            'We export premium quality Himalayan Pink Salt from Pakistan to the world with trust, quality, and integrity.',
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
        },
        order: 1,
      },
      {
        key: 'quality_highlights',
        type: 'feature_strip',
        title: 'Quality Highlights',
        subtitle: '',
        content: {
          items: [
            { title: '100% Natural', subtitle: 'No Additives', icon: 'leaf' },
            { title: 'Rich in Minerals', subtitle: '84+ Trace Minerals', icon: 'gem' },
            { title: 'Lab Tested', subtitle: 'Verified Batch Purity', icon: 'flask' },
            { title: 'Hygienically Processed', subtitle: 'Food-Grade Facilities', icon: 'shield' },
            { title: 'Custom Packaging', subtitle: 'Retail & Private Label', icon: 'package' },
            { title: 'Competitive Pricing', subtitle: 'Direct Exporter Value', icon: 'tag' },
          ],
        },
        order: 2,
      },
      {
        key: 'products_range',
        type: 'products',
        title: 'Premium Pink Salt Range',
        subtitle: 'OUR PRODUCTS',
        content: { ctaLabel: 'View All Products', ctaUrl: '/products' },
        order: 3,
      },
      {
        key: 'export_solutions',
        type: 'export_solutions',
        title: 'Delivering Quality to 40+ Countries Worldwide',
        subtitle: 'EXPORT SOLUTIONS',
        content: {
          description:
            'We provide complete export solutions with moisture-protected packaging, reliable port dispatch, and full customs documentation support.',
          bullets: [
            'Bulk Orders & Wholesale Supply',
            'Custom Packaging & Private Label',
            'All Export Documentation Support',
            'Flexible Payment Terms (TT / LC)',
          ],
          ctaLabel: 'Export Information',
          ctaUrl: '/export',
          image: IMG_SHIP,
        },
        order: 4,
      },
      {
        key: 'why_pink_salt',
        type: 'minerals',
        title: "Nature's Gift Packed with Minerals",
        subtitle: 'WHY PINK SALT?',
        content: {
          description:
            'Formed over 250 million years ago beneath the Himalayan foothills, authentic Khewra pink salt retains natural mineral composition verified by batch lab analysis.',
          minerals: [
            { name: 'Calcium', value: '~1.6 g/kg', note: 'Naturally Occurring Mineral', icon: 'bone' },
            { name: 'Iron', value: '~38.9 mg/kg', note: 'Imparts Natural Rose Hue', icon: 'droplet' },
            { name: 'Magnesium', value: '~1.06 g/kg', note: 'Trace Element Balance', icon: 'hexagon' },
            { name: 'Potassium', value: '~3.5 g/kg', note: 'Essential Mineral Salt', icon: 'sparkles' },
            { name: '84+ Trace Minerals', value: '97.5% NaCl', note: 'Unrefined Halite Crystal', icon: 'award' },
          ],
        },
        order: 5,
      },
      {
        key: 'process_timeline',
        type: 'timeline',
        title: 'From Mine to Your Table',
        subtitle: 'OUR PROCESS',
        content: {
          steps: [
            { step: '01', title: 'Sourced from Himalayan Mines', icon: 'mountain' },
            { step: '02', title: 'Carefully Mined', icon: 'truck' },
            { step: '03', title: 'Washed & Purified', icon: 'droplets' },
            { step: '04', title: 'Dried', icon: 'sun' },
            { step: '05', title: 'Quality Checked', icon: 'search' },
            { step: '06', title: 'Packed with Care', icon: 'box' },
            { step: '07', title: 'Delivered Worldwide', icon: 'ship' },
          ],
        },
        order: 6,
      },
      {
        key: 'about_preview',
        type: 'split_story',
        title: 'Rooted in the Khewra Salt Range, Built for Global Trade',
        subtitle: 'ABOUT THE RAYA',
        content: {
          description:
            'THE RAYA partners directly with licensed Pakistani mines and modern food-grade milling facilities to supply consistent, traceable Himalayan Pink Salt to importers, wholesalers, and private-label brands across five continents.',
          ctaLabel: 'Learn More About Us',
          ctaUrl: '/about',
          image: IMG_MINE,
        },
        order: 7,
      },
      {
        key: 'why_choose_raya',
        type: 'feature_grid',
        title: 'Why Importers Choose THE RAYA',
        subtitle: 'OUR COMMITMENT',
        content: {
          items: [
            { title: 'Consistent Product Quality', description: 'Uniform grain screening, optical color sorting, and moisture control on every lot.' },
            { title: 'Custom Packaging', description: 'Tailored retail pouches, glass grinders, and 25 kg to 1,250 kg bulk sacks.' },
            { title: 'Bulk Export Capability', description: 'Scalable monthly container capacity via Karachi Port and Port Qasim.' },
            { title: 'Buyer-Focused Service', description: 'Dedicated export account desk with clear sampling and rapid B2B quoting.' },
            { title: 'Quality Documentation', description: 'Complete COA, packing list, certificate of origin, and phytosanitary papers.' },
            { title: 'International Shipping Support', description: 'FOB, CFR, and CIF ocean & air logistics tailored to destination port rules.' },
          ],
        },
        order: 8,
      },
      {
        key: 'testimonials',
        type: 'testimonials',
        title: 'Trusted by Buyers Globally',
        subtitle: 'BUYER FEEDBACK',
        content: {},
        order: 9,
      },
      {
        key: 'global_reach',
        type: 'global_reach',
        title: 'Global Export Footprint',
        subtitle: 'WORLDWIDE LOGISTICS',
        content: {
          description: 'Active freight corridors from Pakistan to North America, Europe, the Middle East, and Asia-Pacific.',
        },
        order: 10,
      },
      {
        key: 'latest_insights',
        type: 'blog_preview',
        title: 'Latest Insights & Updates',
        subtitle: 'FROM OUR BLOG',
        content: { ctaLabel: 'View All Articles', ctaUrl: '/resources' },
        order: 11,
      },
      {
        key: 'newsletter',
        type: 'newsletter',
        title: "Let's Build a Healthy Business Together",
        subtitle: 'Subscribe to receive product specification updates, seasonal export schedules, and B2B trade insights.',
        content: { image: IMG_HERO, buttonLabel: 'Subscribe' },
        order: 12,
      },
      {
        key: 'trusted_partners',
        type: 'partners',
        title: 'Trusted Export Standards & Verified Partners',
        subtitle: 'TRUSTED PARTNERS',
        content: {},
        order: 13,
      },
    ];

    for (const draftFlag of [0, 1]) {
      for (const s of homeSections) {
        await db.prepare(
          `INSERT INTO page_sections (page_slug, section_key, section_type, title, subtitle, content_json, layout_variant, sort_order, is_enabled, is_draft)
           VALUES ('home', ?, ?, ?, ?, ?, 'default', ?, 1, ?)`
        ).run(s.key, s.type, s.title, s.subtitle, JSON.stringify(s.content), s.order, draftFlag);
      }
    }
  }

  // 10. Seed Design Settings (published + draft)
  const designCount = Number((await db.prepare('SELECT COUNT(*) as c FROM design_settings').get<{ c: number }>())?.c ?? 0);
  if (designCount === 0) {
    const defaultTokens = {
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
    await db.prepare('INSERT INTO design_settings (mode, settings_json, is_active) VALUES (?, ?, 1)').run(
      'published',
      JSON.stringify(defaultTokens)
    );
    await db.prepare('INSERT INTO design_settings (mode, settings_json, is_active) VALUES (?, ?, 1)').run(
      'draft',
      JSON.stringify(defaultTokens)
    );
  }

  // 11. Seed Page Content for Sub-Pages
  const pageCount = Number((await db.prepare('SELECT COUNT(*) as c FROM page_content').get<{ c: number }>())?.c ?? 0);
  if (pageCount === 0) {
    const pages = [
      {
        slug: 'about',
        title: 'About THE RAYA',
        seoTitle: 'About Us — Pakistani Himalayan Pink Salt Exporter | THE RAYA',
        seoDesc: 'Learn about THE RAYA, our direct Khewra Salt Range sourcing in Pakistan, hygienic milling standards, and global B2B export mission.',
        content: {
          heroTitle: 'Pure Origins. Global Quality.',
          heroSubtitle: 'Direct Pakistani Himalayan Pink Salt Exporter',
          intro:
            'THE RAYA is a dedicated Pakistani international export enterprise specializing in authentic, unrefined Himalayan Pink Salt sourced from the historic Salt Range of Punjab, Pakistan.',
          story:
            'From raw hand-selected rock salt boulders to calibrated food-grade mesh cuts and custom retail grinders, we bridge Pakistan’s ancient mineral heritage with strict modern international supply-chain standards.',
          mission:
            'To deliver pure, traceable, laboratory-verified Himalayan Pink Salt to global food brands, wholesalers, and retailers with reliable logistics and transparent documentation.',
          vision:
            'To set the international benchmark for Pakistani mineral exports through ethical sourcing, modern hygienic processing, and enduring B2B partnerships.',
        },
      },
      {
        slug: 'why-pink-salt',
        title: 'Why Himalayan Pink Salt',
        seoTitle: 'Why Himalayan Pink Salt — Origin & Mineral Analysis | THE RAYA',
        seoDesc: 'Explore the geological origin of Pakistani Himalayan Pink Salt, laboratory mineral composition, commercial grades, and frequently asked questions.',
        content: {
          heroTitle: 'Formed Over 250 Million Years Beneath the Himalayas',
          intro:
            'Authentic Himalayan Pink Salt comes exclusively from the Salt Range in Punjab, Pakistan. Shielded underground for millennia, the crystalline halite remains naturally free of modern ocean microplastics and industrial additives.',
          faqs: [
            {
              q: 'Where is THE RAYA Himalayan Pink Salt sourced?',
              a: 'All of our pink salt is sourced from licensed mines in the Khewra / Salt Range region of Punjab, Pakistan.',
            },
            {
              q: 'What gives the salt its pink color?',
              a: 'Trace iron oxide and natural mineral inclusions embedded inside the halite crystal lattice create hues ranging from translucent white-rose to deep coral pink.',
            },
            {
              q: 'Do you add anti-caking agents or bleaching chemicals?',
              a: 'No. Our edible, fine, granular, and chunk grades are 100% natural and unbleached without chemical anti-caking additives.',
            },
            {
              q: 'Can you supply Certificate of Analysis (COA) for every shipment?',
              a: 'Yes. Every export batch can be accompanied by a batch COA, Certificate of Origin, Packing List, and Commercial Invoice.',
            },
          ],
        },
      },
      {
        slug: 'export',
        title: 'Export Information',
        seoTitle: 'International Salt Export Logistics & Bulk Orders | THE RAYA',
        seoDesc: 'Global shipping methods, container capacities, Incoterms (FOB/CIF), documentation, and buyer onboarding for bulk pink salt imports.',
        content: {
          heroTitle: 'Seamless Container & LCL Exports From Pakistan',
          intro:
            'Whether you require a trial LCL pallet or recurring 20ft/40ft Full Container Loads, our export desk handles processing, moisture-barrier packing, customs clearance, and vessel booking.',
        },
      },
      {
        slug: 'packaging',
        title: 'Packaging & Private Label',
        seoTitle: 'Custom Salt Packaging & Private Label OEM | THE RAYA',
        seoDesc: 'Retail pouches, glass salt grinders, bulk 25kg bags, FIBC jumbo totes, and turnkey private-label branding for international brands.',
        content: {
          heroTitle: 'Turnkey Private Label & Bulk Export Packaging',
          intro:
            'Launch or expand your Himalayan Pink Salt line with custom-printed pouches, ergonomic grinders, display cartons, or industrial sacks tailored to your market regulations.',
        },
      },
      {
        slug: 'quality',
        title: 'Quality & Certifications',
        seoTitle: 'Quality Control, Lab Testing & Certifications | THE RAYA',
        seoDesc: 'Inspect THE RAYA quality assurance stages, laboratory mineral testing standards, and verified export compliance documents.',
        content: {
          heroTitle: 'Rigorous Quality Assurance From Mine Face to Port',
          intro:
            'Every shipment undergoes visual rock sorting, purified brine washing, food-grade milling, magnetic metal detection, sieve verification, and sealed moisture testing.',
        },
      },
      {
        slug: 'faq',
        title: 'Frequently Asked Questions',
        seoTitle: 'Export & Product FAQs | THE RAYA',
        seoDesc: 'Answers to common B2B buyer questions on MOQ, shipping lead times, private labeling, sample orders, and documentation.',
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
        title: 'Privacy Policy',
        seoTitle: 'Privacy Policy | THE RAYA',
        seoDesc: 'How THE RAYA collects, protects, and uses B2B buyer inquiry and contact information.',
        content: {
          body: `THE RAYA respects the confidentiality of every international buyer, importer, and website visitor.\n\n1. Information We Collect: When you submit a Request a Quote form, contact inquiry, or newsletter subscription, we collect only the business details you voluntarily provide (name, company, email, phone/WhatsApp, country, and product specifications).\n\n2. Purpose of Processing: Information is used strictly to prepare B2B quotations, coordinate export samples and logistics, and send requested trade updates.\n\n3. Data Protection & Non-Disclosure: We never sell or rent buyer contact records to third parties. Data is stored with strict access controls and retained only as needed for commercial communication and export compliance.\n\n4. Your Rights: You may request access, correction, or deletion of your contact details at any time by writing to exports@theraya.pk.`,
        },
      },
      {
        slug: 'terms-and-conditions',
        title: 'Terms & Conditions',
        seoTitle: 'Terms & Conditions | THE RAYA',
        seoDesc: 'Standard B2B export quotation, order, shipping, and website terms of use for THE RAYA.',
        content: {
          body: `1. Quotations & Validity: Formal B2B quotations issued by THE RAYA are valid strictly until the stated expiry date due to ocean freight and raw material fluctuations. Issuing a quotation does not constitute a binding sales contract until a signed Proforma Invoice and advance payment or L/C is confirmed.\n\n2. Incoterms & Risk Transfer: All shipments are governed by the agreed ICC Incoterms® 2020 (FOB Karachi, CFR, or CIF Destination Port).\n\n3. Quality Claims: Natural Himalayan rock salt exhibits organic variation in pink shading and crystal veining. Any packaging or specification discrepancy must be reported with photographic evidence and batch numbers within 14 days of port arrival.\n\n4. Intellectual Property: THE RAYA brand name, official logo, and product photography remain the exclusive property of THE RAYA.`,
        },
      },
      {
        slug: 'shipping-delivery',
        title: 'Shipping & Delivery',
        seoTitle: 'Shipping & International Delivery | THE RAYA',
        seoDesc: 'Ocean freight, air cargo, container loading, moisture protection, and transit timelines from Pakistan.',
        content: {
          body: `Ports of Loading: Karachi International Container Terminal (KICT), SAPT, and Port Qasim, Pakistan.\n\nContainer Configurations:\n• 20ft FCL Standard Dry Container: 24–26 MT loose bags / 20–22 MT palletized.\n• 40ft FCL High-Cube: Volume-optimized for lightweight salt lamps and retail cartons.\n• LCL Consolidation & Air Freight: Available for trial orders and urgent commercial samples.\n\nMoisture Protection: All hygroscopic salt shipments utilize inner polyethylene (PE) liners, container desiccant strips, and heat-treated ISPM-15 wooden pallets on request.`,
        },
      },
      {
        slug: 'cookie-policy',
        title: 'Cookie Policy',
        seoTitle: 'Cookie Policy | THE RAYA',
        seoDesc: 'Cookie and local browser preference usage on THE RAYA export platform.',
        content: {
          body: `THE RAYA uses minimal essential browser storage solely to remember your selected display language and preserve security during form submissions. We do not deploy intrusive third-party advertising trackers. If optional analytics are configured by the site administrator, usage metrics remain aggregated.`,
        },
      },
    ];

    for (const pg of pages) {
      await db.prepare(
        `INSERT INTO page_content (page_slug, page_title, seo_title, seo_description, content_json)
         VALUES (?, ?, ?, ?, ?)`
      ).run(pg.slug, pg.title, pg.seoTitle, pg.seoDesc, JSON.stringify(pg.content));
    }
  }
}
