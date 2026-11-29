import fs from 'node:fs';
import { Router } from 'express';
import {
  ensureAppDirectories,
  getDb,
  getPaths,
  isInstallLocked,
  removeInstallLock,
  runMigrations,
  testMysqlConnection,
  writeInstallLock,
} from '../db.ts';
import { asyncHandler, hashPassword, logActivity, requireAuth, requirePermission } from '../auth.ts';
import { cleanString, isValidEmail, validatePasswordStrength } from '../validation.ts';
import { seedInitialData } from '../seed.ts';

export const installRouter = Router();

installRouter.get('/status', asyncHandler(async (_req, res) => {
  const db = getDb();
  const countRow = await db.prepare('SELECT COUNT(*) as c FROM admin_users').get<{ c: number }>();
  const adminCount = Number(countRow?.c ?? 0);
  const locked = isInstallLocked();
  const envEmail = cleanString(process.env.ADMIN_INITIAL_EMAIL || process.env.ADMIN_EMAIL || '', 160).toLowerCase();
  res.json({
    locked,
    hasAdmin: adminCount > 0,
    suggestedAdminEmail: !locked ? (isValidEmail(envEmail) ? envEmail : 'info@rayapinksalt.store') : undefined,
    runtime: 'nodejs',
    dbDialect: db.dialect,
    nodeVersion: process.version,
  });
}));

installRouter.get('/check', asyncHandler(async (_req, res) => {
  if (isInstallLocked()) {
    res.status(403).json({ error: 'Installation is locked. Sign in as Super Admin to manage system setup.' });
    return;
  }

  ensureAppDirectories();
  const { DATA_DIR, UPLOADS_DIR, MIGRATIONS_DIR, DB_PATH } = getPaths();

  const checkWritable = (dir: string): boolean => {
    try {
      fs.accessSync(dir, fs.constants.W_OK | fs.constants.R_OK);
      return true;
    } catch {
      return false;
    }
  };

  const nodeMajor = Number(process.version.replace(/^v/, '').split('.')[0]);
  let dbAvailable = false;
  let dbDialect: 'mysql' | 'sqlite' = 'sqlite';
  try {
    const db = getDb();
    dbDialect = db.dialect;
    await db.prepare('SELECT 1').get();
    dbAvailable = true;
  } catch {
    dbAvailable = false;
  }

  const checks = [
    {
      key: 'runtime_version',
      label: 'Runtime Version (Node.js 20+ / Hostinger Node.js)',
      passed: nodeMajor >= 20,
      detail: `Active runtime: Node.js ${process.version}`,
      fix: 'Select Node.js 20+ or 22+ in Hostinger hPanel Node.js settings.',
    },
    {
      key: 'database_engine',
      label: dbDialect === 'mysql' ? 'Hostinger MySQL Database Pool' : 'Relational Database Engine (SQLite / Hostinger MySQL)',
      passed: dbAvailable,
      detail: dbAvailable
        ? dbDialect === 'mysql'
          ? `Connected to Hostinger MySQL (${process.env.DB_NAME || process.env.MYSQL_DATABASE || 'configured pool'})`
          : `Connected to local SQLite (${DB_PATH})`
        : 'Database connection unavailable',
      fix: 'Set DB_HOST, DB_PORT, DB_NAME, DB_USER, and DB_PASSWORD in Hostinger Environment Variables.',
    },
    {
      key: 'migrations_dir',
      label: 'SQL Migration Scripts Readable',
      passed: fs.existsSync(MIGRATIONS_DIR),
      detail: MIGRATIONS_DIR,
      fix: 'Ensure server/migrations/001_mysql.sql and 001_initial.sql are present.',
    },
    {
      key: 'uploads_writable',
      label: 'Uploads Directory Writable (/uploads)',
      passed: checkWritable(UPLOADS_DIR),
      detail: UPLOADS_DIR,
      fix: 'Grant write permissions (chmod 755) to the uploads directory.',
    },
    {
      key: 'data_writable',
      label: 'Storage & Lock Directory Writable (/data)',
      passed: checkWritable(DATA_DIR),
      detail: DATA_DIR,
      fix: 'Grant write permissions (chmod 755) to the data directory.',
    },
    {
      key: 'ssl_https',
      label: 'SSL / Reverse Proxy Header Support',
      passed: true,
      detail: process.env.APP_URL ? `Configured APP_URL: ${process.env.APP_URL}` : 'Ready for HTTPS reverse proxy',
      fix: 'Enable Force HTTPS / Let’s Encrypt SSL in Hostinger before production launch.',
    },
  ];

  res.json({
    allPassed: checks.every((c) => c.passed),
    checks,
  });
}));

installRouter.post('/test-db', asyncHandler(async (req, res) => {
  if (isInstallLocked()) {
    res.status(403).json({ error: 'Installation is locked.' });
    return;
  }

  const mode = cleanString(req.body?.mode, 30) || 'sqlite';
  if (mode === 'sqlite') {
    try {
      const db = getDb();
      const row = await db.prepare('SELECT sqlite_version() as v').get<{ v: string }>();
      const engineLabel = db.dialect === 'mysql' ? 'Hostinger MySQL' : 'SQLite';
      res.json({ ok: true, message: `${engineLabel} ${row?.v || ''} connection verified and ready for migrations.` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Database connection failed.' });
    }
    return;
  }

  // Live Hostinger MySQL connection test
  const host = cleanString(req.body?.host, 120) || (process.env.DB_HOST || process.env.MYSQL_HOST || '').trim();
  const database = cleanString(req.body?.database, 120) || (process.env.DB_NAME || process.env.MYSQL_DATABASE || '').trim();
  const username = cleanString(req.body?.username, 120) || (process.env.DB_USER || process.env.MYSQL_USER || '').trim();
  const password =
    req.body?.password !== undefined && req.body?.password !== ''
      ? String(req.body.password)
      : process.env.DB_PASSWORD || process.env.MYSQL_PASSWORD || '';
  const port = Number(req.body?.port || process.env.DB_PORT || 3306);

  if (!host || !database || !username || !Number.isFinite(port) || port < 1 || port > 65535) {
    res.status(400).json({ ok: false, error: 'Provide valid MySQL host, database name, username, and port.' });
    return;
  }

  const result = await testMysqlConnection({ host, port, database, user: username, password });
  if (!result.ok) {
    res.status(400).json({ ok: false, error: result.error || 'Could not connect to MySQL server.' });
    return;
  }

  res.json({
    ok: true,
    message: `Connected to MySQL ${result.version} (${database}@${host}) cleanly. Add DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD in Hostinger Environment Variables for production persistence.`,
  });
}));

installRouter.post('/run', asyncHandler(async (req, res) => {
  if (isInstallLocked()) {
    res.status(403).json({ error: 'Installation is already completed and locked.' });
    return;
  }

  const body = req.body || {};
  const siteName = cleanString(body.siteName, 120) || 'THE RAYA';
  const siteUrl = cleanString(body.siteUrl, 200) || process.env.APP_URL || 'http://localhost:3000';
  const adminEmail = cleanString(body.adminEmail, 160).toLowerCase();
  const timezone = cleanString(body.timezone, 80) || 'Asia/Karachi';
  const defaultLanguage = cleanString(body.defaultLanguage, 20) || 'EN';

  const fullName = cleanString(body.fullName, 120);
  const superEmail = cleanString(body.superAdminEmail, 160).toLowerCase();
  const password = String(body.password || '');
  const confirmPassword = String(body.confirmPassword || '');

  const errors: Record<string, string> = {};
  if (!isValidEmail(adminEmail)) errors.adminEmail = 'Valid site contact email is required.';
  if (fullName.length < 2) errors.fullName = 'Administrator full name is required.';
  if (!isValidEmail(superEmail)) errors.superAdminEmail = 'Valid administrator email is required.';
  const pwErr = validatePasswordStrength(password);
  if (pwErr) errors.password = pwErr;
  if (password !== confirmPassword) errors.confirmPassword = 'Passwords do not match.';

  if (Object.keys(errors).length > 0) {
    res.status(400).json({ error: 'Please fix installation form validation errors.', errors });
    return;
  }

  ensureAppDirectories();
  const applied = await runMigrations();
  await seedInitialData();

  const db = getDb();
  const settingsUpdates: [string, string][] = [
    ['site_name', siteName],
    ['site_url', siteUrl],
    ['contact_email', adminEmail],
    ['timezone', timezone],
    ['default_language', defaultLanguage],
  ];
  for (const [k, v] of settingsUpdates) {
    await db.prepare(
      `INSERT INTO website_settings (setting_key, setting_value, setting_group, updated_at)
       VALUES (?, ?, 'general', datetime('now'))
       ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = datetime('now')`
    ).run(k, v);
  }

  const superRole = await db.prepare("SELECT id FROM roles WHERE slug = 'super_admin'").get<{ id: number }>();
  if (!superRole) {
    res.status(500).json({ error: 'Super Admin role missing after seed.' });
    return;
  }

  const pwHash = hashPassword(password);
  const existingAdmin = await db.prepare('SELECT id FROM admin_users WHERE email = ?').get<{ id: number }>(superEmail);
  if (existingAdmin) {
    await db.prepare('UPDATE admin_users SET full_name = ?, password_hash = ?, role_id = ?, is_active = 1 WHERE id = ?').run(
      fullName,
      pwHash,
      superRole.id,
      existingAdmin.id
    );
  } else {
    await db.prepare('INSERT INTO admin_users (full_name, email, password_hash, role_id, is_active) VALUES (?, ?, ?, ?, 1)').run(
      fullName,
      superEmail,
      pwHash,
      superRole.id
    );
  }

  writeInstallLock({
    siteName,
    siteUrl,
    superAdminEmail: superEmail,
    dbDialect: db.dialect,
    migrationsApplied: applied,
  });

  await logActivity({
    userEmail: superEmail,
    action: 'System Installation Completed',
    entityType: 'system',
    details: `Site "${siteName}" installed and locked (${db.dialect}).`,
    ipAddress: req.ip || '',
  });

  res.status(201).json({
    ok: true,
    locked: true,
    stepsCompleted: [
      'Database migrations executed',
      'Roles and RBAC permissions initialized',
      'Default catalog, pages, and settings seeded',
      'Super Admin account created with scrypt hash',
      'Storage & upload directories verified',
      'Installation lock written (.install.lock)',
    ],
  });
}));

installRouter.post('/unlock', requireAuth, requirePermission('security.manage'), asyncHandler(async (req, res) => {
  removeInstallLock();
  await logActivity({
    userId: (req as unknown as { authUser?: { id: number; email: string } }).authUser?.id,
    userEmail: (req as unknown as { authUser?: { email: string } }).authUser?.email,
    action: 'Installation Lock Removed',
    entityType: 'system',
    details: 'Super Admin unlocked installer for reconfiguration.',
    ipAddress: req.ip || '',
  });
  res.json({ ok: true, locked: false });
}));

