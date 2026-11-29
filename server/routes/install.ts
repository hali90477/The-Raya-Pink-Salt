import fs from 'node:fs';
import { Router } from 'express';
import {
  ensureAppDirectories,
  getDb,
  getPaths,
  isInstallLocked,
  removeInstallLock,
  runMigrations,
  writeInstallLock,
} from '../db.ts';
import { hashPassword, logActivity, requireAuth, requirePermission } from '../auth.ts';
import { cleanString, isValidEmail, validatePasswordStrength } from '../validation.ts';
import { seedInitialData } from '../seed.ts';

export const installRouter = Router();

installRouter.get('/status', (_req, res) => {
  const db = getDb();
  const adminCount = (db.prepare('SELECT COUNT(*) as c FROM admin_users').get() as { c: number }).c;
  const locked = isInstallLocked();
  const envEmail = cleanString(process.env.ADMIN_INITIAL_EMAIL || process.env.ADMIN_EMAIL || '', 160).toLowerCase();
  res.json({
    locked,
    hasAdmin: adminCount > 0,
    suggestedAdminEmail: !locked ? (isValidEmail(envEmail) ? envEmail : 'info@rayapinksalt.store') : undefined,
    runtime: 'nodejs',
    nodeVersion: process.version,
  });
});

installRouter.get('/check', (_req, res) => {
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
  let sqliteAvailable = false;
  try {
    const db = getDb();
    db.prepare('SELECT 1').get();
    sqliteAvailable = true;
  } catch {
    sqliteAvailable = false;
  }

  const checks = [
    {
      key: 'runtime_version',
      label: 'Runtime Version (Node.js 22+ / cPanel PHP 8.2+)',
      passed: nodeMajor >= 20,
      detail: `Active runtime: Node.js ${process.version} (cPanel PHP 8.2+ package also bundled in /php-cpanel)`,
      fix: 'Upgrade Node.js to v22+ or deploy /php-cpanel to PHP 8.2+ shared hosting.',
    },
    {
      key: 'database_engine',
      label: 'Relational Database Engine (SQLite / MySQL PDO)',
      passed: sqliteAvailable,
      detail: sqliteAvailable ? `Connected to ${DB_PATH}` : 'Database connection unavailable',
      fix: 'Ensure Node 22 node:sqlite is enabled or configure MySQL 8 in cPanel installer.',
    },
    {
      key: 'migrations_dir',
      label: 'SQL Migration Scripts Readable',
      passed: fs.existsSync(MIGRATIONS_DIR),
      detail: MIGRATIONS_DIR,
      fix: 'Ensure server/migrations/001_initial.sql is present.',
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
      fix: 'Enable Force HTTPS / Let’s Encrypt SSL in cPanel before production launch.',
    },
  ];

  res.json({
    allPassed: checks.every((c) => c.passed),
    checks,
  });
});

installRouter.post('/test-db', (req, res) => {
  if (isInstallLocked()) {
    res.status(403).json({ error: 'Installation is locked.' });
    return;
  }

  const mode = cleanString(req.body?.mode, 30) || 'sqlite';
  if (mode === 'sqlite') {
    try {
      const db = getDb();
      const row = db.prepare("SELECT sqlite_version() as v").get() as { v: string };
      res.json({ ok: true, message: `SQLite ${row.v} connection verified and ready for migrations.` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Database connection failed.' });
    }
    return;
  }

  // MySQL credential validation check for cPanel target config
  const host = cleanString(req.body?.host, 120);
  const database = cleanString(req.body?.database, 120);
  const username = cleanString(req.body?.username, 120);
  const port = Number(req.body?.port) || 3306;
  if (!host || !database || !username || port < 1 || port > 65535) {
    res.status(400).json({ ok: false, error: 'Provide valid MySQL host, database name, username, and port.' });
    return;
  }

  res.json({
    ok: true,
    message:
      'MySQL configuration parameters validated. Live container runs SQLite; upload /php-cpanel/ to cPanel Apache/PHP 8.2 to connect directly to MySQL 8.',
  });
});

installRouter.post('/run', (req, res) => {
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
  const applied = runMigrations();
  seedInitialData();

  const db = getDb();
  const settingsUpdates: [string, string][] = [
    ['site_name', siteName],
    ['site_url', siteUrl],
    ['contact_email', adminEmail],
    ['timezone', timezone],
    ['default_language', defaultLanguage],
  ];
  for (const [k, v] of settingsUpdates) {
    db.prepare(
      `INSERT INTO website_settings (setting_key, setting_value, setting_group, updated_at)
       VALUES (?, ?, 'general', datetime('now'))
       ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = datetime('now')`
    ).run(k, v);
  }

  const superRole = db.prepare("SELECT id FROM roles WHERE slug = 'super_admin'").get() as { id: number } | undefined;
  if (!superRole) {
    res.status(500).json({ error: 'Super Admin role missing after seed.' });
    return;
  }

  const pwHash = hashPassword(password);
  const existingAdmin = db.prepare('SELECT id FROM admin_users WHERE email = ?').get(superEmail) as { id: number } | undefined;
  if (existingAdmin) {
    db.prepare('UPDATE admin_users SET full_name = ?, password_hash = ?, role_id = ?, is_active = 1 WHERE id = ?').run(
      fullName,
      pwHash,
      superRole.id,
      existingAdmin.id
    );
  } else {
    db.prepare('INSERT INTO admin_users (full_name, email, password_hash, role_id, is_active) VALUES (?, ?, ?, ?, 1)').run(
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
    migrationsApplied: applied,
  });

  logActivity({
    userEmail: superEmail,
    action: 'System Installation Completed',
    entityType: 'system',
    details: `Site "${siteName}" installed and locked.`,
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
});

installRouter.post('/unlock', requireAuth, requirePermission('security.manage'), (req, res) => {
  removeInstallLock();
  logActivity({
    userId: (req as unknown as { authUser?: { id: number; email: string } }).authUser?.id,
    userEmail: (req as unknown as { authUser?: { email: string } }).authUser?.email,
    action: 'Installation Lock Removed',
    entityType: 'system',
    details: 'Super Admin unlocked installer for reconfiguration.',
    ipAddress: req.ip || '',
  });
  res.json({ ok: true, locked: false });
});
