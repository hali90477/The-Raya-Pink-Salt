import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { type DbClient, getDb, getPaths, isInstallLocked, writeInstallLock } from '../db.ts';
import {
  type AuthedRequest,
  asyncHandler,
  clearSessionCookie,
  createSession,
  deleteSessionByToken,
  extractSessionToken,
  getAuthUserFromToken,
  hashPassword,
  logActivity,
  rateLimit,
  requireAuth,
  requirePermission,
  setSessionCookie,
  verifyPassword,
} from '../auth.ts';
import { cleanString, isSafeHttpOrRelativeUrl, isValidEmail, validatePasswordStrength } from '../validation.ts';
import { buildCsv, computeLineTotal, computeQuotationTotals, slugifyText } from '../../src/utils/exportCalculations.ts';

export const authRouter = Router();
export const adminRouter = Router();

export async function ensureUniqueSlug(
  db: DbClient,
  table: 'product_categories' | 'products' | 'blog_posts',
  baseSlug: string,
  excludeId?: number
): Promise<string> {
  const cleanBase = baseSlug.replace(/-+$/, '') || 'item';
  let candidate = cleanBase;
  let counter = 2;
  while (true) {
    const existing = excludeId
      ? await db.prepare(`SELECT id FROM ${table} WHERE slug = ? AND id != ?`).get<{ id: number }>(candidate, excludeId)
      : await db.prepare(`SELECT id FROM ${table} WHERE slug = ?`).get<{ id: number }>(candidate);
    if (!existing) return candidate;
    candidate = `${cleanBase}-${counter}`;
    counter += 1;
  }
}

const ALLOWED_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const folderRaw = cleanString((req.body?.folder || req.query?.folder) as string, 40) || 'general';
    const safeFolder = ['products', 'certificates', 'blog', 'general'].includes(folderRaw) ? folderRaw : 'general';
    const { UPLOADS_DIR } = getPaths();
    const targetDir = path.resolve(UPLOADS_DIR, safeFolder);
    if (!targetDir.startsWith(UPLOADS_DIR + path.sep)) {
      cb(new Error('Invalid upload folder'), UPLOADS_DIR);
      return;
    }
    fs.mkdirSync(targetDir, { recursive: true });
    cb(null, targetDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
    const base = path
      .basename(file.originalname, path.extname(file.originalname))
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '-')
      .slice(0, 40);
    cb(null, `${base || 'file'}-${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      cb(new Error('Only JPG, PNG, WebP images and PDF documents are allowed.'));
      return;
    }
    cb(null, true);
  },
});

// ========================
// AUTH ROUTES (/api/auth/*)
// ========================

authRouter.get('/status', asyncHandler(async (req, res) => {
  const db = getDb();
  const countRow = await db.prepare('SELECT COUNT(*) as c FROM admin_users').get<{ c: number }>();
  const count = Number(countRow?.c ?? 0);
  const token = extractSessionToken(req);
  const user = token ? await getAuthUserFromToken(token) : null;
  const envEmail = cleanString(process.env.ADMIN_INITIAL_EMAIL || process.env.ADMIN_EMAIL || '', 160).toLowerCase();
  res.json({
    needsSetup: count === 0,
    installed: isInstallLocked(),
    suggestedAdminEmail: count === 0 ? (isValidEmail(envEmail) ? envEmail : 'info@rayapinksalt.store') : undefined,
    user,
  });
}));

authRouter.post('/setup-first-admin', rateLimit('auth', 10, 60_000), asyncHandler(async (req, res) => {
  const db = getDb();
  const countRow = await db.prepare('SELECT COUNT(*) as c FROM admin_users').get<{ c: number }>();
  const count = Number(countRow?.c ?? 0);
  if (count > 0) {
    res.status(409).json({ error: 'An administrator account already exists. Please sign in.' });
    return;
  }

  const fullName = cleanString(req.body?.fullName, 120);
  const email = cleanString(req.body?.email, 160).toLowerCase();
  const password = String(req.body?.password || '');

  if (fullName.length < 2 || !isValidEmail(email)) {
    res.status(400).json({ error: 'Valid full name and email are required.' });
    return;
  }
  const pwErr = validatePasswordStrength(password);
  if (pwErr) {
    res.status(400).json({ error: pwErr });
    return;
  }

  const superRole = await db.prepare("SELECT id FROM roles WHERE slug = 'super_admin'").get<{ id: number }>();
  if (!superRole) {
    res.status(500).json({ error: 'Roles table not initialized.' });
    return;
  }

  const result = await db
    .prepare('INSERT INTO admin_users (full_name, email, password_hash, role_id, is_active) VALUES (?, ?, ?, ?, 1)')
    .run(fullName, email, hashPassword(password), superRole.id);
  const userId = Number(result.lastInsertRowid);

  if (!isInstallLocked()) {
    writeInstallLock({ claimedViaAdmin: true, superAdminEmail: email });
  }

  const session = await createSession(userId, req.ip || '', req.headers['user-agent'] || '');
  const user = await getAuthUserFromToken(session.token);

  await logActivity({
    userId,
    userEmail: email,
    action: 'Initial Super Admin Claimed',
    entityType: 'admin_user',
    entityId: userId,
    ipAddress: req.ip || '',
  });

  setSessionCookie(req, res, session.token);
  res.status(201).json({ token: session.token, expiresAt: session.expiresAt, user });
}));

authRouter.post('/login', rateLimit('login', 15, 60_000), asyncHandler(async (req, res) => {
  const email = cleanString(req.body?.email, 160).toLowerCase();
  const password = String(req.body?.password || '');
  if (!isValidEmail(email) || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const db = getDb();
  const row = await db
    .prepare('SELECT id, email, password_hash, is_active FROM admin_users WHERE email = ?')
    .get<{ id: number; email: string; password_hash: string; is_active: number }>(email);

  if (!row || !row.is_active || !verifyPassword(password, row.password_hash)) {
    await logActivity({
      userEmail: email,
      action: 'Failed Login Attempt',
      entityType: 'auth',
      details: 'Invalid credentials or inactive account',
      ipAddress: req.ip || '',
      status: 'failed',
    });
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  await db.prepare("UPDATE admin_users SET last_login_at = datetime('now') WHERE id = ?").run(row.id);
  const session = await createSession(row.id, req.ip || '', req.headers['user-agent'] || '');
  const user = await getAuthUserFromToken(session.token);

  await logActivity({
    userId: row.id,
    userEmail: row.email,
    action: 'Admin Login',
    entityType: 'auth',
    ipAddress: req.ip || '',
  });

  setSessionCookie(req, res, session.token);
  res.json({ token: session.token, expiresAt: session.expiresAt, user });
}));

authRouter.post('/logout', requireAuth, asyncHandler(async (req: AuthedRequest, res) => {
  const token = extractSessionToken(req);
  if (token) await deleteSessionByToken(token);
  clearSessionCookie(req, res);
  await logActivity({
    userId: req.authUser?.id,
    userEmail: req.authUser?.email,
    action: 'Admin Logout',
    entityType: 'auth',
    ipAddress: req.ip || '',
  });
  res.json({ ok: true });
}));

authRouter.post('/change-password', requireAuth, asyncHandler(async (req: AuthedRequest, res) => {
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  const pwErr = validatePasswordStrength(newPassword);
  if (pwErr) {
    res.status(400).json({ error: pwErr });
    return;
  }
  const db = getDb();
  const row = await db.prepare('SELECT password_hash FROM admin_users WHERE id = ?').get<{ password_hash: string }>(req.authUser!.id);
  if (!row || !verifyPassword(currentPassword, row.password_hash)) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }
  await db.prepare("UPDATE admin_users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(
    hashPassword(newPassword),
    req.authUser!.id
  );
  await logActivity({
    userId: req.authUser!.id,
    userEmail: req.authUser!.email,
    action: 'Password Updated',
    entityType: 'admin_user',
    entityId: req.authUser!.id,
    ipAddress: req.ip || '',
  });
  res.json({ ok: true });
}));

// ========================
// PROTECTED ADMIN ROUTES
// ========================
adminRouter.use(requireAuth);

adminRouter.get('/dashboard', requirePermission('dashboard.view'), asyncHandler(async (_req, res) => {
  const db = getDb();
  const stats = {
    totalProducts: Number((await db.prepare('SELECT COUNT(*) as c FROM products').get<{ c: number }>())?.c ?? 0),
    totalInquiries: Number((await db.prepare('SELECT COUNT(*) as c FROM inquiries WHERE is_archived = 0').get<{ c: number }>())?.c ?? 0),
    newInquiries: Number((await db.prepare("SELECT COUNT(*) as c FROM inquiries WHERE status = 'New' AND is_archived = 0").get<{ c: number }>())?.c ?? 0),
    pendingQuotes: Number((await db.prepare("SELECT COUNT(*) as c FROM quotations WHERE status IN ('Draft','Sent','Revised')").get<{ c: number }>())?.c ?? 0),
    publishedArticles: Number((await db.prepare("SELECT COUNT(*) as c FROM blog_posts WHERE status = 'published'").get<{ c: number }>())?.c ?? 0),
    newsletterSubscribers: Number((await db.prepare("SELECT COUNT(*) as c FROM newsletter_subscribers WHERE status = 'subscribed'").get<{ c: number }>())?.c ?? 0),
  };

  const recentInquiries = await db
    .prepare('SELECT * FROM inquiries WHERE is_archived = 0 ORDER BY created_at DESC, id DESC LIMIT 6')
    .all();

  const recentActivity = await db
    .prepare('SELECT * FROM activity_logs ORDER BY created_at DESC, id DESC LIMIT 10')
    .all();

  const productPerformance = await db
    .prepare('SELECT id, name, slug, view_count, quote_count, is_published FROM products ORDER BY quote_count DESC, view_count DESC LIMIT 6')
    .all();

  res.json({ stats, recentInquiries, recentActivity, productPerformance });
}));

// --- CATEGORIES & PRODUCTS ---
adminRouter.get('/categories', requirePermission('products.manage'), asyncHandler(async (_req, res) => {
  const db = getDb();
  const categories = await db.prepare('SELECT * FROM product_categories ORDER BY sort_order ASC, id ASC').all();
  res.json({ categories });
}));

adminRouter.post('/categories', requirePermission('products.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const name = cleanString(req.body?.name, 120);
  const rawSlug = slugifyText(cleanString(req.body?.slug, 120) || name);
  const description = cleanString(req.body?.description, 500);
  const imageUrl = cleanString(req.body?.image_url, 300);
  if (!name || !rawSlug) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }
  const db = getDb();
  const slug = await ensureUniqueSlug(db, 'product_categories', rawSlug);
  const r = await db
    .prepare('INSERT INTO product_categories (name, slug, description, image_url, sort_order) VALUES (?, ?, ?, ?, ?)')
    .run(name, slug, description, imageUrl, Number(req.body?.sort_order) || 0);
  await logActivity({ userId: req.authUser!.id, userEmail: req.authUser!.email, action: 'Category Created', entityType: 'category', entityId: Number(r.lastInsertRowid) });
  res.status(201).json({ id: Number(r.lastInsertRowid), slug });
}));

adminRouter.delete('/categories/:id', requirePermission('products.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const db = getDb();
  await db.prepare('DELETE FROM product_categories WHERE id = ?').run(Number(req.params.id));
  await logActivity({ userId: req.authUser!.id, userEmail: req.authUser!.email, action: 'Category Deleted', entityType: 'category', entityId: req.params.id });
  res.json({ ok: true });
}));

adminRouter.get('/products', requirePermission('products.manage'), asyncHandler(async (_req, res) => {
  const db = getDb();
  const products = await db
    .prepare(
      `SELECT p.*, c.name as category_name
       FROM products p LEFT JOIN product_categories c ON c.id = p.category_id
       ORDER BY p.sort_order ASC, p.id DESC`
    )
    .all();
  const categories = await db.prepare('SELECT * FROM product_categories ORDER BY sort_order ASC').all();
  res.json({ products, categories });
}));

adminRouter.get('/products/:id', requirePermission('products.manage'), asyncHandler(async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const product = await db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const images = await db.prepare('SELECT * FROM product_images WHERE product_id = ? ORDER BY sort_order ASC').all(id);
  const specifications = await db.prepare('SELECT * FROM product_specifications WHERE product_id = ? ORDER BY sort_order ASC').all(id);
  const documents = await db.prepare('SELECT * FROM product_documents WHERE product_id = ? ORDER BY id DESC').all(id);
  res.json({ product, images, specifications, documents });
}));

adminRouter.post('/products', requirePermission('products.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const b = req.body || {};
  const name = cleanString(b.name, 160);
  const rawSlug = slugifyText(cleanString(b.slug, 160) || name);
  if (!name || !rawSlug) {
    res.status(400).json({ error: 'Product name is required.' });
    return;
  }
  const primaryImage = cleanString(b.primary_image, 300);
  if (!isSafeHttpOrRelativeUrl(primaryImage)) {
    res.status(400).json({ error: 'Invalid image URL.' });
    return;
  }

  const db = getDb();
  const slug = await ensureUniqueSlug(db, 'products', rawSlug);
  const result = await db
    .prepare(
      `INSERT INTO products (
        category_id, name, slug, short_description, full_description,
        grades_json, variations_json, packaging_options_json, applications_json,
        moq, origin, primary_image, seo_title, seo_description, is_published, featured, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      b.category_id ? Number(b.category_id) : null,
      name,
      slug,
      cleanString(b.short_description, 500),
      cleanString(b.full_description, 5000),
      JSON.stringify(Array.isArray(b.grades) ? b.grades : []),
      JSON.stringify(Array.isArray(b.variations) ? b.variations : []),
      JSON.stringify(Array.isArray(b.packaging_options) ? b.packaging_options : []),
      JSON.stringify(Array.isArray(b.applications) ? b.applications : []),
      cleanString(b.moq, 120),
      cleanString(b.origin, 160) || 'Khewra Salt Range, Pakistan',
      primaryImage,
      cleanString(b.seo_title, 160) || `${name} | THE RAYA`,
      cleanString(b.seo_description, 300) || cleanString(b.short_description, 300),
      b.is_published === false || b.is_published === 0 ? 0 : 1,
      b.featured ? 1 : 0,
      Number(b.sort_order) || 0
    );

  const productId = Number(result.lastInsertRowid);
  if (Array.isArray(b.specifications)) {
    for (const [idx, s] of (b.specifications as { spec_key?: string; spec_value?: string; unit?: string }[]).entries()) {
      if (s.spec_key && s.spec_value) {
        await db.prepare('INSERT INTO product_specifications (product_id, spec_key, spec_value, unit, sort_order) VALUES (?, ?, ?, ?, ?)').run(
          productId,
          cleanString(s.spec_key, 120),
          cleanString(s.spec_value, 180),
          cleanString(s.unit, 40),
          idx
        );
      }
    }
  }
  if (Array.isArray(b.gallery)) {
    for (const [idx, url] of (b.gallery as string[]).entries()) {
      if (isSafeHttpOrRelativeUrl(url) && url) {
        await db.prepare('INSERT INTO product_images (product_id, image_url, alt_text, sort_order) VALUES (?, ?, ?, ?)').run(
          productId,
          url,
          `${name} image ${idx + 1}`,
          idx
        );
      }
    }
  }

  await logActivity({ userId: req.authUser!.id, userEmail: req.authUser!.email, action: 'Product Created', entityType: 'product', entityId: productId, details: name });
  res.status(201).json({ id: productId, slug });
}));

adminRouter.put('/products/:id', requirePermission('products.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  const name = cleanString(b.name, 160);
  const rawSlug = slugifyText(cleanString(b.slug, 160) || name);
  if (!name || !rawSlug) {
    res.status(400).json({ error: 'Product name is required.' });
    return;
  }

  const db = getDb();
  const existingProduct = await db.prepare('SELECT id FROM products WHERE id = ?').get<{ id: number }>(id);
  if (!existingProduct) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const slug = await ensureUniqueSlug(db, 'products', rawSlug, id);

  await db.prepare(
    `UPDATE products SET
      category_id = ?, name = ?, slug = ?, short_description = ?, full_description = ?,
      grades_json = ?, variations_json = ?, packaging_options_json = ?, applications_json = ?,
      moq = ?, origin = ?, primary_image = ?, seo_title = ?, seo_description = ?,
      is_published = ?, featured = ?, sort_order = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    b.category_id ? Number(b.category_id) : null,
    name,
    slug,
    cleanString(b.short_description, 500),
    cleanString(b.full_description, 5000),
    JSON.stringify(Array.isArray(b.grades) ? b.grades : []),
    JSON.stringify(Array.isArray(b.variations) ? b.variations : []),
    JSON.stringify(Array.isArray(b.packaging_options) ? b.packaging_options : []),
    JSON.stringify(Array.isArray(b.applications) ? b.applications : []),
    cleanString(b.moq, 120),
    cleanString(b.origin, 160) || 'Khewra Salt Range, Pakistan',
    cleanString(b.primary_image, 300),
    cleanString(b.seo_title, 160) || `${name} | THE RAYA`,
    cleanString(b.seo_description, 300) || cleanString(b.short_description, 300),
    b.is_published === false || b.is_published === 0 ? 0 : 1,
    b.featured ? 1 : 0,
    Number(b.sort_order) || 0,
    id
  );

  if (Array.isArray(b.specifications)) {
    await db.prepare('DELETE FROM product_specifications WHERE product_id = ?').run(id);
    for (const [idx, s] of (b.specifications as { spec_key?: string; spec_value?: string; unit?: string }[]).entries()) {
      if (s.spec_key && s.spec_value) {
        await db.prepare('INSERT INTO product_specifications (product_id, spec_key, spec_value, unit, sort_order) VALUES (?, ?, ?, ?, ?)').run(
          id,
          cleanString(s.spec_key, 120),
          cleanString(s.spec_value, 180),
          cleanString(s.unit, 40),
          idx
        );
      }
    }
  }

  if (Array.isArray(b.gallery)) {
    await db.prepare('DELETE FROM product_images WHERE product_id = ?').run(id);
    for (const [idx, url] of (b.gallery as string[]).entries()) {
      if (isSafeHttpOrRelativeUrl(url) && url) {
        await db.prepare('INSERT INTO product_images (product_id, image_url, alt_text, sort_order) VALUES (?, ?, ?, ?)').run(
          id,
          cleanString(url, 300),
          `${name} image ${idx + 1}`,
          idx
        );
      }
    }
  }

  if (Array.isArray(b.documents)) {
    await db.prepare('DELETE FROM product_documents WHERE product_id = ?').run(id);
    for (const doc of b.documents as { title?: string; file_url?: string; doc_type?: string }[]) {
      if (doc.title && doc.file_url && isSafeHttpOrRelativeUrl(doc.file_url)) {
        await db.prepare('INSERT INTO product_documents (product_id, title, file_url, doc_type) VALUES (?, ?, ?, ?)').run(
          id,
          cleanString(doc.title, 160),
          cleanString(doc.file_url, 300),
          cleanString(doc.doc_type, 80) || 'Specification Sheet'
        );
      }
    }
  }

  await logActivity({ userId: req.authUser!.id, userEmail: req.authUser!.email, action: 'Product Updated', entityType: 'product', entityId: id, details: name });
  res.json({ ok: true, slug });
}));

adminRouter.delete('/products/:id', requirePermission('products.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  await db.prepare('DELETE FROM products WHERE id = ?').run(id);
  await logActivity({ userId: req.authUser!.id, userEmail: req.authUser!.email, action: 'Product Deleted', entityType: 'product', entityId: id });
  res.json({ ok: true });
}));

// --- INQUIRY & CRM ---
adminRouter.get('/inquiries', requirePermission('inquiries.manage'), asyncHandler(async (req, res) => {
  const db = getDb();
  const status = cleanString(req.query.status, 40);
  const country = cleanString(req.query.country, 80);
  const q = cleanString(req.query.q, 120).toLowerCase();

  let sql = 'SELECT i.*, u.full_name as assigned_name FROM inquiries i LEFT JOIN admin_users u ON u.id = i.assigned_to WHERE i.is_archived = 0';
  const params: (string | number)[] = [];
  if (status && status !== 'All') {
    sql += ' AND i.status = ?';
    params.push(status);
  }
  if (country && country !== 'All') {
    sql += ' AND i.country = ?';
    params.push(country);
  }
  if (q) {
    sql += ' AND (LOWER(i.reference_code) LIKE ? OR LOWER(i.full_name) LIKE ? OR LOWER(i.company_name) LIKE ? OR LOWER(i.product_name) LIKE ?)';
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }
  sql += ' ORDER BY i.created_at DESC, i.id DESC';

  const inquiries = await db.prepare(sql).all(...params);
  const team = await db.prepare('SELECT id, full_name, email FROM admin_users WHERE is_active = 1').all();
  res.json({ inquiries, team });
}));

adminRouter.get('/inquiries/export/csv', requirePermission('inquiries.manage'), asyncHandler(async (_req, res) => {
  const db = getDb();
  const rows = await db.prepare('SELECT * FROM inquiries WHERE is_archived = 0 ORDER BY created_at DESC').all<Record<string, unknown>>();
  const csv = buildCsv(
    ['Reference', 'Date', 'Full Name', 'Company', 'Email', 'Phone/WhatsApp', 'Country', 'Product', 'Grade', 'Quantity', 'Packaging', 'Private Label', 'Destination', 'Status'],
    rows.map((r) => [
      r.reference_code,
      r.created_at,
      r.full_name,
      r.company_name,
      r.business_email,
      r.phone_whatsapp,
      r.country,
      r.product_name,
      r.product_grade,
      r.quantity_required,
      r.packaging_requirements,
      r.private_label_required ? 'Yes' : 'No',
      r.shipping_destination,
      r.status,
    ])
  );
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="theraya-inquiries.csv"');
  res.send(csv);
}));

adminRouter.get('/inquiries/:id', requirePermission('inquiries.manage'), asyncHandler(async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const inquiry = await db.prepare('SELECT * FROM inquiries WHERE id = ?').get(id);
  if (!inquiry) {
    res.status(404).json({ error: 'Inquiry not found.' });
    return;
  }
  const notes = await db.prepare('SELECT * FROM inquiry_notes WHERE inquiry_id = ? ORDER BY created_at DESC').all(id);
  res.json({ inquiry, notes });
}));

adminRouter.patch('/inquiries/:id', requirePermission('inquiries.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const allowedStatuses = ['New', 'Contacted', 'Qualified', 'Quotation Sent', 'Negotiation', 'Won', 'Lost'];
  const status = cleanString(req.body?.status, 40);
  const assignedTo = req.body?.assigned_to ? Number(req.body.assigned_to) : null;
  const db = getDb();

  if (status && !allowedStatuses.includes(status)) {
    res.status(400).json({ error: 'Invalid status value.' });
    return;
  }

  if (status) {
    await db.prepare("UPDATE inquiries SET status = ?, assigned_to = ?, updated_at = datetime('now') WHERE id = ?").run(
      status,
      assignedTo,
      id
    );
  } else {
    await db.prepare("UPDATE inquiries SET assigned_to = ?, updated_at = datetime('now') WHERE id = ?").run(assignedTo, id);
  }

  await logActivity({
    userId: req.authUser!.id,
    userEmail: req.authUser!.email,
    action: 'Inquiry Updated',
    entityType: 'inquiry',
    entityId: id,
    details: status ? `Status changed to ${status}` : 'Assignee updated',
  });
  res.json({ ok: true });
}));

adminRouter.post('/inquiries/:id/notes', requirePermission('inquiries.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const note = cleanString(req.body?.note, 2000);
  if (!note) {
    res.status(400).json({ error: 'Note text is required.' });
    return;
  }
  const db = getDb();
  await db.prepare('INSERT INTO inquiry_notes (inquiry_id, author_id, author_name, note) VALUES (?, ?, ?, ?)').run(
    id,
    req.authUser!.id,
    req.authUser!.fullName,
    note
  );
  res.status(201).json({ ok: true });
}));

adminRouter.delete('/inquiries/:id', requirePermission('inquiries.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  await db.prepare("UPDATE inquiries SET is_archived = 1, updated_at = datetime('now') WHERE id = ?").run(id);
  await logActivity({ userId: req.authUser!.id, userEmail: req.authUser!.email, action: 'Inquiry Archived', entityType: 'inquiry', entityId: id });
  res.json({ ok: true });
}));

// --- QUOTATIONS ---
adminRouter.get('/quotations', requirePermission('quotations.manage'), asyncHandler(async (_req, res) => {
  const db = getDb();
  const quotations = await db.prepare('SELECT * FROM quotations ORDER BY created_at DESC, id DESC').all<Record<string, unknown>>();
  const withItems: Record<string, unknown>[] = [];
  for (const q of quotations) {
    const items = await db.prepare('SELECT * FROM quotation_items WHERE quotation_id = ?').all(q.id as number);
    withItems.push({ ...q, items });
  }
  res.json({ quotations: withItems });
}));

adminRouter.post('/quotations', requirePermission('quotations.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const b = req.body || {};
  const buyerName = cleanString(b.buyer_name, 140);
  const buyerEmail = cleanString(b.buyer_email, 160);
  const items = Array.isArray(b.items) ? b.items : [];
  if (!buyerName || !isValidEmail(buyerEmail) || items.length === 0) {
    res.status(400).json({ error: 'Buyer name, valid email, and at least one line item are required.' });
    return;
  }

  const parsedItems = items.map((it: Record<string, unknown>) => ({
    productId: it.product_id ? Number(it.product_id) : null,
    productName: cleanString(it.product_name, 160) || 'Himalayan Pink Salt',
    grade: cleanString(it.grade, 100),
    quantity: Math.max(0.01, Number(it.quantity) || 1),
    unit: cleanString(it.unit, 20) || 'MT',
    unitPrice: Math.max(0, Number(it.unit_price) || 0),
  }));

  const totals = computeQuotationTotals(
    parsedItems,
    Number(b.packaging_charges) || 0,
    Number(b.shipping_charges) || 0,
    Number(b.discount_amount) || 0
  );

  const quoteNumber = `RAYA-QT-${Date.now().toString().slice(-6)}-${Math.floor(10 + Math.random() * 89)}`;
  const db = getDb();
  const r = await db
    .prepare(
      `INSERT INTO quotations (
        quote_number, inquiry_id, buyer_name, buyer_company, buyer_email, buyer_country,
        currency, incoterms, packaging_charges, shipping_charges, discount_amount,
        subtotal, total_amount, payment_terms, validity_date, notes, status, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      quoteNumber,
      b.inquiry_id ? Number(b.inquiry_id) : null,
      buyerName,
      cleanString(b.buyer_company, 160),
      buyerEmail,
      cleanString(b.buyer_country, 100),
      cleanString(b.currency, 10) || 'USD',
      cleanString(b.incoterms, 80) || 'FOB Karachi',
      totals.packagingCharges,
      totals.shippingCharges,
      totals.discountAmount,
      totals.subtotal,
      totals.totalAmount,
      cleanString(b.payment_terms, 240) || '50% Advance TT, 50% Against Copy of B/L',
      cleanString(b.validity_date, 40),
      cleanString(b.notes, 2000),
      'Draft',
      req.authUser!.id
    );

  const quotationId = Number(r.lastInsertRowid);
  for (const item of parsedItems) {
    await db.prepare(
      `INSERT INTO quotation_items (quotation_id, product_id, product_name, grade, quantity, unit, unit_price, line_total)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      quotationId,
      item.productId,
      item.productName,
      item.grade,
      item.quantity,
      item.unit,
      item.unitPrice,
      computeLineTotal(item.quantity, item.unitPrice)
    );
  }

  await logActivity({
    userId: req.authUser!.id,
    userEmail: req.authUser!.email,
    action: 'Quotation Created',
    entityType: 'quotation',
    entityId: quotationId,
    details: quoteNumber,
  });

  res.status(201).json({ id: quotationId, quoteNumber, totals });
}));

adminRouter.post('/quotations/:id/send', requirePermission('quotations.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const quote = await db.prepare('SELECT * FROM quotations WHERE id = ?').get<Record<string, unknown>>(id);
  if (!quote) {
    res.status(404).json({ error: 'Quotation not found.' });
    return;
  }

  // Sending a quote updates status to 'Sent' and updates inquiry to 'Quotation Sent' (never auto-confirms an order)
  await db.prepare("UPDATE quotations SET status = 'Sent', sent_at = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(id);
  if (quote.inquiry_id) {
    await db.prepare("UPDATE inquiries SET status = 'Quotation Sent', updated_at = datetime('now') WHERE id = ?").run(quote.inquiry_id as number);
  }

  const smtpHostRow = await db.prepare("SELECT setting_value FROM website_settings WHERE setting_key = 'smtp_host'").get<{ setting_value: string }>();
  const smtpConfigured = Boolean(smtpHostRow?.setting_value || process.env.SMTP_HOST);

  await logActivity({
    userId: req.authUser!.id,
    userEmail: req.authUser!.email,
    action: 'Quotation Marked Sent',
    entityType: 'quotation',
    entityId: id,
    details: `${quote.quote_number} -> ${quote.buyer_email}`,
  });

  res.json({
    ok: true,
    smtpConfigured,
    message: smtpConfigured
      ? 'Quotation dispatched and logged as Sent (awaiting buyer acceptance).'
      : 'Quotation status updated to Sent. Configure SMTP in Settings to dispatch automated emails directly, or download the PDF to email via your mail client.',
  });
}));

adminRouter.delete('/quotations/:id', requirePermission('quotations.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const db = getDb();
  await db.prepare('DELETE FROM quotations WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
}));

// --- EXPORT DESTINATIONS & PACKAGING ---
adminRouter.get('/export-management', requirePermission('export.manage'), asyncHandler(async (_req, res) => {
  const db = getDb();
  const destinations = await db.prepare('SELECT * FROM export_destinations ORDER BY id ASC').all();
  const packaging = await db.prepare('SELECT * FROM packaging_options ORDER BY id ASC').all();
  res.json({ destinations, packaging });
}));

adminRouter.post('/export-destinations', requirePermission('export.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const b = req.body || {};
  const countryName = cleanString(b.country_name, 100);
  if (!countryName) {
    res.status(400).json({ error: 'Country name is required.' });
    return;
  }
  const db = getDb();
  const r = await db
    .prepare(
      `INSERT INTO export_destinations (country_name, country_code, region, shipping_methods, transit_time_days, min_order_volume, notes, map_x, map_y)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      countryName,
      cleanString(b.country_code, 8),
      cleanString(b.region, 80),
      cleanString(b.shipping_methods, 200),
      cleanString(b.transit_time_days, 80),
      cleanString(b.min_order_volume, 120),
      cleanString(b.notes, 400),
      Number(b.map_x) || 50,
      Number(b.map_y) || 50
    );
  await logActivity({ userId: req.authUser!.id, userEmail: req.authUser!.email, action: 'Export Destination Added', entityType: 'export_destination', entityId: Number(r.lastInsertRowid) });
  res.status(201).json({ id: Number(r.lastInsertRowid) });
}));

adminRouter.delete('/export-destinations/:id', requirePermission('export.manage'), asyncHandler(async (req, res) => {
  await getDb().prepare('DELETE FROM export_destinations WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
}));

adminRouter.post('/packaging-options', requirePermission('export.manage'), asyncHandler(async (req, res) => {
  const b = req.body || {};
  const name = cleanString(b.name, 140);
  if (!name) {
    res.status(400).json({ error: 'Packaging option name is required.' });
    return;
  }
  const r = await getDb()
    .prepare(
      `INSERT INTO packaging_options (name, category_type, sizes_available, material, private_label_supported, moq, description, image_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      name,
      cleanString(b.category_type, 80) || 'Bulk',
      cleanString(b.sizes_available, 160),
      cleanString(b.material, 200),
      b.private_label_supported ? 1 : 0,
      cleanString(b.moq, 120),
      cleanString(b.description, 500),
      cleanString(b.image_url, 300)
    );
  res.status(201).json({ id: Number(r.lastInsertRowid) });
}));

adminRouter.delete('/packaging-options/:id', requirePermission('export.manage'), asyncHandler(async (req, res) => {
  await getDb().prepare('DELETE FROM packaging_options WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
}));

// --- MEDIA LIBRARY ---
adminRouter.get('/media', requirePermission('media.manage'), asyncHandler(async (req, res) => {
  const folder = cleanString(req.query.folder, 40);
  const db = getDb();
  const files =
    folder && folder !== 'all'
      ? await db.prepare('SELECT * FROM media_files WHERE folder = ? ORDER BY created_at DESC').all(folder)
      : await db.prepare('SELECT * FROM media_files ORDER BY created_at DESC').all();
  res.json({ files });
}));

adminRouter.post('/media/upload', requirePermission('media.manage'), upload.single('file'), asyncHandler(async (req: AuthedRequest, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No valid file uploaded.' });
    return;
  }
  const folderRaw = cleanString(req.body?.folder, 40) || 'general';
  const safeFolder = ['products', 'certificates', 'blog', 'general'].includes(folderRaw) ? folderRaw : 'general';
  const url = `/uploads/${safeFolder}/${req.file.filename}`;
  const db = getDb();
  const r = await db
    .prepare(
      'INSERT INTO media_files (filename, original_name, folder, mime_type, size_bytes, url, alt_text, uploaded_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(
      req.file.filename,
      req.file.originalname,
      safeFolder,
      req.file.mimetype,
      req.file.size,
      url,
      cleanString(req.body?.alt_text, 200) || req.file.originalname,
      req.authUser!.id
    );
  await logActivity({ userId: req.authUser!.id, userEmail: req.authUser!.email, action: 'Media Uploaded', entityType: 'media', entityId: Number(r.lastInsertRowid), details: url });
  res.status(201).json({ id: Number(r.lastInsertRowid), url, filename: req.file.filename, original_name: req.file.originalname, mime_type: req.file.mimetype });
}));

adminRouter.delete('/media/:id', requirePermission('media.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const file = await db.prepare('SELECT * FROM media_files WHERE id = ?').get<{ filename: string; folder: string }>(id);
  if (file) {
    const { UPLOADS_DIR } = getPaths();
    const resolved = path.resolve(UPLOADS_DIR, file.folder, file.filename);
    if (resolved.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
    await db.prepare('DELETE FROM media_files WHERE id = ?').run(id);
  }
  await logActivity({ userId: req.authUser!.id, userEmail: req.authUser!.email, action: 'Media Deleted', entityType: 'media', entityId: id });
  res.json({ ok: true });
}));

// --- BLOG MANAGEMENT ---
adminRouter.get('/blog', requirePermission('blog.manage'), asyncHandler(async (_req, res) => {
  const db = getDb();
  const posts = await db
    .prepare('SELECT b.*, c.name as category_name FROM blog_posts b LEFT JOIN blog_categories c ON c.id = b.category_id ORDER BY b.created_at DESC, b.id DESC')
    .all();
  const categories = await db.prepare('SELECT * FROM blog_categories ORDER BY name ASC').all();
  res.json({ posts, categories });
}));

adminRouter.post('/blog', requirePermission('blog.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const b = req.body || {};
  const title = cleanString(b.title, 200);
  const rawSlug = slugifyText(cleanString(b.slug, 200) || title);
  if (!title || !rawSlug) {
    res.status(400).json({ error: 'Article title is required.' });
    return;
  }
  const status = ['draft', 'published', 'scheduled'].includes(b.status) ? b.status : 'published';
  const db = getDb();
  const slug = await ensureUniqueSlug(db, 'blog_posts', rawSlug);
  const r = await db
    .prepare(
      `INSERT INTO blog_posts (category_id, title, slug, excerpt, content, featured_image, author_name, seo_title, seo_description, status, published_at, scheduled_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      b.category_id ? Number(b.category_id) : null,
      title,
      slug,
      cleanString(b.excerpt, 600),
      cleanString(b.content, 20000),
      cleanString(b.featured_image, 300),
      cleanString(b.author_name, 100) || req.authUser!.fullName,
      cleanString(b.seo_title, 180) || title,
      cleanString(b.seo_description, 300) || cleanString(b.excerpt, 300),
      status,
      status === 'published' ? cleanString(b.published_at, 40) || new Date().toISOString().slice(0, 10) : null,
      cleanString(b.scheduled_at, 40) || null
    );
  await logActivity({ userId: req.authUser!.id, userEmail: req.authUser!.email, action: 'Article Created', entityType: 'blog_post', entityId: Number(r.lastInsertRowid), details: title });
  res.status(201).json({ id: Number(r.lastInsertRowid), slug });
}));

adminRouter.put('/blog/:id', requirePermission('blog.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  const title = cleanString(b.title, 200);
  const rawSlug = slugifyText(cleanString(b.slug, 200) || title);
  if (!title || !rawSlug) {
    res.status(400).json({ error: 'Article title is required.' });
    return;
  }
  const db = getDb();
  const existingPost = await db.prepare('SELECT id FROM blog_posts WHERE id = ?').get<{ id: number }>(id);
  if (!existingPost) {
    res.status(404).json({ error: 'Article not found.' });
    return;
  }
  const slug = await ensureUniqueSlug(db, 'blog_posts', rawSlug, id);
  const status = ['draft', 'published', 'scheduled'].includes(b.status) ? b.status : 'published';
  await db
    .prepare(
      `UPDATE blog_posts SET category_id = ?, title = ?, slug = ?, excerpt = ?, content = ?, featured_image = ?,
       author_name = ?, seo_title = ?, seo_description = ?, status = ?, published_at = ?, scheduled_at = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(
      b.category_id ? Number(b.category_id) : null,
      title,
      slug,
      cleanString(b.excerpt, 600),
      cleanString(b.content, 20000),
      cleanString(b.featured_image, 300),
      cleanString(b.author_name, 100),
      cleanString(b.seo_title, 180) || title,
      cleanString(b.seo_description, 300) || cleanString(b.excerpt, 300),
      status,
      status === 'published' ? cleanString(b.published_at, 40) || new Date().toISOString().slice(0, 10) : null,
      cleanString(b.scheduled_at, 40) || null,
      id
    );
  await logActivity({ userId: req.authUser!.id, userEmail: req.authUser!.email, action: 'Article Updated', entityType: 'blog_post', entityId: id, details: title });
  res.json({ ok: true, slug });
}));

adminRouter.delete('/blog/:id', requirePermission('blog.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  await getDb().prepare('DELETE FROM blog_posts WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
}));

// --- CERTIFICATIONS MANAGEMENT ---
adminRouter.get('/certifications', requirePermission('certifications.manage'), asyncHandler(async (_req, res) => {
  const certifications = await getDb().prepare('SELECT * FROM certifications ORDER BY id DESC').all();
  res.json({ certifications });
}));

adminRouter.post('/certifications', requirePermission('certifications.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const b = req.body || {};
  const title = cleanString(b.title, 160);
  const fileUrl = cleanString(b.file_url, 300);
  if (!title || !fileUrl || !isSafeHttpOrRelativeUrl(fileUrl)) {
    res.status(400).json({ error: 'Certificate title and valid uploaded document URL are required.' });
    return;
  }
  const r = await getDb()
    .prepare(
      `INSERT INTO certifications (title, issuing_organization, certificate_number, issue_date, expiry_date, file_url, doc_type, is_verified, is_published)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      title,
      cleanString(b.issuing_organization, 160),
      cleanString(b.certificate_number, 100),
      cleanString(b.issue_date, 40),
      cleanString(b.expiry_date, 40),
      fileUrl,
      cleanString(b.doc_type, 80) || 'Certificate',
      b.is_verified ? 1 : 0,
      b.is_published === false ? 0 : 1
    );
  await logActivity({ userId: req.authUser!.id, userEmail: req.authUser!.email, action: 'Certification Added', entityType: 'certification', entityId: Number(r.lastInsertRowid), details: title });
  res.status(201).json({ id: Number(r.lastInsertRowid) });
}));

adminRouter.patch('/certifications/:id', requirePermission('certifications.manage'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  await getDb()
    .prepare("UPDATE certifications SET is_verified = ?, is_published = ?, updated_at = datetime('now') WHERE id = ?")
    .run(b.is_verified ? 1 : 0, b.is_published ? 1 : 0, id);
  res.json({ ok: true });
}));

adminRouter.delete('/certifications/:id', requirePermission('certifications.manage'), asyncHandler(async (req, res) => {
  await getDb().prepare('DELETE FROM certifications WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
}));

// --- TESTIMONIALS ---
adminRouter.get('/testimonials', requirePermission('cms.manage'), asyncHandler(async (_req, res) => {
  const testimonials = await getDb().prepare('SELECT * FROM testimonials ORDER BY sort_order ASC, id DESC').all();
  res.json({ testimonials });
}));

adminRouter.post('/testimonials', requirePermission('cms.manage'), asyncHandler(async (req, res) => {
  const b = req.body || {};
  const name = cleanString(b.customer_name, 120);
  const quote = cleanString(b.quote_text, 1000);
  if (!name || !quote) {
    res.status(400).json({ error: 'Customer name and quote are required.' });
    return;
  }
  const r = await getDb()
    .prepare(
      'INSERT INTO testimonials (customer_name, company_name, country, quote_text, rating, is_sample, is_published) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .run(
      name,
      cleanString(b.company_name, 140),
      cleanString(b.country, 80),
      quote,
      Math.min(5, Math.max(1, Number(b.rating) || 5)),
      b.is_sample ? 1 : 0,
      b.is_published === false ? 0 : 1
    );
  res.status(201).json({ id: Number(r.lastInsertRowid) });
}));

adminRouter.delete('/testimonials/:id', requirePermission('cms.manage'), asyncHandler(async (req, res) => {
  await getDb().prepare('DELETE FROM testimonials WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
}));

// --- NEWSLETTER ---
adminRouter.get('/newsletter', requirePermission('newsletter.manage'), asyncHandler(async (req, res) => {
  const q = cleanString(req.query.q, 120).toLowerCase();
  const db = getDb();
  const rows = q
    ? await db
        .prepare('SELECT * FROM newsletter_subscribers WHERE LOWER(email) LIKE ? OR LOWER(company) LIKE ? ORDER BY subscribed_at DESC')
        .all(`%${q}%`, `%${q}%`)
    : await db.prepare('SELECT * FROM newsletter_subscribers ORDER BY subscribed_at DESC').all();
  res.json({ subscribers: rows });
}));

adminRouter.patch('/newsletter/:id', requirePermission('newsletter.manage'), asyncHandler(async (req, res) => {
  const status = req.body?.status === 'unsubscribed' ? 'unsubscribed' : 'subscribed';
  await getDb()
    .prepare("UPDATE newsletter_subscribers SET status = ?, unsubscribed_at = CASE WHEN ? = 'unsubscribed' THEN datetime('now') ELSE NULL END WHERE id = ?")
    .run(status, status, Number(req.params.id));
  res.json({ ok: true });
}));

adminRouter.get('/newsletter/export/csv', requirePermission('newsletter.manage'), asyncHandler(async (_req, res) => {
  const rows = await getDb().prepare('SELECT * FROM newsletter_subscribers ORDER BY subscribed_at DESC').all<Record<string, unknown>>();
  const csv = buildCsv(
    ['Email', 'Name', 'Company', 'Status', 'Source Page', 'Subscribed At'],
    rows.map((r) => [r.email, r.name, r.company, r.status, r.source_page, r.subscribed_at])
  );
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="theraya-subscribers.csv"');
  res.send(csv);
}));

// --- CMS CONTENT, PAGE BUILDER & DESIGN CUSTOMIZER ---
adminRouter.get('/cms/overview', requirePermission('cms.manage'), asyncHandler(async (_req, res) => {
  const db = getDb();
  const draftSections = await db.prepare("SELECT * FROM page_sections WHERE page_slug = 'home' AND is_draft = 1 ORDER BY sort_order ASC").all();
  const publishedSections = await db.prepare("SELECT * FROM page_sections WHERE page_slug = 'home' AND is_draft = 0 ORDER BY sort_order ASC").all();
  const pages = await db.prepare('SELECT * FROM page_content ORDER BY page_slug ASC').all();
  const navigation = await db.prepare('SELECT * FROM navigation_menus ORDER BY sort_order ASC').all();
  const draftDesign = await db.prepare("SELECT settings_json FROM design_settings WHERE mode = 'draft' ORDER BY id DESC LIMIT 1").get<{ settings_json: string }>();
  const publishedDesign = await db.prepare("SELECT settings_json FROM design_settings WHERE mode = 'published' ORDER BY id DESC LIMIT 1").get<{ settings_json: string }>();
  const revisions = await db.prepare("SELECT id, entity_type, summary, created_at FROM revision_history ORDER BY created_at DESC LIMIT 15").all();

  res.json({
    draftSections,
    publishedSections,
    pages,
    navigation,
    draftDesign: draftDesign ? JSON.parse(draftDesign.settings_json) : {},
    publishedDesign: publishedDesign ? JSON.parse(publishedDesign.settings_json) : {},
    revisions,
  });
}));

adminRouter.put('/cms/sections', requirePermission('cms.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const sections = Array.isArray(req.body?.sections) ? (req.body.sections as Record<string, unknown>[]) : [];
  const publish = Boolean(req.body?.publish);
  const db = getDb();

  // Save draft sections
  await db.prepare("DELETE FROM page_sections WHERE page_slug = 'home' AND is_draft = 1").run();
  for (const [idx, s] of sections.entries()) {
    await db.prepare(
      `INSERT INTO page_sections (page_slug, section_key, section_type, title, subtitle, content_json, layout_variant, sort_order, is_enabled, is_draft)
       VALUES ('home', ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    ).run(
      cleanString(s.section_key, 80) || `custom_${idx}`,
      cleanString(s.section_type, 60) || 'custom_banner',
      cleanString(s.title, 200),
      cleanString(s.subtitle, 240),
      typeof s.content_json === 'string' ? s.content_json : JSON.stringify(s.content || {}),
      cleanString(s.layout_variant, 40) || 'default',
      idx + 1,
      s.is_enabled === false || s.is_enabled === 0 ? 0 : 1
    );
  }

  if (publish) {
    const prev = await db.prepare("SELECT * FROM page_sections WHERE page_slug = 'home' AND is_draft = 0 ORDER BY sort_order ASC").all();
    await db.prepare('INSERT INTO revision_history (entity_type, entity_id, snapshot_json, summary, created_by) VALUES (?, ?, ?, ?, ?)').run(
      'home_sections',
      'home',
      JSON.stringify(prev),
      'Published homepage layout & content',
      req.authUser!.id
    );

    await db.prepare("DELETE FROM page_sections WHERE page_slug = 'home' AND is_draft = 0").run();
    for (const [idx, s] of sections.entries()) {
      await db.prepare(
        `INSERT INTO page_sections (page_slug, section_key, section_type, title, subtitle, content_json, layout_variant, sort_order, is_enabled, is_draft)
         VALUES ('home', ?, ?, ?, ?, ?, ?, ?, ?, 0)`
      ).run(
        cleanString(s.section_key, 80) || `custom_${idx}`,
        cleanString(s.section_type, 60) || 'custom_banner',
        cleanString(s.title, 200),
        cleanString(s.subtitle, 240),
        typeof s.content_json === 'string' ? s.content_json : JSON.stringify(s.content || {}),
        cleanString(s.layout_variant, 40) || 'default',
        idx + 1,
        s.is_enabled === false || s.is_enabled === 0 ? 0 : 1
      );
    }
  }

  await logActivity({
    userId: req.authUser!.id,
    userEmail: req.authUser!.email,
    action: publish ? 'Homepage Sections Published' : 'Homepage Sections Draft Saved',
    entityType: 'page_sections',
  });
  res.json({ ok: true });
}));

adminRouter.put('/cms/design', requirePermission('design.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const tokens = req.body?.tokens || {};
  const publish = Boolean(req.body?.publish);
  const db = getDb();
  const json = JSON.stringify(tokens);

  await db.prepare("UPDATE design_settings SET settings_json = ?, updated_by = ?, updated_at = datetime('now') WHERE mode = 'draft'").run(
    json,
    req.authUser!.id
  );

  if (publish) {
    const prev = await db.prepare("SELECT settings_json FROM design_settings WHERE mode = 'published' ORDER BY id DESC LIMIT 1").get<{ settings_json: string }>();
    if (prev) {
      await db.prepare('INSERT INTO revision_history (entity_type, entity_id, snapshot_json, summary, created_by) VALUES (?, ?, ?, ?, ?)').run(
        'design_settings',
        'theme',
        prev.settings_json,
        'Published design customizer theme tokens',
        req.authUser!.id
      );
    }
    await db.prepare("UPDATE design_settings SET settings_json = ?, updated_by = ?, updated_at = datetime('now') WHERE mode = 'published'").run(
      json,
      req.authUser!.id
    );
  }

  await logActivity({
    userId: req.authUser!.id,
    userEmail: req.authUser!.email,
    action: publish ? 'Theme Design Published' : 'Theme Design Draft Saved',
    entityType: 'design_settings',
  });
  res.json({ ok: true });
}));

adminRouter.post('/cms/restore/:revisionId', requirePermission('design.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const db = getDb();
  const rev = await db.prepare('SELECT * FROM revision_history WHERE id = ?').get<{ entity_type: string; snapshot_json: string }>(Number(req.params.revisionId));
  if (!rev) {
    res.status(404).json({ error: 'Revision not found.' });
    return;
  }

  if (rev.entity_type === 'design_settings') {
    await db.prepare("UPDATE design_settings SET settings_json = ?, updated_by = ?, updated_at = datetime('now') WHERE mode IN ('draft','published')").run(
      rev.snapshot_json,
      req.authUser!.id
    );
  } else if (rev.entity_type === 'home_sections') {
    const sections = JSON.parse(rev.snapshot_json) as Record<string, unknown>[];
    for (const draftFlag of [0, 1]) {
      await db.prepare("DELETE FROM page_sections WHERE page_slug = 'home' AND is_draft = ?").run(draftFlag);
      for (const [idx, s] of sections.entries()) {
        await db.prepare(
          `INSERT INTO page_sections (page_slug, section_key, section_type, title, subtitle, content_json, layout_variant, sort_order, is_enabled, is_draft)
           VALUES ('home', ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          String(s.section_key || `section_${idx}`),
          String(s.section_type || 'custom_banner'),
          String(s.title || ''),
          String(s.subtitle || ''),
          String(s.content_json || '{}'),
          String(s.layout_variant || 'default'),
          idx + 1,
          Number(s.is_enabled ?? 1),
          draftFlag
        );
      }
    }
  }

  await logActivity({ userId: req.authUser!.id, userEmail: req.authUser!.email, action: 'Revision Restored', entityType: rev.entity_type, entityId: req.params.revisionId });
  res.json({ ok: true });
}));

adminRouter.put('/cms/pages/:slug', requirePermission('cms.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const slug = cleanString(req.params.slug, 100);
  if (!slug) {
    res.status(400).json({ error: 'Page slug is required.' });
    return;
  }
  const b = req.body || {};
  const pageTitle = cleanString(b.page_title, 160) || slug;
  let contentJsonStr = '{}';
  if (typeof b.content_json === 'string') {
    try {
      JSON.parse(b.content_json);
      contentJsonStr = b.content_json;
    } catch {
      res.status(400).json({ error: 'Content JSON must be valid JSON.' });
      return;
    }
  } else {
    contentJsonStr = JSON.stringify(b.content || {});
  }

  const db = getDb();
  const existing = await db.prepare('SELECT id FROM page_content WHERE page_slug = ?').get<{ id: number }>(slug);
  if (existing) {
    await db
      .prepare(
        `UPDATE page_content SET page_title = ?, seo_title = ?, seo_description = ?, og_image = ?, content_json = ?, updated_at = datetime('now')
         WHERE page_slug = ?`
      )
      .run(
        pageTitle,
        cleanString(b.seo_title, 180),
        cleanString(b.seo_description, 320),
        cleanString(b.og_image, 300),
        contentJsonStr,
        slug
      );
  } else {
    await db
      .prepare(
        `INSERT INTO page_content (page_slug, page_title, seo_title, seo_description, og_image, content_json)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        slug,
        pageTitle,
        cleanString(b.seo_title, 180),
        cleanString(b.seo_description, 320),
        cleanString(b.og_image, 300),
        contentJsonStr
      );
  }
  await logActivity({ userId: req.authUser!.id, userEmail: req.authUser!.email, action: 'CMS Page Updated', entityType: 'page_content', entityId: slug });
  res.json({ ok: true });
}));

adminRouter.put('/cms/navigation', requirePermission('cms.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const items = Array.isArray(req.body?.items)
    ? (req.body.items as { label?: string; url?: string; is_active?: boolean | number }[])
    : [];
  const db = getDb();
  await db.prepare("DELETE FROM navigation_menus WHERE location = 'header'").run();
  for (const [idx, it] of items.entries()) {
    if (it.label && it.url && isSafeHttpOrRelativeUrl(it.url)) {
      await db.prepare('INSERT INTO navigation_menus (location, label, url, sort_order, is_active) VALUES (?, ?, ?, ?, ?)').run(
        'header',
        cleanString(it.label, 60),
        cleanString(it.url, 200),
        idx + 1,
        it.is_active === false || it.is_active === 0 ? 0 : 1
      );
    }
  }
  res.json({ ok: true });
}));

// --- WEBSITE SETTINGS (SECRETS SAFE) ---
async function readMaskedAdminSettings(db: DbClient): Promise<Record<string, string>> {
  const rows = await db
    .prepare('SELECT setting_key, setting_value, setting_group, is_secret FROM website_settings')
    .all<{ setting_key: string; setting_value: string; setting_group: string; is_secret: number }>();
  const settings: Record<string, string> = {};
  for (const r of rows) {
    settings[r.setting_key] = r.is_secret ? (r.setting_value ? '••••••••' : '') : r.setting_value;
  }
  return settings;
}

adminRouter.get('/settings', requirePermission('settings.manage'), asyncHandler(async (_req, res) => {
  const settings = await readMaskedAdminSettings(getDb());
  res.json({ settings });
}));

adminRouter.put('/settings', requirePermission('settings.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const incoming = req.body?.settings;
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
    res.status(400).json({ error: 'Invalid settings payload.' });
    return;
  }
  const db = getDb();
  let updatedKeys = 0;
  for (const [rawKey, rawVal] of Object.entries(incoming as Record<string, unknown>)) {
    const key = cleanString(rawKey, 80);
    if (!key) continue;
    const val = String(rawVal ?? '').trim();
    if (key === 'smtp_pass' && (val === '' || val === '••••••••')) continue;
    await db.prepare(
      `INSERT INTO website_settings (setting_key, setting_value, updated_at) VALUES (?, ?, datetime('now'))
       ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = datetime('now')`
    ).run(key, val.slice(0, 4000));
    updatedKeys += 1;
  }
  await logActivity({
    userId: req.authUser!.id,
    userEmail: req.authUser!.email,
    action: 'Website Settings Updated',
    entityType: 'settings',
    details: `${updatedKeys} settings saved`,
  });
  const settings = await readMaskedAdminSettings(db);
  res.json({ ok: true, settings });
}));

// --- USERS & ROLES ---
adminRouter.get('/users', requirePermission('users.manage'), asyncHandler(async (_req, res) => {
  const db = getDb();
  const users = await db
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.is_active, u.last_login_at, u.created_at, r.id as role_id, r.name as role_name, r.slug as role_slug
       FROM admin_users u JOIN roles r ON r.id = u.role_id ORDER BY u.id ASC`
    )
    .all();
  const roles = await db.prepare('SELECT * FROM roles ORDER BY id ASC').all();
  const permissions = await db.prepare('SELECT * FROM permissions ORDER BY module, id').all();
  const rolePermissions = await db.prepare('SELECT * FROM role_permissions').all();
  res.json({ users, roles, permissions, rolePermissions });
}));

adminRouter.post('/users', requirePermission('users.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const b = req.body || {};
  const fullName = cleanString(b.full_name, 120);
  const email = cleanString(b.email, 160).toLowerCase();
  const password = String(b.password || '');
  const roleId = Number(b.role_id);
  if (!fullName || !isValidEmail(email) || !roleId) {
    res.status(400).json({ error: 'Name, valid email, and role are required.' });
    return;
  }
  const pwErr = validatePasswordStrength(password);
  if (pwErr) {
    res.status(400).json({ error: pwErr });
    return;
  }
  const db = getDb();
  try {
    const r = await db
      .prepare('INSERT INTO admin_users (full_name, email, password_hash, role_id, is_active) VALUES (?, ?, ?, ?, 1)')
      .run(fullName, email, hashPassword(password), roleId);
    await logActivity({ userId: req.authUser!.id, userEmail: req.authUser!.email, action: 'Admin User Created', entityType: 'admin_user', entityId: Number(r.lastInsertRowid), details: email });
    res.status(201).json({ id: Number(r.lastInsertRowid) });
  } catch {
    res.status(409).json({ error: 'An account with that email already exists.' });
  }
}));

adminRouter.patch('/users/:id', requirePermission('users.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  const db = getDb();
  if (id === req.authUser!.id && b.is_active === false) {
    res.status(400).json({ error: 'You cannot deactivate your own active session.' });
    return;
  }
  await db.prepare("UPDATE admin_users SET role_id = ?, is_active = ?, updated_at = datetime('now') WHERE id = ?").run(
    Number(b.role_id),
    b.is_active ? 1 : 0,
    id
  );
  res.json({ ok: true });
}));

// --- SECURITY LOGS & BACKUP ---
adminRouter.get('/security/logs', requirePermission('security.manage'), asyncHandler(async (_req, res) => {
  const db = getDb();
  const logs = await db.prepare('SELECT * FROM activity_logs ORDER BY created_at DESC, id DESC LIMIT 100').all();
  res.json({ logs, installLocked: isInstallLocked() });
}));

adminRouter.get('/security/backup', requirePermission('security.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const db = getDb();
  const tables = [
    'product_categories',
    'products',
    'product_images',
    'product_specifications',
    'product_documents',
    'inquiries',
    'inquiry_notes',
    'quotations',
    'quotation_items',
    'blog_categories',
    'blog_posts',
    'testimonials',
    'certifications',
    'export_destinations',
    'packaging_options',
    'newsletter_subscribers',
    'website_settings',
    'navigation_menus',
    'page_content',
    'page_sections',
    'design_settings',
  ];
  const snapshot: Record<string, unknown[]> = {};
  for (const t of tables) {
    if (t === 'website_settings') {
      snapshot[t] = await db.prepare('SELECT setting_key, setting_value, setting_group, is_secret FROM website_settings WHERE is_secret = 0').all();
    } else {
      snapshot[t] = await db.prepare(`SELECT * FROM ${t}`).all();
    }
  }
  await logActivity({ userId: req.authUser!.id, userEmail: req.authUser!.email, action: 'Full Database Backup Exported', entityType: 'system' });
  res.setHeader('Content-Disposition', `attachment; filename="theraya-backup-${new Date().toISOString().slice(0, 10)}.json"`);
  res.json({ exportedAt: new Date().toISOString(), version: '1.0', data: snapshot });
}));

adminRouter.post('/security/restore', requirePermission('security.manage'), asyncHandler(async (req: AuthedRequest, res) => {
  const data = req.body?.data;
  if (!data || typeof data !== 'object') {
    res.status(400).json({ error: 'Invalid backup payload.' });
    return;
  }
  const db = getDb();
  if (Array.isArray(data.website_settings)) {
    for (const s of data.website_settings) {
      if (s.setting_key && !s.is_secret) {
        await db.prepare(
          'INSERT INTO website_settings (setting_key, setting_value, setting_group) VALUES (?, ?, ?) ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value'
        ).run(s.setting_key, s.setting_value, s.setting_group || 'general');
      }
    }
  }
  await logActivity({ userId: req.authUser!.id, userEmail: req.authUser!.email, action: 'Settings Restored From Backup', entityType: 'system' });
  res.json({ ok: true, message: 'Backup configuration restored.' });
}));
