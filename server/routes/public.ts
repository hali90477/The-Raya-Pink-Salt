import { Router } from 'express';
import { getDb, isInstallLocked } from '../db.ts';
import { asyncHandler, logActivity, rateLimit } from '../auth.ts';
import { cleanString, isValidEmail, validateQuoteSubmission } from '../validation.ts';

export const publicRouter = Router();

async function getPublicSettingsMap(): Promise<Record<string, string>> {
  const db = getDb();
  const rows = await db
    .prepare('SELECT setting_key, setting_value, is_secret FROM website_settings')
    .all<{ setting_key: string; setting_value: string; is_secret: number }>();

  const map: Record<string, string> = {};
  for (const r of rows) {
    if (!r.is_secret) {
      map[r.setting_key] = r.setting_value;
    }
  }
  return map;
}

publicRouter.get('/bootstrap', asyncHandler(async (req, res) => {
  const db = getDb();
  const settings = await getPublicSettingsMap();
  const isPreview = req.query.preview === '1';

  const navItems = await db
    .prepare('SELECT id, location, label, url, parent_id, sort_order FROM navigation_menus WHERE is_active = 1 ORDER BY sort_order ASC')
    .all();

  const categories = await db
    .prepare('SELECT * FROM product_categories WHERE is_active = 1 ORDER BY sort_order ASC')
    .all();

  const products = await db
    .prepare(
      `SELECT p.*, c.name as category_name, c.slug as category_slug
       FROM products p
       LEFT JOIN product_categories c ON c.id = p.category_id
       WHERE p.is_published = 1
       ORDER BY p.sort_order ASC, p.id ASC`
    )
    .all();

  const certifications = await db
    .prepare(
      `SELECT id, title, issuing_organization, certificate_number, issue_date, expiry_date, file_url, doc_type
       FROM certifications
       WHERE is_verified = 1 AND is_published = 1
       ORDER BY id DESC`
    )
    .all();

  const testimonials = await db
    .prepare(
      'SELECT id, customer_name, company_name, country, quote_text, rating, is_sample FROM testimonials WHERE is_published = 1 ORDER BY sort_order ASC, id DESC'
    )
    .all();

  const destinations = await db
    .prepare('SELECT * FROM export_destinations WHERE is_active = 1 ORDER BY id ASC')
    .all();

  const packagingOptions = await db
    .prepare('SELECT * FROM packaging_options WHERE is_active = 1 ORDER BY id ASC')
    .all();

  const blogPosts = await db
    .prepare(
      `SELECT b.id, b.title, b.slug, b.excerpt, b.featured_image, b.author_name, b.published_at, c.name as category_name, c.slug as category_slug
       FROM blog_posts b
       LEFT JOIN blog_categories c ON c.id = b.category_id
       WHERE b.status = 'published'
       ORDER BY b.published_at DESC, b.id DESC
       LIMIT 6`
    )
    .all();

  const sections = await db
    .prepare(
      `SELECT id, section_key, section_type, title, subtitle, content_json, layout_variant, sort_order, is_enabled
       FROM page_sections
       WHERE page_slug = 'home' AND is_draft = ?
       ORDER BY sort_order ASC`
    )
    .all(isPreview ? 1 : 0);

  const designRow = await db
    .prepare('SELECT settings_json FROM design_settings WHERE mode = ? ORDER BY id DESC LIMIT 1')
    .get<{ settings_json: string }>(isPreview ? 'draft' : 'published');

  res.json({
    installed: isInstallLocked(),
    maintenanceMode: settings.maintenance_mode === '1',
    settings,
    navigation: navItems,
    categories,
    products,
    certifications,
    testimonials,
    destinations,
    packagingOptions,
    blogPosts,
    homeSections: sections,
    designTokens: designRow ? JSON.parse(designRow.settings_json) : {},
  });
}));

publicRouter.get('/products', asyncHandler(async (req, res) => {
  const db = getDb();
  const category = cleanString(req.query.category, 80);
  const search = cleanString(req.query.q, 120).toLowerCase();
  const sort = cleanString(req.query.sort, 40);

  let sql = `
    SELECT p.*, c.name as category_name, c.slug as category_slug
    FROM products p
    LEFT JOIN product_categories c ON c.id = p.category_id
    WHERE p.is_published = 1
  `;
  const params: (string | number)[] = [];

  if (category && category !== 'all') {
    sql += ' AND c.slug = ?';
    params.push(category);
  }
  if (search) {
    sql += ' AND (LOWER(p.name) LIKE ? OR LOWER(p.short_description) LIKE ? OR LOWER(p.grades_json) LIKE ?)';
    const like = `%${search}%`;
    params.push(like, like, like);
  }

  if (sort === 'name_asc') {
    sql += ' ORDER BY p.name ASC';
  } else if (sort === 'popular') {
    sql += ' ORDER BY p.quote_count DESC, p.view_count DESC';
  } else {
    sql += ' ORDER BY p.sort_order ASC, p.id ASC';
  }

  const products = await db.prepare(sql).all(...params);
  const categories = await db
    .prepare('SELECT * FROM product_categories WHERE is_active = 1 ORDER BY sort_order ASC')
    .all();

  res.json({ products, categories });
}));

publicRouter.get('/products/:slug', asyncHandler(async (req, res) => {
  const db = getDb();
  const slug = cleanString(req.params.slug, 120);
  const product = await db
    .prepare(
      `SELECT p.*, c.name as category_name, c.slug as category_slug
       FROM products p
       LEFT JOIN product_categories c ON c.id = p.category_id
       WHERE p.slug = ? AND p.is_published = 1`
    )
    .get<Record<string, unknown>>(slug);

  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  await db.prepare('UPDATE products SET view_count = view_count + 1 WHERE id = ?').run(product.id as number);

  const images = await db
    .prepare('SELECT id, image_url, alt_text, sort_order FROM product_images WHERE product_id = ? ORDER BY sort_order ASC')
    .all(product.id as number);
  const specifications = await db
    .prepare('SELECT id, spec_key, spec_value, unit FROM product_specifications WHERE product_id = ? ORDER BY sort_order ASC')
    .all(product.id as number);
  const documents = await db
    .prepare('SELECT id, title, file_url, doc_type, file_size FROM product_documents WHERE product_id = ? ORDER BY id DESC')
    .all(product.id as number);
  const related = await db
    .prepare(
      `SELECT p.*, c.name as category_name
       FROM products p
       LEFT JOIN product_categories c ON c.id = p.category_id
       WHERE p.is_published = 1 AND p.id != ?
       ORDER BY p.featured DESC, p.sort_order ASC
       LIMIT 3`
    )
    .all(product.id as number);

  res.json({ product, images, specifications, documents, related });
}));

publicRouter.get('/blog', asyncHandler(async (req, res) => {
  const db = getDb();
  const category = cleanString(req.query.category, 80);
  const search = cleanString(req.query.q, 120).toLowerCase();
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = 6;
  const offset = (page - 1) * limit;

  let where = "WHERE b.status = 'published'";
  const params: (string | number)[] = [];
  if (category && category !== 'all') {
    where += ' AND c.slug = ?';
    params.push(category);
  }
  if (search) {
    where += ' AND (LOWER(b.title) LIKE ? OR LOWER(b.excerpt) LIKE ?)';
    const like = `%${search}%`;
    params.push(like, like);
  }

  const totalRow = await db
    .prepare(`SELECT COUNT(*) as total FROM blog_posts b LEFT JOIN blog_categories c ON c.id = b.category_id ${where}`)
    .get<{ total: number }>(...params);
  const total = Number(totalRow?.total ?? 0);

  const posts = await db
    .prepare(
      `SELECT b.*, c.name as category_name, c.slug as category_slug
       FROM blog_posts b
       LEFT JOIN blog_categories c ON c.id = b.category_id
       ${where}
       ORDER BY b.published_at DESC, b.id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  const categories = await db.prepare('SELECT * FROM blog_categories ORDER BY name ASC').all();
  res.json({
    posts,
    categories,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
}));

publicRouter.get('/blog/:slug', asyncHandler(async (req, res) => {
  const db = getDb();
  const slug = cleanString(req.params.slug, 180);
  const post = await db
    .prepare(
      `SELECT b.*, c.name as category_name, c.slug as category_slug
       FROM blog_posts b
       LEFT JOIN blog_categories c ON c.id = b.category_id
       WHERE b.slug = ? AND b.status = 'published'`
    )
    .get<Record<string, unknown>>(slug);

  if (!post) {
    res.status(404).json({ error: 'Article not found.' });
    return;
  }

  const related = await db
    .prepare(
      `SELECT id, title, slug, excerpt, featured_image, published_at
       FROM blog_posts
       WHERE status = 'published' AND id != ?
       ORDER BY published_at DESC LIMIT 3`
    )
    .all(post.id as number);

  res.json({ post, related });
}));

publicRouter.get('/pages/:slug', asyncHandler(async (req, res) => {
  const db = getDb();
  const slug = cleanString(req.params.slug, 100);
  const page = await db.prepare('SELECT * FROM page_content WHERE page_slug = ?').get(slug);
  if (!page) {
    res.status(404).json({ error: 'Page not found.' });
    return;
  }
  res.json({ page });
}));

publicRouter.get('/certifications', asyncHandler(async (_req, res) => {
  const db = getDb();
  const certifications = await db
    .prepare(
      'SELECT id, title, issuing_organization, certificate_number, issue_date, expiry_date, file_url, doc_type FROM certifications WHERE is_verified = 1 AND is_published = 1 ORDER BY id DESC'
    )
    .all();
  res.json({ certifications });
}));

publicRouter.post('/quote', rateLimit('quote', 12, 60_000), asyncHandler(async (req, res) => {
  const validation = validateQuoteSubmission(req.body || {});
  if (!validation.ok || !validation.data) {
    res.status(400).json({ error: 'Please verify the highlighted fields.', errors: validation.errors });
    return;
  }

  const d = validation.data;
  const db = getDb();
  const refCode = `RAYA-INQ-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

  const matchedProduct = await db
    .prepare('SELECT id FROM products WHERE LOWER(name) = LOWER(?) OR slug = ? LIMIT 1')
    .get<{ id: number }>(d.productRequired, d.productRequired);

  const result = await db
    .prepare(
      `INSERT INTO inquiries (
        reference_code, full_name, company_name, business_email, phone_whatsapp,
        country, product_id, product_name, product_grade, quantity_required,
        packaging_requirements, private_label_required, shipping_destination,
        additional_message, inquiry_type, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'quote', 'New')`
    )
    .run(
      refCode,
      d.fullName,
      d.companyName,
      d.businessEmail,
      d.phoneWhatsapp,
      d.country,
      matchedProduct?.id ?? null,
      d.productRequired,
      d.productGrade,
      d.quantityRequired,
      d.packagingRequirements,
      d.privateLabelRequired ? 1 : 0,
      d.shippingDestination,
      d.additionalMessage
    );

  if (matchedProduct) {
    await db.prepare('UPDATE products SET quote_count = quote_count + 1 WHERE id = ?').run(matchedProduct.id);
  }

  await logActivity({
    action: 'Public B2B Quote Submitted',
    entityType: 'inquiry',
    entityId: Number(result.lastInsertRowid),
    details: `${refCode} from ${d.companyName} (${d.country})`,
    ipAddress: req.ip || '',
  });

  res.status(201).json({
    ok: true,
    referenceCode: refCode,
    inquiryId: Number(result.lastInsertRowid),
    message: 'Your B2B quotation inquiry has been received and logged with our export desk.',
  });
}));

publicRouter.post('/contact', rateLimit('contact', 15, 60_000), asyncHandler(async (req, res) => {
  const body = req.body || {};
  if (cleanString(body.websiteHoneypot, 100)) {
    res.status(400).json({ error: 'Spam verification failed.' });
    return;
  }

  const fullName = cleanString(body.fullName, 120);
  const companyName = cleanString(body.companyName, 140);
  const businessEmail = cleanString(body.email, 160);
  const phoneWhatsapp = cleanString(body.phone, 60);
  const country = cleanString(body.country, 100);
  const category = cleanString(body.category, 100) || 'General Export Inquiry';
  const message = cleanString(body.message, 2500);

  const errors: Record<string, string> = {};
  if (fullName.length < 2) errors.fullName = 'Full name is required.';
  if (!isValidEmail(businessEmail)) errors.email = 'Valid email address is required.';
  if (message.length < 10) errors.message = 'Please enter a message of at least 10 characters.';

  if (Object.keys(errors).length > 0) {
    res.status(400).json({ error: 'Please complete the required fields.', errors });
    return;
  }

  const db = getDb();
  const refCode = `RAYA-MSG-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

  await db.prepare(
    `INSERT INTO inquiries (
      reference_code, full_name, company_name, business_email, phone_whatsapp,
      country, product_name, additional_message, inquiry_type, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'contact', 'New')`
  ).run(refCode, fullName, companyName, businessEmail, phoneWhatsapp, country, category, message);

  res.status(201).json({
    ok: true,
    referenceCode: refCode,
    message: 'Thank you for contacting THE RAYA. Our export desk will respond shortly.',
  });
}));

publicRouter.post('/newsletter', rateLimit('newsletter', 20, 60_000), asyncHandler(async (req, res) => {
  const body = req.body || {};
  const email = cleanString(body.email, 160).toLowerCase();
  const name = cleanString(body.name, 120);
  const company = cleanString(body.company, 140);
  const sourcePage = cleanString(body.sourcePage, 120) || '/';

  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }

  const db = getDb();
  const existing = await db.prepare('SELECT id, status FROM newsletter_subscribers WHERE email = ?').get<{ id: number; status: string }>(email);

  if (existing) {
    await db.prepare(
      "UPDATE newsletter_subscribers SET status = 'subscribed', unsubscribed_at = NULL, name = COALESCE(NULLIF(?, ''), name) WHERE id = ?"
    ).run(name, existing.id);
  } else {
    await db.prepare(
      'INSERT INTO newsletter_subscribers (email, name, company, status, source_page) VALUES (?, ?, ?, ?, ?)'
    ).run(email, name, company, 'subscribed', sourcePage);
  }

  res.status(201).json({ ok: true, message: 'Subscribed to THE RAYA trade updates.' });
}));

publicRouter.post('/newsletter/unsubscribe', asyncHandler(async (req, res) => {
  const email = cleanString(req.body?.email, 160).toLowerCase();
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Valid email is required.' });
    return;
  }
  const db = getDb();
  await db.prepare("UPDATE newsletter_subscribers SET status = 'unsubscribed', unsubscribed_at = datetime('now') WHERE email = ?").run(
    email
  );
  res.json({ ok: true, message: 'You have been unsubscribed.' });
}));
