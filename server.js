// server.ts
import "dotenv/config";
import express from "express";
import fs4 from "node:fs";
import path3 from "node:path";

// server/db.ts
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import mysql from "mysql2/promise";
var require2 = createRequire(import.meta.url);
var appRootCandidates = [
  process.cwd(),
  import.meta.dirname,
  path.resolve(import.meta.dirname, "..")
];
var APP_ROOT = appRootCandidates.find((dir) => fs.existsSync(path.join(dir, "server", "migrations"))) || process.cwd();
var DATA_DIR = path.resolve(APP_ROOT, "data");
var UPLOADS_DIR = path.resolve(APP_ROOT, "uploads");
var MIGRATIONS_DIR = path.resolve(APP_ROOT, "server", "migrations");
var DEFAULT_DB_PATH = path.join(DATA_DIR, "theraya.db");
var INSTALL_LOCK_PATH = path.join(DATA_DIR, ".install.lock");
function getDbPath() {
  return process.env.SQLITE_DB_PATH ? path.resolve(process.env.SQLITE_DB_PATH) : DEFAULT_DB_PATH;
}
function getMysqlConfig() {
  const dbUrl = (process.env.DATABASE_URL || "").trim();
  if (dbUrl && /^mysql2?:\/\//i.test(dbUrl)) {
    try {
      const parsed = new URL(dbUrl);
      const database2 = parsed.pathname.replace(/^\//, "");
      if (parsed.hostname && database2 && parsed.username) {
        return {
          host: parsed.hostname,
          port: Number(parsed.port) || 3306,
          database: database2,
          user: decodeURIComponent(parsed.username),
          password: decodeURIComponent(parsed.password || ""),
          ssl: process.env.DB_SSL === "true" || parsed.searchParams.get("ssl") === "true"
        };
      }
    } catch {
    }
  }
  const host = (process.env.DB_HOST || process.env.MYSQL_HOST || "").trim();
  const database = (process.env.DB_NAME || process.env.DB_DATABASE || process.env.MYSQL_DATABASE || "").trim();
  const user = (process.env.DB_USER || process.env.DB_USERNAME || process.env.MYSQL_USER || "").trim();
  const password = process.env.DB_PASSWORD ?? process.env.DB_PASS ?? process.env.MYSQL_PASSWORD ?? "";
  const port = Number(process.env.DB_PORT || process.env.MYSQL_PORT || 3306);
  if (!host || !database || !user) return null;
  return {
    host,
    port: Number.isFinite(port) && port > 0 ? port : 3306,
    database,
    user,
    password,
    ssl: process.env.DB_SSL === "true"
  };
}
function translateSqlForMysql(sql) {
  return sql.replace(/\bINSERT\s+OR\s+IGNORE\s+INTO\b/gi, "INSERT IGNORE INTO").replace(/\bdatetime\s*\(\s*'now'\s*\)/gi, "UTC_TIMESTAMP()").replace(/\bsqlite_version\s*\(\s*\)/gi, "VERSION()").replace(
    /ON\s+CONFLICT\s*\(\s*setting_key\s*\)\s*DO\s+UPDATE\s+SET\s+setting_value\s*=\s*excluded\.setting_value\s*,\s*updated_at\s*=\s*(?:UTC_TIMESTAMP\(\)|datetime\s*\(\s*'now'\s*\))/gi,
    "ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = UTC_TIMESTAMP()"
  ).replace(
    /ON\s+CONFLICT\s*\(\s*setting_key\s*\)\s*DO\s+UPDATE\s+SET\s+setting_value\s*=\s*excluded\.setting_value/gi,
    "ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)"
  );
}
var dbInstance = null;
var mysqlPool = null;
var sqliteRawDb = null;
function createMysqlClient(pool) {
  return {
    dialect: "mysql",
    prepare(sql) {
      const translated = translateSqlForMysql(sql);
      return {
        async get(...params) {
          const [rows] = await pool.query(translated, params);
          return rows[0];
        },
        async all(...params) {
          const [rows] = await pool.query(translated, params);
          return rows;
        },
        async run(...params) {
          const [res] = await pool.query(translated, params);
          return {
            lastInsertRowid: Number(res.insertId || 0),
            changes: Number(res.affectedRows || 0)
          };
        }
      };
    },
    async exec(sql) {
      const statements = sql.split(/;\s*(?:\r?\n|$)/).map((s) => s.trim()).filter((s) => s.length > 0 && !s.startsWith("--"));
      for (const stmt of statements) {
        await pool.query(stmt);
      }
    }
  };
}
function createSqliteClient(rawDb) {
  return {
    dialect: "sqlite",
    prepare(sql) {
      const stmt = rawDb.prepare(sql);
      return {
        async get(...params) {
          return stmt.get(...params);
        },
        async all(...params) {
          return stmt.all(...params);
        },
        async run(...params) {
          const res = stmt.run(...params);
          return {
            lastInsertRowid: Number(res.lastInsertRowid || 0),
            changes: Number(res.changes || 0)
          };
        }
      };
    },
    async exec(sql) {
      rawDb.exec(sql);
    }
  };
}
function ensureAppDirectories() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.mkdirSync(path.join(UPLOADS_DIR, "products"), { recursive: true });
  fs.mkdirSync(path.join(UPLOADS_DIR, "certificates"), { recursive: true });
  fs.mkdirSync(path.join(UPLOADS_DIR, "blog"), { recursive: true });
  fs.mkdirSync(path.join(UPLOADS_DIR, "general"), { recursive: true });
}
function getDb() {
  if (!dbInstance) {
    ensureAppDirectories();
    const mysqlCfg = getMysqlConfig();
    if (mysqlCfg) {
      mysqlPool = mysql.createPool({
        host: mysqlCfg.host,
        port: mysqlCfg.port,
        database: mysqlCfg.database,
        user: mysqlCfg.user,
        password: mysqlCfg.password,
        charset: "utf8mb4",
        dateStrings: true,
        waitForConnections: true,
        connectionLimit: 10,
        connectTimeout: 1e4,
        ssl: mysqlCfg.ssl ? { rejectUnauthorized: true } : void 0
      });
      dbInstance = createMysqlClient(mysqlPool);
      return dbInstance;
    }
    let DatabaseSync;
    try {
      ({ DatabaseSync } = require2("node:sqlite"));
    } catch (err) {
      throw new Error(
        `No Hostinger MySQL credentials found (DB_HOST/DB_NAME/DB_USER) and node:sqlite is unavailable on Node ${process.version}. Add Hostinger MySQL credentials in Environment Variables or use Node 24. Original error: ${err instanceof Error ? err.message : String(err)}`
      );
    }
    const dbPath = getDbPath();
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const rawDb = new DatabaseSync(dbPath);
    rawDb.exec("PRAGMA foreign_keys = ON;");
    rawDb.exec("PRAGMA busy_timeout = 5000;");
    rawDb.exec("PRAGMA journal_mode = WAL;");
    rawDb.exec("PRAGMA synchronous = NORMAL;");
    rawDb.exec("PRAGMA wal_autocheckpoint = 100;");
    sqliteRawDb = rawDb;
    dbInstance = createSqliteClient(rawDb);
  }
  return dbInstance;
}
function checkpointDb() {
  if (!sqliteRawDb) return;
  try {
    sqliteRawDb.exec("PRAGMA wal_checkpoint(TRUNCATE);");
  } catch {
  }
}
async function closeDb() {
  if (sqliteRawDb) {
    try {
      sqliteRawDb.exec("PRAGMA wal_checkpoint(TRUNCATE);");
      sqliteRawDb.close();
    } catch {
    }
    sqliteRawDb = null;
  }
  if (mysqlPool) {
    try {
      await mysqlPool.end();
    } catch {
    }
    mysqlPool = null;
  }
  dbInstance = null;
}
async function testMysqlConnection(cfg) {
  try {
    const conn = await mysql.createConnection({
      host: cfg.host,
      port: cfg.port,
      database: cfg.database,
      user: cfg.user,
      password: cfg.password,
      connectTimeout: 6e3
    });
    const [rows] = await conn.query("SELECT VERSION() as v");
    await conn.end();
    return { ok: true, version: String(rows[0]?.v || "MySQL") };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "MySQL connection failed." };
  }
}
async function runMigrations() {
  const db = getDb();
  if (db.dialect === "mysql") {
    await db.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id INT AUTO_INCREMENT PRIMARY KEY,
        version VARCHAR(64) NOT NULL UNIQUE,
        applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    const appliedRows2 = await db.prepare("SELECT version FROM schema_migrations").all();
    const applied2 = new Set(appliedRows2.map((r) => r.version));
    const mysqlSchemaPath = path.join(MIGRATIONS_DIR, "001_mysql.sql");
    if (!applied2.has("001_mysql.sql") && fs.existsSync(mysqlSchemaPath)) {
      const sql = fs.readFileSync(mysqlSchemaPath, "utf8");
      await db.exec(sql);
      await db.prepare("INSERT IGNORE INTO schema_migrations (version) VALUES (?)").run("001_mysql.sql");
      return ["001_mysql.sql"];
    }
    return [];
  }
  await db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      version TEXT NOT NULL UNIQUE,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  const files = fs.existsSync(MIGRATIONS_DIR) ? fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith(".sql") && !f.includes("mysql")).sort() : [];
  const appliedRows = await db.prepare("SELECT version FROM schema_migrations").all();
  const applied = new Set(appliedRows.map((r) => r.version));
  const newlyApplied = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf8");
    await db.exec(sql);
    await db.prepare("INSERT INTO schema_migrations (version) VALUES (?)").run(file);
    newlyApplied.push(file);
  }
  checkpointDb();
  return newlyApplied;
}
function isInstallLocked() {
  return fs.existsSync(INSTALL_LOCK_PATH);
}
function writeInstallLock(payload) {
  ensureAppDirectories();
  fs.writeFileSync(
    INSTALL_LOCK_PATH,
    JSON.stringify({ ...payload, lockedAt: (/* @__PURE__ */ new Date()).toISOString() }, null, 2),
    { mode: 384 }
  );
}
function removeInstallLock() {
  if (fs.existsSync(INSTALL_LOCK_PATH)) {
    fs.unlinkSync(INSTALL_LOCK_PATH);
  }
}
function getPaths() {
  return {
    DATA_DIR,
    UPLOADS_DIR,
    MIGRATIONS_DIR,
    DB_PATH: getDbPath(),
    INSTALL_LOCK_PATH
  };
}

// server/auth.ts
import crypto from "node:crypto";
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}
function verifyPassword(password, storedHash) {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, "hex");
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}
function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}
function formatUtcDatetime(date) {
  return date.toISOString().slice(0, 19).replace("T", " ");
}
function parseUtcDatetime(raw) {
  if (raw instanceof Date) return raw.getTime();
  const s = String(raw || "").trim();
  if (!s) return 0;
  return new Date(s.includes("T") ? s : `${s.replace(" ", "T")}Z`).getTime();
}
async function createSession(userId, ip, userAgent) {
  const db = getDb();
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  const expiresDate = new Date(Date.now() + 1e3 * 60 * 60 * 24 * 7);
  const expiresAtDb = formatUtcDatetime(expiresDate);
  await db.prepare("INSERT INTO admin_sessions (user_id, token_hash, ip_address, user_agent, expires_at) VALUES (?, ?, ?, ?, ?)").run(userId, tokenHash, ip.slice(0, 80), userAgent.slice(0, 240), expiresAtDb);
  return { token, expiresAt: expiresDate.toISOString() };
}
var SESSION_COOKIE_NAME = "raya_admin_session";
function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}
function extractSessionToken(req) {
  const authHeader = req.headers.authorization || "";
  if (authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer && bearer !== "cookie-session") return bearer;
  }
  const cookies = parseCookies(req.headers.cookie);
  return (cookies[SESSION_COOKIE_NAME] || "").trim();
}
function setSessionCookie(req, res, token) {
  const isHttps = req.secure || req.headers["x-forwarded-proto"] === "https";
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${60 * 60 * 24 * 7}`
  ];
  if (isHttps) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}
function clearSessionCookie(req, res) {
  const isHttps = req.secure || req.headers["x-forwarded-proto"] === "https";
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0"
  ];
  if (isHttps) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}
async function deleteSessionByToken(token) {
  const db = getDb();
  await db.prepare("DELETE FROM admin_sessions WHERE token_hash = ?").run(hashToken(token));
}
async function getAuthUserFromToken(token) {
  if (!token) return null;
  const db = getDb();
  const row = await db.prepare(
    `SELECT u.id, u.full_name, u.email, u.is_active, r.slug as role_slug, r.name as role_name, s.expires_at, r.id as role_id
       FROM admin_sessions s
       JOIN admin_users u ON u.id = s.user_id
       JOIN roles r ON r.id = u.role_id
       WHERE s.token_hash = ?`
  ).get(hashToken(token));
  if (!row || !row.is_active) return null;
  if (parseUtcDatetime(row.expires_at) < Date.now()) {
    await db.prepare("DELETE FROM admin_sessions WHERE token_hash = ?").run(hashToken(token));
    return null;
  }
  const perms = await db.prepare(
    `SELECT p.perm_key
       FROM role_permissions rp
       JOIN permissions p ON p.id = rp.permission_id
       WHERE rp.role_id = ?`
  ).all(row.role_id);
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    roleSlug: row.role_slug,
    roleName: row.role_name,
    permissions: perms.map((p) => p.perm_key)
  };
}
function requireAuth(req, res, next) {
  const token = extractSessionToken(req);
  if (!token) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  getAuthUserFromToken(token).then((user) => {
    if (!user) {
      res.status(401).json({ error: "Session expired or invalid." });
      return;
    }
    req.authUser = user;
    next();
  }).catch(next);
}
function requirePermission(permKey) {
  return (req, res, next) => {
    const user = req.authUser;
    if (!user) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    if (user.roleSlug === "super_admin" || user.permissions.includes(permKey)) {
      next();
      return;
    }
    res.status(403).json({ error: `Permission denied: requires ${permKey}.` });
  };
}
async function logActivity(params) {
  try {
    const db = getDb();
    await db.prepare(
      `INSERT INTO activity_logs (user_id, user_email, action, entity_type, entity_id, details, ip_address, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      params.userId ?? null,
      params.userEmail ?? "",
      params.action,
      params.entityType ?? "",
      String(params.entityId ?? ""),
      params.details ?? "",
      params.ipAddress ?? "",
      params.status ?? "success"
    );
  } catch {
  }
}
var rateBuckets = /* @__PURE__ */ new Map();
function rateLimit(keyPrefix, maxRequests, windowMs) {
  return (req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    const existing = rateBuckets.get(key);
    if (!existing || existing.resetAt < now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (existing.count >= maxRequests) {
      res.status(429).json({ error: "Too many requests. Please wait a moment and try again." });
      return;
    }
    existing.count += 1;
    next();
  };
}

// server/validation.ts
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function isValidEmail(email) {
  return EMAIL_RE.test(String(email || "").trim());
}
function isSafeHttpOrRelativeUrl(url) {
  const trimmed = String(url || "").trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("/")) return !trimmed.startsWith("//");
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}
function cleanString(value, maxLen = 500) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}
function validateQuoteSubmission(raw) {
  const errors = {};
  const websiteHoneypot = cleanString(raw.websiteHoneypot, 200);
  if (websiteHoneypot) {
    errors._spam = "Spam check failed.";
    return { ok: false, errors };
  }
  const fullName = cleanString(raw.fullName, 120);
  const companyName = cleanString(raw.companyName, 160);
  const businessEmail = cleanString(raw.businessEmail, 160);
  const phoneWhatsapp = cleanString(raw.phoneWhatsapp, 60);
  const country = cleanString(raw.country, 100);
  const productRequired = cleanString(raw.productRequired, 160);
  const productGrade = cleanString(raw.productGrade, 120);
  const quantityRequired = cleanString(raw.quantityRequired, 120);
  const packagingRequirements = cleanString(raw.packagingRequirements, 300);
  const privateLabelRequired = Boolean(raw.privateLabelRequired);
  const shippingDestination = cleanString(raw.shippingDestination, 160);
  const additionalMessage = cleanString(raw.additionalMessage, 2500);
  if (fullName.length < 2) errors.fullName = "Full name is required (at least 2 characters).";
  if (companyName.length < 2) errors.companyName = "Company name is required.";
  if (!isValidEmail(businessEmail)) errors.businessEmail = "Please enter a valid business email address.";
  if (phoneWhatsapp.length < 6) errors.phoneWhatsapp = "Valid phone or WhatsApp number is required.";
  if (country.length < 2) errors.country = "Country is required.";
  if (productRequired.length < 2) errors.productRequired = "Please specify the required product.";
  if (quantityRequired.length < 1) errors.quantityRequired = "Please specify the required quantity.";
  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    errors: {},
    data: {
      fullName,
      companyName,
      businessEmail,
      phoneWhatsapp,
      country,
      productRequired,
      productGrade,
      quantityRequired,
      packagingRequirements,
      privateLabelRequired,
      shippingDestination,
      additionalMessage
    }
  };
}
function validatePasswordStrength(password) {
  if (typeof password !== "string" || password.length < 8) {
    return "Password must be at least 8 characters long.";
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "Password must contain both letters and numbers.";
  }
  return null;
}

// server/seed.ts
var IMG_HERO = "/src/assets/images/hero_himalayan_salt_1795883456386.jpg";
var IMG_CHUNKS_BLOCKS = "/src/assets/images/salt_chunks_blocks_1795883456518.jpg";
var IMG_FINE_GRANULES = "/src/assets/images/salt_fine_granules_1795883456404.jpg";
var IMG_LAMP = "/src/assets/images/himalayan_salt_lamp_1795883455844.jpg";
var IMG_SHIP = "/src/assets/images/cargo_export_ship_1795883457344.jpg";
var IMG_MINE = "/src/assets/images/himalayan_salt_mine_1795883456622.jpg";
var OFFICIAL_LOGO = "/assets/aistudio/file_000000009368820b89c7ec43a7a6edab_d3283cd1.png";
async function seedInitialData() {
  const db = getDb();
  const roles = [
    { slug: "super_admin", name: "Super Admin", description: "Full unrestricted system, security, user, and backup control." },
    { slug: "administrator", name: "Administrator", description: "Full operational access to catalog, CRM, quotations, CMS, and settings." },
    { slug: "content_manager", name: "Content Manager", description: "Manage website content, design customizer, page builder, blog, and media." },
    { slug: "sales_manager", name: "Sales Manager", description: "Manage B2B inquiries, CRM notes, quotations, and export destinations." }
  ];
  for (const r of roles) {
    await db.prepare("INSERT OR IGNORE INTO roles (slug, name, description) VALUES (?, ?, ?)").run(r.slug, r.name, r.description);
  }
  const perms = [
    { key: "dashboard.view", label: "View Dashboard", module: "Dashboard" },
    { key: "products.manage", label: "Manage Products & Categories", module: "Catalog" },
    { key: "inquiries.manage", label: "Manage Inquiries & CRM", module: "CRM" },
    { key: "quotations.manage", label: "Create & Send Quotations", module: "CRM" },
    { key: "export.manage", label: "Manage Export & Packaging", module: "Logistics" },
    { key: "cms.manage", label: "Manage Content & Page Builder", module: "CMS" },
    { key: "design.manage", label: "Customize Theme & Design", module: "CMS" },
    { key: "blog.manage", label: "Manage Blog Articles", module: "CMS" },
    { key: "media.manage", label: "Manage Media Library", module: "Media" },
    { key: "certifications.manage", label: "Manage Certifications", module: "Compliance" },
    { key: "newsletter.manage", label: "Manage Newsletter Subscribers", module: "Marketing" },
    { key: "seo.manage", label: "Manage SEO & Sitemaps", module: "SEO" },
    { key: "settings.manage", label: "Manage Website Settings", module: "Settings" },
    { key: "users.manage", label: "Manage Admin Users & Roles", module: "Security" },
    { key: "security.manage", label: "Security Logs & Backups", module: "Security" }
  ];
  for (const p of perms) {
    await db.prepare("INSERT OR IGNORE INTO permissions (perm_key, label, module) VALUES (?, ?, ?)").run(p.key, p.label, p.module);
  }
  const roleRows = await db.prepare("SELECT id, slug FROM roles").all();
  const permRows = await db.prepare("SELECT id, perm_key FROM permissions").all();
  const permMap = new Map(permRows.map((p) => [p.perm_key, p.id]));
  const rolePerms = {
    super_admin: perms.map((p) => p.key),
    administrator: perms.filter((p) => p.key !== "users.manage" && p.key !== "security.manage").map((p) => p.key),
    content_manager: ["dashboard.view", "products.manage", "cms.manage", "design.manage", "blog.manage", "media.manage", "certifications.manage", "seo.manage"],
    sales_manager: ["dashboard.view", "inquiries.manage", "quotations.manage", "export.manage", "newsletter.manage"]
  };
  for (const role of roleRows) {
    for (const key of rolePerms[role.slug] || []) {
      const pid = permMap.get(key);
      if (pid) {
        await db.prepare("INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)").run(role.id, pid);
      }
    }
  }
  const rawEnvEmail = (process.env.ADMIN_INITIAL_EMAIL || process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const configuredAdminEmail = isValidEmail(rawEnvEmail) ? rawEnvEmail : "";
  const initialAdminEmail = configuredAdminEmail || "info@rayapinksalt.store";
  const initialAdminPassword = process.env.ADMIN_INITIAL_PASSWORD || process.env.ADMIN_PASSWORD || "";
  const adminCount = Number((await db.prepare("SELECT COUNT(*) as c FROM admin_users").get())?.c ?? 0);
  if (adminCount === 0 && initialAdminPassword.length >= 8) {
    const superRole = roleRows.find((r) => r.slug === "super_admin");
    if (superRole) {
      await db.prepare(
        "INSERT OR IGNORE INTO admin_users (full_name, email, password_hash, role_id) VALUES (?, ?, ?, ?)"
      ).run("THE RAYA Super Admin", initialAdminEmail, hashPassword(initialAdminPassword), superRole.id);
    }
  } else if (adminCount === 1 && configuredAdminEmail && configuredAdminEmail !== "admin@theraya.pk") {
    const defaultSeeded = await db.prepare("SELECT id FROM admin_users WHERE email = 'admin@theraya.pk' AND full_name = 'THE RAYA Super Admin'").get();
    if (defaultSeeded) {
      await db.prepare("UPDATE admin_users SET email = ? WHERE id = ?").run(configuredAdminEmail, defaultSeeded.id);
    }
  }
  const catCount = Number((await db.prepare("SELECT COUNT(*) as c FROM product_categories").get())?.c ?? 0);
  if (catCount === 0) {
    const categories = [
      { name: "Edible Himalayan Pink Salt", slug: "edible-himalayan-pink-salt", desc: "Extra fine, fine, coarse grains, crystals, and gourmet flavoured edible salts.", img: IMG_FINE_GRANULES, order: 1 },
      { name: "Himalayan Salt Lamps", slug: "himalayan-salt-lamps", desc: "Artisan-carved natural and geometric salt lamps with UL/CE electrical fittings.", img: IMG_LAMP, order: 2 },
      { name: "Salt Candle Holders", slug: "salt-candle-holders", desc: "Hand-crafted natural and carved pink salt candle holders for ambient lighting.", img: IMG_CHUNKS_BLOCKS, order: 3 },
      { name: "Salt Bowls & Serveware", slug: "salt-bowls-serveware", desc: "Artisanal salt bowls, serving plates, and trays for gourmet culinary presentation.", img: IMG_CHUNKS_BLOCKS, order: 4 },
      { name: "Salt Tiles, Bricks & Wall Panels", slug: "salt-tiles-bricks-wall-panels", desc: "Precision-cut Himalayan salt tiles and backlit panels for wellness and interior cladding.", img: IMG_CHUNKS_BLOCKS, order: 5 },
      { name: "Salt Cooking Collection", slug: "salt-cooking-collection", desc: "Salt cooking slabs, grilling blocks, chopping boards, and gourmet spice grinders.", img: IMG_CHUNKS_BLOCKS, order: 6 },
      { name: "Bath & Spa Collection", slug: "bath-spa-collection", desc: "Pure Himalayan bath salts, soak crystals, and spa minerals for wellness.", img: IMG_HERO, order: 7 },
      { name: "Decorative Salt Collection", slug: "decorative-salt-collection", desc: "Salt sculptures, animal figurines, lanterns, and custom decorative ornaments.", img: IMG_LAMP, order: 8 },
      { name: "Animal Salt Licks", slug: "animal-salt-licks", desc: "Mineral-rich livestock salt licks for horses, cattle, sheep, and goats.", img: IMG_CHUNKS_BLOCKS, order: 9 },
      { name: "Industrial & Bulk Salt", slug: "industrial-bulk-salt", desc: "Bulk rock salt and industrial grade pink salt for large scale applications.", img: IMG_MINE, order: 10 }
    ];
    for (const c of categories) {
      await db.prepare(
        "INSERT INTO product_categories (name, slug, description, image_url, sort_order) VALUES (?, ?, ?, ?, ?)"
      ).run(c.name, c.slug, c.desc, c.img, c.order);
    }
    const catRows = await db.prepare("SELECT id, slug FROM product_categories").all();
    const catBySlug = new Map(catRows.map((c) => [c.slug, c.id]));
    const products = [
      {
        catSlug: "edible-himalayan-pink-salt",
        name: "Edible Himalayan Pink Salt (Fine, Coarse & Gourmet)",
        slug: "edible-himalayan-pink-salt",
        shortDesc: "Pure 100% natural food-grade Himalayan pink salt available in extra fine, fine, coarse grains, and gourmet blends.",
        fullDesc: "Extracted from deep Khewra Salt Range seams and processed in certified food-grade stainless-steel facilities, THE RAYA Edible Pink Salt is rich in trace minerals with zero anti-caking additives or artificial bleaching. Supplied worldwide to food manufacturers, spice packers, and retail distributors.",
        grades: ["Extra Fine Powder (100 Mesh)", "Table Fine (50 Mesh)", "Medium Grain (2\u20133 mm)", "Coarse Grinder (3\u20135 mm)", "Gourmet Smoked / Garlic Blends"],
        variations: ["Natural Pure Pink", "Dark Mineral Rich", "White Himalayan Salt", "Herbed & Spiced Blends"],
        packaging: ["25 kg / 50 kg PP Lined Bags", "1,000 kg Jumbo FIBC Bags", "500g / 1kg Stand-Up Zip Pouches", "Glass & PET Grinder Jars"],
        applications: ["Commercial food processing & bakeries", "Retail tabletop seasoning & grinders", "Meat curing & snack seasoning", "Gourmet culinary packaging"],
        moq: "1 x 20ft FCL (24\u201326 MT) or 5 MT LCL",
        img: IMG_FINE_GRANULES,
        gallery: [IMG_FINE_GRANULES, IMG_HERO, IMG_MINE],
        featured: 1,
        order: 1,
        specs: [
          ["NaCl Purity", "97.5 \u2013 98.6", "%"],
          ["Moisture Content", "< 0.20", "%"],
          ["Water Insoluble Matter", "< 0.15", "%"],
          ["Heavy Metals", "Below Codex Alimentarius Limits", "ppm"],
          ["Origin", "Khewra Salt Range, Pakistan", "Geo"]
        ]
      },
      {
        catSlug: "himalayan-salt-lamps",
        name: "Artisan Himalayan Salt Lamps",
        slug: "himalayan-salt-lamps",
        shortDesc: "Hand-carved natural rock and geometric Himalayan salt lamps fitted with kiln-dried wood bases and UL/CE electrical cords.",
        fullDesc: "Expertly hand-carved by master artisans in Pakistan from authentic pink salt boulders. Each lamp rests upon a kiln-dried Sheesham wood base and includes a heat-resistant socket with certified dimmer cords for ambient wellness and hospitality lighting.",
        grades: ["Natural Shape (2\u20133 kg, 3\u20135 kg, 5\u20137 kg, 7\u201310 kg)", "Crafted Sphere / Pyramid / Cylinder", "USB Mini Night Lights"],
        variations: ["UL Listed US Plug", "CE Certified EU Plug", "BS Certified UK Plug", "SAA Certified AU Plug"],
        packaging: ["Individual Color Gift Box with EPE Foam", "4\u20138 Units per Master Export Carton", "Palletized Crates"],
        applications: ["Home decor & wellness retail chains", "Hospitality, hotel rooms & spa ambiance", "Corporate & seasonal gifting", "E-commerce private label brands"],
        moq: "200 Units (Mixed Sizes)",
        img: IMG_LAMP,
        gallery: [IMG_LAMP, IMG_MINE],
        featured: 1,
        order: 2,
        specs: [
          ["Weight Options", "2\u20133 kg / 3\u20135 kg / 5\u20137 kg / 7\u201310 kg", "Weight"],
          ["Base Material", "Kiln-Dried Sheesham Rosewood / Marble", "Base"],
          ["Electrical", "E12 / E14 Heat-Resistant Lamp Fitting (15W)", "Power"],
          ["Compliance", "UL / CE / UKCA / SAA Certified Cords", "Safety"],
          ["Moisture Protection", "Double Shrink-Wrap + Silica Gel Pouch", "Packaging"]
        ]
      },
      {
        catSlug: "salt-candle-holders",
        name: "Hand-Carved Salt Candle Holders",
        slug: "salt-candle-holders",
        shortDesc: "Natural rock and precision-carved tealight candle holders designed for soothing ambient table lighting.",
        fullDesc: "Crafted from solid pink salt crystals, these candle holders emit a warm amber glow when illuminated by tealight or votive candles. Ideal for restaurant table settings, spa relaxation rooms, and gift retail collections.",
        grades: ["Natural Rock Tealight", "Cylindrical & Spherical Carved", "Heart & Star Festive Shapes", "Metal Stand Multi-Holder Sets"],
        variations: ["Natural Polished Top", "Raw Chiseled Surface", "Dark Rose Mineral Finish"],
        packaging: ["Individual Inner Box with Protective Padding", "12\u201324 Units per Master Carton", "Secure Export Pallets"],
        applications: ["Restaurant & hotel hospitality tabletop", "Spa & wellness centers", "Gift retail & home decor boutiques", "Holiday seasonal displays"],
        moq: "500 Pieces",
        img: IMG_CHUNKS_BLOCKS,
        gallery: [IMG_CHUNKS_BLOCKS, IMG_LAMP],
        featured: 1,
        order: 3,
        specs: [
          ["Height", "7 \u2013 12", "cm"],
          ["Diameter", "8 \u2013 12", "cm"],
          ["Weight", "0.8 \u2013 2.2", "kg"],
          ["Candle Compatibility", "Standard Tea-Light / Votive", "Fit"],
          ["Finish", "Hand-Polished or Natural Chiseled", "Surface"]
        ]
      },
      {
        catSlug: "salt-bowls-serveware",
        name: "Gourmet Salt Bowls & Serveware",
        slug: "salt-bowls-serveware",
        shortDesc: "Solid carved salt bowls, platters, serving trays, and mortar & pestle sets for culinary presentation.",
        fullDesc: "Carved from single blocks of pure pink salt, THE RAYA salt serveware imparts a subtle, elegant salinity to chilled foods, salads, sushi, and carpaccio while offering stunning tableside presentation for gourmet catering.",
        grades: ["Round & Oval Salt Bowls", "Sushi & Appetizer Platters", "Salt Shot Glasses", "Mortar & Pestle Sets"],
        variations: ["Polished Food-Contact Surface", "Natural Exterior Crust", "Nested Serving Sets"],
        packaging: ["Gift Box with Moulded Foam Protection", "Export Master Cartons", "Palletized Transport"],
        applications: ["Fine dining restaurants & catering", "Seafood & sushi display bars", "Gourmet kitchenware retail", "Boutique hospitality"],
        moq: "250 Sets / Pieces",
        img: IMG_CHUNKS_BLOCKS,
        gallery: [IMG_CHUNKS_BLOCKS, IMG_HERO],
        featured: 1,
        order: 4,
        specs: [
          ["Material", "100% Natural Solid Himalayan Salt", "Purity"],
          ["Food Suitability", "Certified Food-Contact Safe", "Grade"],
          ["Care Instructions", "Wipe clean with damp cloth (No dishwasher)", "Maintenance"],
          ["Temperature Limit", "Chilled to Room Temperature (Not Oven Safe)", "Rating"]
        ]
      },
      {
        catSlug: "salt-tiles-bricks-wall-panels",
        name: "Himalayan Salt Tiles, Bricks & Wall Panels",
        slug: "salt-tiles-bricks-wall-panels",
        shortDesc: "Precision-sawed solid pink salt tiles, architectural bricks, and backlit wall cladding panels.",
        fullDesc: "Diamond-sawed to exact architectural dimensions with smooth, square edges. Designed for constructing halotherapy salt caves, sauna backsplashes, luxury spa feature walls, and dry-aging meat room insulation.",
        grades: ["Standard Brick (20x10x5 cm)", "Wall Tile (20x10x2.5 cm)", "Interlocking Backlit Panels", "Custom Sized Slabs"],
        variations: ["Smooth Honed Finish", "Natural Split Face", "Backlit Translucent Grade"],
        packaging: ["Shrink-Wrapped Bundles with Corner Protection", "Heavy-Duty Export Cartons", "Fumigated Wooden Crates"],
        applications: ["Halotherapy salt rooms & wellness spas", "Sauna wall construction", "Dry-aging beef chambers", "Architectural interior feature walls"],
        moq: "1 Pallet (~20 Square Meters)",
        img: IMG_CHUNKS_BLOCKS,
        gallery: [IMG_CHUNKS_BLOCKS, IMG_MINE],
        featured: 1,
        order: 5,
        specs: [
          ["Standard Brick Size", "200 x 100 x 50", "mm"],
          ["Standard Tile Size", "200 x 100 x 25", "mm"],
          ["Dimensional Tolerance", "\xB1 1.0", "mm"],
          ["Backlighting Compatibility", "High Translucency Grade", "Feature"],
          ["Density", "2.16 g/cm\xB3", "Physical"]
        ]
      },
      {
        catSlug: "salt-cooking-collection",
        name: "Salt Cooking Slabs & Grilling Blocks",
        slug: "salt-cooking-collection",
        shortDesc: "Gourmet salt cooking plates, grilling slabs, chopping boards, and salt grinder sets.",
        fullDesc: "Tested and verified thermal salt blocks for cooking on gas stoves, grills, or chilling in refrigerators. Imparts naturally balanced mineral seasoning to meats, seafood, and vegetables without added table salt.",
        grades: ["Grilling Slab (30x20x5 cm)", "Square Cooking Plate (20x20x4 cm)", "Ceramic Burr Salt Grinders", "Gourmet Gift Sets"],
        variations: ["Stainless Steel Holder Frame", "Standalone Slab", "With Recipe & Care Booklet"],
        packaging: ["Shrink-Wrapped in Protective EPE Foam", "Individual Retail Gift Boxes", "Master Cartons"],
        applications: ["BBQ grilling & stovetop searing", "Chilled dessert & sushi presentation", "Specialty kitchenware retail", "Gourmet food gift hampers"],
        moq: "300 Units",
        img: IMG_CHUNKS_BLOCKS,
        gallery: [IMG_CHUNKS_BLOCKS, IMG_HERO],
        featured: 1,
        order: 6,
        specs: [
          ["Thermal Limit", "Up to 400\xB0C (Preheat Gradually)", "Limit"],
          ["Thickness", "40 \u2013 50", "mm"],
          ["Food Safety", "Tested Food-Contact Compliant", "Grade"],
          ["Cleaning", "Scrape & Wipe with Damp Sponge", "Care"]
        ]
      },
      {
        catSlug: "bath-spa-collection",
        name: "Himalayan Bath & Spa Collection",
        slug: "bath-spa-collection",
        shortDesc: "Pure pink bath soak crystals, foot soak granules, salt scrub bars, and spa mineral packs.",
        fullDesc: "Formulated for luxury bath and body care lines, THE RAYA Bath & Spa collection harnesses mineral-rich Himalayan pink salt crystals infused with botanical extracts for relaxing hydrotherapy and exfoliating skin treatments.",
        grades: ["Coarse Bath Crystals (2\u20135 mm)", "Fine Foot Soak Granules", "Mineral Bath Salt Blends", "Massage Salt Stones"],
        variations: ["Unscented Natural Mineral", "Lavender Infused", "Eucalyptus & Mint", "Rose Petal Botanical"],
        packaging: ["500g / 1kg Cosmetic Jars", "Stand-Up Pouches with Tear Notch", "Bulk 25 kg Spa Buckets"],
        applications: ["Luxury hotels & resort spas", "Cosmetic brands & white-label lines", "Retail bath & body boutiques", "E-commerce beauty sets"],
        moq: "500 Units or 1 MT Bulk",
        img: IMG_HERO,
        gallery: [IMG_HERO, IMG_FINE_GRANULES],
        featured: 1,
        order: 7,
        specs: [
          ["Mineral Content", "Rich in Magnesium, Potassium & Calcium", "Profile"],
          ["Formulation", "100% Natural Salt + Certified Fragrances", "Ingredients"],
          ["Cosmetic Compliance", "Batch-Tested for Skin Safety", "Quality"],
          ["Shelf Life", "36 Months", "Duration"]
        ]
      },
      {
        catSlug: "decorative-salt-collection",
        name: "Decorative Salt Sculptures & Ornaments",
        slug: "decorative-salt-collection",
        shortDesc: "Hand-carved salt sculptures, animal figures, decorative baskets, and festive ornaments.",
        fullDesc: "Artisanal sculptures carved from rare multi-toned salt crystal blocks. Ranging from wildlife figures to decorative fire baskets filled with salt crystal stones, perfect for high-end home decor and souvenir retail.",
        grades: ["Animal Sculptures (Horses, Owls, Elephants)", "Decorative Fire Baskets", "Floral & Heart Carvings", "Holiday Ornaments"],
        variations: ["Polished Gloss Finish", "Natural Crystal Textures", "Mounted on Wooden Bases"],
        packaging: ["Moulded Styrofoam / EPE Foam Protection", "Individual Gift Boxes", "Export Cartons"],
        applications: ["Home decor & furniture stores", "Gift & souvenir shops", "Interior styling & staging", "Corporate holiday gifting"],
        moq: "200 Pieces",
        img: IMG_LAMP,
        gallery: [IMG_LAMP, IMG_CHUNKS_BLOCKS],
        featured: 1,
        order: 8,
        specs: [
          ["Carving Style", "Hand-Carved Artisan Detail", "Craft"],
          ["Height Range", "15 \u2013 40", "cm"],
          ["Weight", "1.5 \u2013 6.0", "kg"],
          ["Fragility", "Careful Handling Required", "Notice"]
        ]
      },
      {
        catSlug: "animal-salt-licks",
        name: "Mineral Animal Salt Licks",
        slug: "animal-salt-licks",
        shortDesc: "Natural rock mineral salt licks with suspension ropes for horses, cattle, sheep, and goats.",
        fullDesc: "Naturally compressed or solid rock salt licks containing vital macro and trace minerals for livestock health. Equipped with weather-resistant natural hemp or polypropylene ropes for secure pasture and stable hanging.",
        grades: ["Equine Horse Salt Lick (2\u20133 kg, 5 kg)", "Cattle & Dairy Block (10 kg)", "Sheep & Goat Lick", "Rope-Mounted Hanging Blocks"],
        variations: ["Natural Pierced with Hemp Rope", "Plain Rock Salt", "Trace Mineral Enriched"],
        packaging: ["Individual Shrink Film with Label", "2\u20134 Blocks per Heavy Carton", "Palletized Bulk Stacking"],
        applications: ["Livestock & dairy farming", "Equine stables & equestrian centers", "Veterinary & agricultural supply stores", "Organic animal feed distributors"],
        moq: "1 Pallet (~1 MT)",
        img: IMG_CHUNKS_BLOCKS,
        gallery: [IMG_CHUNKS_BLOCKS, IMG_MINE],
        featured: 1,
        order: 9,
        specs: [
          ["NaCl Content", "97.0 \u2013 98.5", "%"],
          ["Target Animals", "Horses, Cattle, Sheep, Goats, Deer", "Species"],
          ["Mounting", "Drilled with Sisal / Poly Rope", "Setup"],
          ["Weather Durability", "High Density Outdoor Rock", "Quality"]
        ]
      },
      {
        catSlug: "industrial-bulk-salt",
        name: "Industrial & Bulk Rock Salt",
        slug: "industrial-bulk-salt",
        shortDesc: "Raw Himalayan rock salt lumps, bulk coarse grades, and industrial chemical feedstock.",
        fullDesc: "Supplied in large tonnage quantities for chemical manufacturing, water softening regeneration, de-icing, and industrial processing. Tested for consistent purity and delivered via containerized sea freight or bulk shipments.",
        grades: ["Raw Quarry Lumps", "Industrial Coarse Granules", "Water Softening Grade", "Chemical Feedstock Salt"],
        variations: ["Unwashed Industrial Grade", "Washed & Screened Bulk", "Custom Mesh Sizing"],
        packaging: ["50 kg PP Woven Bags", "1,000 kg / 1,250 kg Jumbo Super Sacks", "Bulk Vessel / Container Load"],
        applications: ["Water softening equipment regeneration", "Chemical industry raw material", "Road de-icing & environmental control", "Industrial manufacturing"],
        moq: "1 x 20ft FCL (25 Metric Tons)",
        img: IMG_MINE,
        gallery: [IMG_MINE, IMG_CHUNKS_BLOCKS],
        featured: 1,
        order: 10,
        specs: [
          ["Bulk Purity (NaCl)", "96.5 \u2013 98.0", "%"],
          ["Moisture", "< 0.30", "%"],
          ["Supply Capacity", "5,000 Metric Tons / Month", "Volume"],
          ["Shipping Terms", "FOB Karachi / CFR / CIF Worldwide", "Terms"]
        ]
      }
    ];
    for (const p of products) {
      const res = await db.prepare(
        `INSERT INTO products (
            category_id, name, slug, short_description, full_description,
            grades_json, variations_json, packaging_options_json, applications_json,
            moq, origin, primary_image, seo_title, seo_description, is_published, featured, sort_order
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
      ).run(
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
        "Khewra Salt Range, Punjab, Pakistan",
        p.img,
        `${p.name} Exporter from Pakistan | THE RAYA`,
        p.shortDesc,
        p.featured,
        p.order
      );
      const productId = Number(res.lastInsertRowid);
      for (const [idx, imgUrl] of p.gallery.entries()) {
        await db.prepare(
          "INSERT INTO product_images (product_id, image_url, alt_text, sort_order) VALUES (?, ?, ?, ?)"
        ).run(productId, imgUrl, `${p.name} view ${idx + 1}`, idx);
      }
      for (const [idx, [k, v, u]] of p.specs.entries()) {
        await db.prepare(
          "INSERT INTO product_specifications (product_id, spec_key, spec_value, unit, sort_order) VALUES (?, ?, ?, ?, ?)"
        ).run(productId, k, v, u, idx);
      }
    }
  }
  const destCount = Number((await db.prepare("SELECT COUNT(*) as c FROM export_destinations").get())?.c ?? 0);
  if (destCount === 0) {
    const destinations = [
      { name: "United Arab Emirates", code: "AE", region: "Middle East", methods: "Sea Freight (Jebel Ali), Air Freight", transit: "7\u201312 Days", vol: "1 x 20ft FCL / LCL", notes: "GCC halal & municipality documentation supported.", x: 63, y: 46 },
      { name: "United States", code: "US", region: "North America", methods: "Sea Freight (FCL/LCL), Air Express", transit: "26\u201335 Days", vol: "1 x 20ft FCL (24 MT)", notes: "FDA prior notice & US customs documentation ready.", x: 22, y: 38 },
      { name: "United Kingdom", code: "GB", region: "Europe", methods: "Sea Freight (Felixstowe/Southampton)", transit: "22\u201328 Days", vol: "1 x 20ft FCL / LCL", notes: "UK port health & food-grade lab certificates.", x: 47, y: 28 },
      { name: "Germany", code: "DE", region: "Europe", methods: "Sea Freight (Hamburg/Bremerhaven)", transit: "21\u201327 Days", vol: "1 x 20ft FCL", notes: "EU food safety & heavy-metal batch test sheets.", x: 51, y: 29 },
      { name: "Saudi Arabia", code: "SA", region: "Middle East", methods: "Sea Freight (Jeddah/Dammam)", transit: "9\u201314 Days", vol: "1 x 20ft FCL", notes: "SFDA & SABER compliant packing lists.", x: 59, y: 47 },
      { name: "Japan", code: "JP", region: "Asia Pacific", methods: "Sea Freight (Tokyo/Osaka), Air", transit: "18\u201324 Days", vol: "10 MT LCL / FCL", notes: "Optical color-sorted low-insoluble edible grades.", x: 84, y: 39 },
      { name: "Australia", code: "AU", region: "Oceania", methods: "Sea Freight (Sydney/Melbourne)", transit: "20\u201326 Days", vol: "1 x 20ft FCL", notes: "Biosecurity & fumigation certificates included.", x: 84, y: 74 },
      { name: "Canada", code: "CA", region: "North America", methods: "Sea Freight (Vancouver/Montreal)", transit: "28\u201336 Days", vol: "1 x 20ft FCL", notes: "CFIA-ready bilingual labeling for private label.", x: 21, y: 27 }
    ];
    for (const d of destinations) {
      await db.prepare(
        `INSERT INTO export_destinations (country_name, country_code, region, shipping_methods, transit_time_days, min_order_volume, notes, map_x, map_y)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(d.name, d.code, d.region, d.methods, d.transit, d.vol, d.notes, d.x, d.y);
    }
  }
  const pkgCount = Number((await db.prepare("SELECT COUNT(*) as c FROM packaging_options").get())?.c ?? 0);
  if (pkgCount === 0) {
    const pkgs = [
      {
        name: "Retail Stand-Up Zip Pouches",
        type: "Retail & Private Label",
        sizes: "250g, 500g, 1 kg, 2 kg",
        material: "Food-grade laminated matte PET/PE barrier pouch with resealable zip",
        moq: "2,000 Pouches per SKU",
        desc: "High-barrier matte or kraft-finish retail pouches with custom brand printing, nutrition panel localization, and barcode placement.",
        img: IMG_HERO
      },
      {
        name: "Glass & PET Tabletop Grinders",
        type: "Retail & Private Label",
        sizes: "90g, 110g, 200g, 380g",
        material: "Flint glass or crystal-clear PET body with adjustable ceramic burr cap",
        moq: "1,500 Units per SKU",
        desc: "Tamper-evident shrink-banded salt grinders ready for specialty grocery shelves with wrap-around or sleeve labels.",
        img: IMG_FINE_GRANULES
      },
      {
        name: "25 kg & 50 kg PP Woven Sacks",
        type: "Wholesale & Industrial",
        sizes: "25 kg, 50 kg",
        material: "Heavy-duty woven polypropylene with moisture-barrier inner PE liner",
        moq: "10 MT (400 x 25kg Bags)",
        desc: "Standard international export sacks designed for palletized container loading, double-stitched with batch lot tracking.",
        img: IMG_CHUNKS_BLOCKS
      },
      {
        name: "1,000 kg \u2013 1,250 kg FIBC Jumbo Bags",
        type: "Bulk Industrial",
        sizes: "1,000 kg, 1,250 kg",
        material: "UV-stabilized woven PP with 4 lifting loops and bottom discharge spout",
        moq: "20 MT (20ft Container)",
        desc: "Cost-efficient bulk super sacks engineered for industrial food processors, water-softening plants, and re-packers.",
        img: IMG_MINE
      }
    ];
    for (const pk of pkgs) {
      await db.prepare(
        `INSERT INTO packaging_options (name, category_type, sizes_available, material, private_label_supported, moq, description, image_url)
         VALUES (?, ?, ?, ?, 1, ?, ?, ?)`
      ).run(pk.name, pk.type, pk.sizes, pk.material, pk.moq, pk.desc, pk.img);
    }
  }
  const blogCatCount = Number((await db.prepare("SELECT COUNT(*) as c FROM blog_categories").get())?.c ?? 0);
  if (blogCatCount === 0) {
    const bCats = [
      { name: "Export & Logistics", slug: "export-logistics", desc: "International shipping, Incoterms, and bulk procurement guides." },
      { name: "Origin & Purity", slug: "origin-purity", desc: "Khewra geological formation, mineral profiles, and quality testing." },
      { name: "Culinary & Commercial", slug: "culinary-commercial", desc: "Product grades, private-label packaging, and commercial applications." }
    ];
    for (const bc of bCats) {
      await db.prepare("INSERT INTO blog_categories (name, slug, description) VALUES (?, ?, ?)").run(bc.name, bc.slug, bc.desc);
    }
    const bcRows = await db.prepare("SELECT id, slug FROM blog_categories").all();
    const bcMap = new Map(bcRows.map((b) => [b.slug, b.id]));
    const posts = [
      {
        cat: "origin-purity",
        title: "Understanding Himalayan Pink Salt Mineral Composition & Lab Testing",
        slug: "himalayan-pink-salt-mineral-composition-lab-testing",
        excerpt: "A factual breakdown of naturally occurring trace elements in Khewra rock salt and what international food importers should inspect on a Certificate of Analysis.",
        content: `Formed over 250 million years ago during the evaporation of ancient marine basins beneath the Himalayan foothills, Pakistan's Khewra Salt Range preserves unrefined crystalline halite deposits shielded from modern surface pollutants.

For commercial food importers and private-label brands, verifying quality relies on laboratory analytical chemistry rather than marketing claims. A standard batch Certificate of Analysis (COA) evaluates Sodium Chloride (NaCl) concentration\u2014typically between 97.2% and 98.6%\u2014alongside naturally occurring trace minerals such as Potassium, Calcium, Magnesium, and Iron (which imparts the signature rose-pink hue).

Equally critical for regulatory clearance in the EU, US, GCC, and Japan are moisture content (<0.25%), water-insoluble matter (<0.45%), and heavy-metal screening (Lead, Arsenic, Cadmium, Mercury) compliant with Codex Alimentarius food-grade salt limits.

At THE RAYA, every export lot undergoes multi-stage washing, magnetic separation, sieve grading, and batch laboratory inspection before container stuffing.`,
        img: IMG_HERO,
        date: "2026-10-14"
      },
      {
        cat: "export-logistics",
        title: "FOB Karachi vs. CIF Destination: Choosing the Right Incoterm for Bulk Salt Orders",
        slug: "fob-karachi-vs-cif-bulk-salt-orders",
        excerpt: "How international salt wholesalers optimize landed container costs across 20ft FCL shipments, palletization, and moisture-barrier packaging.",
        content: `When importing 20ft Full Container Loads (24 to 26 metric tons) of Himalayan Pink Salt from Pakistan, selecting the right Incoterm directly affects freight control, marine insurance, and landed unit cost.

Under FOB (Free On Board) Karachi or Port Qasim, THE RAYA manages mining, processing, export packaging, inland haulage, Pakistani customs clearance, and vessel loading\u2014giving experienced importers full control over their preferred ocean carrier and freight rates.

Under CIF (Cost, Insurance & Freight) or CFR, our export logistics desk arranges ocean freight and marine insurance directly to your destination port such as Jebel Ali, Felixstowe, Hamburg, Rotterdam, or New York.

For humid maritime routes, we recommend moisture-barrier PE inner liners inside 25 kg PP woven bags, silica desiccant packs in container corners, and heat-treated ISPM-15 export pallets.`,
        img: IMG_SHIP,
        date: "2026-09-28"
      },
      {
        cat: "culinary-commercial",
        title: "Selecting the Right Mesh & Crystal Size for Food Processing vs. Retail Grinders",
        slug: "selecting-right-mesh-crystal-size-pink-salt",
        excerpt: "From 100-mesh extra-fine bakery salt to 2\u20134 mm grinder crystals and solid searing blocks, matching particle size to commercial application.",
        content: `Particle size uniformity determines flowability in automated filling lines, dissolution rate in food manufacturing, and visual appeal on retail shelves.

1. Extra Fine (60\u2013100 Mesh): Ideal for dry spice mixes, snack coatings, and bakery dough where rapid, even dispersion is essential.
2. Table Fine (20\u201350 Mesh): The global standard for retail shakers, pouches, and foodservice sachets.
3. Granules (1\u20132 mm & 2\u20134 mm): Screened to eliminate fine dust so ceramic and stainless tabletop grinders dispense crisp crystals cleanly.
4. Chunks (2\u20135 cm & 5\u201310 cm): Preferred by industrial re-grinders, livestock mineral suppliers, and natural brine makers.

Requesting calibrated sieve samples prior to placing a bulk container order ensures seamless compatibility with your machinery and retail specifications.`,
        img: IMG_FINE_GRANULES,
        date: "2026-09-05"
      }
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
  const testCount = Number((await db.prepare("SELECT COUNT(*) as c FROM testimonials").get())?.c ?? 0);
  if (testCount === 0) {
    await db.prepare(
      `INSERT INTO testimonials (customer_name, company_name, country, quote_text, rating, is_sample, is_published, sort_order)
       VALUES (?, ?, ?, ?, ?, 1, 1, 1)`
    ).run(
      "Ahmed R. (Sample Entry)",
      "Gulf Gourmet Imports LLC",
      "United Arab Emirates",
      "Sample buyer reference \u2014 replace with verified client feedback in Admin > Content Manager. Consistent grain sizing, clean moisture-lined 25kg export bags, and timely Karachi port dispatch.",
      5
    );
    await db.prepare(
      `INSERT INTO testimonials (customer_name, company_name, country, quote_text, rating, is_sample, is_published, sort_order)
       VALUES (?, ?, ?, ?, ?, 1, 1, 2)`
    ).run(
      "Elena K. (Sample Entry)",
      "Nordic Pantry Foods GmbH",
      "Germany",
      "Sample buyer reference \u2014 editable in Admin. Seamless private-label pouch coordination and complete COA documentation for EU customs clearance.",
      5
    );
  }
  const settingsDefaults = [
    ["site_name", "THE RAYA", "general", 0],
    ["site_tagline", "PURE ORIGINS. GLOBAL QUALITY.", "general", 0],
    ["logo_url", OFFICIAL_LOGO, "general", 0],
    ["announcement_enabled", "1", "announcement", 0],
    ["announcement_text", "Exporting 100% Natural Himalayan Pink Salt from Pakistan to the World  \xB7  International B2B Inquiries Welcome  \xB7  Custom Private-Label Packaging", "announcement", 0],
    ["contact_email", initialAdminEmail, "contact", 0],
    ["contact_phone", "+92 322 3895306", "contact", 0],
    ["whatsapp_number", "923223895306", "contact", 0],
    ["whatsapp_enabled", "1", "contact", 0],
    ["business_address", "Plot 14, Export Processing & Logistics Zone, Islamabad / Khewra Salt Range, Pakistan", "contact", 0],
    ["default_language", "EN", "general", 0],
    ["currency_display", "USD", "general", 0],
    ["export_countries_stat", "40+", "stats", 0],
    ["satisfaction_stat", "100%", "stats", 0],
    ["experience_stat", "10+", "stats", 0],
    ["seo_default_title", "THE RAYA \u2014 Pure Himalayan Pink Salt Exports from Pakistan", "seo", 0],
    ["seo_default_description", "International Himalayan Pink Salt export platform supplying bulk chunks, fine & granular edible grades, salt blocks, lamps, and private-label packaging worldwide.", "seo", 0],
    ["analytics_id", "", "seo", 0],
    ["maintenance_mode", "0", "general", 0],
    ["social_linkedin", "https://linkedin.com", "social", 0],
    ["social_instagram", "https://instagram.com", "social", 0],
    ["social_facebook", "https://facebook.com", "social", 0],
    ["social_youtube", "https://youtube.com", "social", 0],
    ["trusted_partners_json", JSON.stringify([]), "partners", 0],
    ["smtp_host", process.env.SMTP_HOST || "", "smtp", 0],
    ["smtp_port", process.env.SMTP_PORT || "587", "smtp", 0],
    ["smtp_user", process.env.SMTP_USER || "", "smtp", 0],
    ["smtp_pass", process.env.SMTP_PASS || "", "smtp", 1],
    ["smtp_from", process.env.SMTP_FROM || initialAdminEmail, "smtp", 0]
  ];
  for (const [k, v, g, sec] of settingsDefaults) {
    await db.prepare(
      "INSERT OR IGNORE INTO website_settings (setting_key, setting_value, setting_group, is_secret) VALUES (?, ?, ?, ?)"
    ).run(k, v, g, sec);
  }
  await db.prepare(
    "UPDATE website_settings SET setting_value = '+92 322 3895306' WHERE setting_key = 'contact_phone' AND (setting_value = '+92 300 000 0000' OR setting_value = '' OR setting_value IS NULL)"
  ).run();
  await db.prepare(
    "UPDATE website_settings SET setting_value = '923223895306' WHERE setting_key = 'whatsapp_number' AND (setting_value = '923000000000' OR setting_value = '' OR setting_value IS NULL)"
  ).run();
  const navCount = Number((await db.prepare("SELECT COUNT(*) as c FROM navigation_menus").get())?.c ?? 0);
  if (navCount === 0) {
    const headerItems = [
      { label: "Home", url: "/", order: 1 },
      { label: "About Us", url: "/about", order: 2 },
      { label: "Products", url: "/products", order: 3 },
      { label: "Why Pink Salt", url: "/why-pink-salt", order: 4 },
      { label: "Export", url: "/export", order: 5 },
      { label: "Resources", url: "/resources", order: 6 },
      { label: "Contact Us", url: "/contact", order: 7 }
    ];
    for (const item of headerItems) {
      await db.prepare("INSERT INTO navigation_menus (location, label, url, sort_order) VALUES (?, ?, ?, ?)").run(
        "header",
        item.label,
        item.url,
        item.order
      );
    }
  }
  const secCount = Number((await db.prepare("SELECT COUNT(*) as c FROM page_sections WHERE page_slug = 'home'").get())?.c ?? 0);
  if (secCount === 0) {
    const homeSections = [
      {
        key: "hero",
        type: "hero",
        title: "Pakistan Pink Salt",
        subtitle: "Pure. Natural. Powerful.",
        content: {
          kicker: "100% NATURAL | PREMIUM QUALITY",
          description: "We export premium quality Himalayan Pink Salt from Pakistan to the world with trust, quality, and integrity.",
          primaryCtaLabel: "Explore Products",
          primaryCtaUrl: "/products",
          secondaryCtaLabel: "Get a Quote",
          secondaryCtaUrl: "/quote",
          image: IMG_HERO,
          highlights: [
            { title: "Proudly From Pakistan", subtitle: "Direct Khewra Mine Origin" },
            { title: "Worldwide Shipping", subtitle: "FOB, CIF & LCL Freight" },
            { title: "Secure Packaging", subtitle: "Moisture-Lined Export Ready" }
          ]
        },
        order: 1
      },
      {
        key: "quality_highlights",
        type: "feature_strip",
        title: "Quality Highlights",
        subtitle: "",
        content: {
          items: [
            { title: "100% Natural", subtitle: "No Additives", icon: "leaf" },
            { title: "Rich in Minerals", subtitle: "84+ Trace Minerals", icon: "gem" },
            { title: "Lab Tested", subtitle: "Verified Batch Purity", icon: "flask" },
            { title: "Hygienically Processed", subtitle: "Food-Grade Facilities", icon: "shield" },
            { title: "Custom Packaging", subtitle: "Retail & Private Label", icon: "package" },
            { title: "Competitive Pricing", subtitle: "Direct Exporter Value", icon: "tag" }
          ]
        },
        order: 2
      },
      {
        key: "products_range",
        type: "products",
        title: "Premium Pink Salt Range",
        subtitle: "OUR PRODUCTS",
        content: { ctaLabel: "View All Products", ctaUrl: "/products" },
        order: 3
      },
      {
        key: "export_solutions",
        type: "export_solutions",
        title: "Delivering Quality to 40+ Countries Worldwide",
        subtitle: "EXPORT SOLUTIONS",
        content: {
          description: "We provide complete export solutions with moisture-protected packaging, reliable port dispatch, and full customs documentation support.",
          bullets: [
            "Bulk Orders & Wholesale Supply",
            "Custom Packaging & Private Label",
            "All Export Documentation Support",
            "Flexible Payment Terms (TT / LC)"
          ],
          ctaLabel: "Export Information",
          ctaUrl: "/export",
          image: IMG_SHIP
        },
        order: 4
      },
      {
        key: "why_pink_salt",
        type: "minerals",
        title: "Nature's Gift Packed with Minerals",
        subtitle: "WHY PINK SALT?",
        content: {
          description: "Formed over 250 million years ago beneath the Himalayan foothills, authentic Khewra pink salt retains natural mineral composition verified by batch lab analysis.",
          minerals: [
            { name: "Calcium", value: "~1.6 g/kg", note: "Naturally Occurring Mineral", icon: "bone" },
            { name: "Iron", value: "~38.9 mg/kg", note: "Imparts Natural Rose Hue", icon: "droplet" },
            { name: "Magnesium", value: "~1.06 g/kg", note: "Trace Element Balance", icon: "hexagon" },
            { name: "Potassium", value: "~3.5 g/kg", note: "Essential Mineral Salt", icon: "sparkles" },
            { name: "84+ Trace Minerals", value: "97.5% NaCl", note: "Unrefined Halite Crystal", icon: "award" }
          ]
        },
        order: 5
      },
      {
        key: "process_timeline",
        type: "timeline",
        title: "From Mine to Your Table",
        subtitle: "OUR PROCESS",
        content: {
          steps: [
            { step: "01", title: "Sourced from Himalayan Mines", icon: "mountain" },
            { step: "02", title: "Carefully Mined", icon: "truck" },
            { step: "03", title: "Washed & Purified", icon: "droplets" },
            { step: "04", title: "Dried", icon: "sun" },
            { step: "05", title: "Quality Checked", icon: "search" },
            { step: "06", title: "Packed with Care", icon: "box" },
            { step: "07", title: "Delivered Worldwide", icon: "ship" }
          ]
        },
        order: 6
      },
      {
        key: "about_preview",
        type: "split_story",
        title: "Rooted in the Khewra Salt Range, Built for Global Trade",
        subtitle: "ABOUT THE RAYA",
        content: {
          description: "THE RAYA partners directly with licensed Pakistani mines and modern food-grade milling facilities to supply consistent, traceable Himalayan Pink Salt to importers, wholesalers, and private-label brands across five continents.",
          ctaLabel: "Learn More About Us",
          ctaUrl: "/about",
          image: IMG_MINE
        },
        order: 7
      },
      {
        key: "why_choose_raya",
        type: "feature_grid",
        title: "Why Importers Choose THE RAYA",
        subtitle: "OUR COMMITMENT",
        content: {
          items: [
            { title: "Consistent Product Quality", description: "Uniform grain screening, optical color sorting, and moisture control on every lot." },
            { title: "Custom Packaging", description: "Tailored retail pouches, glass grinders, and 25 kg to 1,250 kg bulk sacks." },
            { title: "Bulk Export Capability", description: "Scalable monthly container capacity via Karachi Port and Port Qasim." },
            { title: "Buyer-Focused Service", description: "Dedicated export account desk with clear sampling and rapid B2B quoting." },
            { title: "Quality Documentation", description: "Complete COA, packing list, certificate of origin, and phytosanitary papers." },
            { title: "International Shipping Support", description: "FOB, CFR, and CIF ocean & air logistics tailored to destination port rules." }
          ]
        },
        order: 8
      },
      {
        key: "testimonials",
        type: "testimonials",
        title: "Trusted by Buyers Globally",
        subtitle: "BUYER FEEDBACK",
        content: {},
        order: 9
      },
      {
        key: "global_reach",
        type: "global_reach",
        title: "Global Export Footprint",
        subtitle: "WORLDWIDE LOGISTICS",
        content: {
          description: "Active freight corridors from Pakistan to North America, Europe, the Middle East, and Asia-Pacific."
        },
        order: 10
      },
      {
        key: "latest_insights",
        type: "blog_preview",
        title: "Latest Insights & Updates",
        subtitle: "FROM OUR BLOG",
        content: { ctaLabel: "View All Articles", ctaUrl: "/resources" },
        order: 11
      },
      {
        key: "newsletter",
        type: "newsletter",
        title: "Let's Build a Healthy Business Together",
        subtitle: "Subscribe to receive product specification updates, seasonal export schedules, and B2B trade insights.",
        content: { image: IMG_HERO, buttonLabel: "Subscribe" },
        order: 12
      },
      {
        key: "trusted_partners",
        type: "partners",
        title: "Trusted Export Standards & Verified Partners",
        subtitle: "TRUSTED PARTNERS",
        content: {},
        order: 13
      }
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
  const designCount = Number((await db.prepare("SELECT COUNT(*) as c FROM design_settings").get())?.c ?? 0);
  if (designCount === 0) {
    const defaultTokens = {
      primaryColor: "#6E202A",
      secondaryColor: "#BD7770",
      accentPink: "#D98594",
      blushSurface: "#FAF2F1",
      canvasBg: "#FFFFFF",
      textCharcoal: "#292426",
      mutedText: "#777174",
      headingFont: "Cormorant Garamond",
      bodyFont: "Plus Jakarta Sans",
      headingScale: "standard",
      sectionSpacing: "comfortable",
      containerWidth: "1200px",
      buttonRadius: "8px",
      cardBorderStyle: "hairline"
    };
    await db.prepare("INSERT INTO design_settings (mode, settings_json, is_active) VALUES (?, ?, 1)").run(
      "published",
      JSON.stringify(defaultTokens)
    );
    await db.prepare("INSERT INTO design_settings (mode, settings_json, is_active) VALUES (?, ?, 1)").run(
      "draft",
      JSON.stringify(defaultTokens)
    );
  }
  const pageCount = Number((await db.prepare("SELECT COUNT(*) as c FROM page_content").get())?.c ?? 0);
  if (pageCount === 0) {
    const pages = [
      {
        slug: "about",
        title: "About THE RAYA",
        seoTitle: "About Us \u2014 Pakistani Himalayan Pink Salt Exporter | THE RAYA",
        seoDesc: "Learn about THE RAYA, our direct Khewra Salt Range sourcing in Pakistan, hygienic milling standards, and global B2B export mission.",
        content: {
          heroTitle: "Pure Origins. Global Quality.",
          heroSubtitle: "Direct Pakistani Himalayan Pink Salt Exporter",
          intro: "THE RAYA is a dedicated Pakistani international export enterprise specializing in authentic, unrefined Himalayan Pink Salt sourced from the historic Salt Range of Punjab, Pakistan.",
          story: "From raw hand-selected rock salt boulders to calibrated food-grade mesh cuts and custom retail grinders, we bridge Pakistan\u2019s ancient mineral heritage with strict modern international supply-chain standards.",
          mission: "To deliver pure, traceable, laboratory-verified Himalayan Pink Salt to global food brands, wholesalers, and retailers with reliable logistics and transparent documentation.",
          vision: "To set the international benchmark for Pakistani mineral exports through ethical sourcing, modern hygienic processing, and enduring B2B partnerships."
        }
      },
      {
        slug: "why-pink-salt",
        title: "Why Himalayan Pink Salt",
        seoTitle: "Why Himalayan Pink Salt \u2014 Origin & Mineral Analysis | THE RAYA",
        seoDesc: "Explore the geological origin of Pakistani Himalayan Pink Salt, laboratory mineral composition, commercial grades, and frequently asked questions.",
        content: {
          heroTitle: "Formed Over 250 Million Years Beneath the Himalayas",
          intro: "Authentic Himalayan Pink Salt comes exclusively from the Salt Range in Punjab, Pakistan. Shielded underground for millennia, the crystalline halite remains naturally free of modern ocean microplastics and industrial additives.",
          faqs: [
            {
              q: "Where is THE RAYA Himalayan Pink Salt sourced?",
              a: "All of our pink salt is sourced from licensed mines in the Khewra / Salt Range region of Punjab, Pakistan."
            },
            {
              q: "What gives the salt its pink color?",
              a: "Trace iron oxide and natural mineral inclusions embedded inside the halite crystal lattice create hues ranging from translucent white-rose to deep coral pink."
            },
            {
              q: "Do you add anti-caking agents or bleaching chemicals?",
              a: "No. Our edible, fine, granular, and chunk grades are 100% natural and unbleached without chemical anti-caking additives."
            },
            {
              q: "Can you supply Certificate of Analysis (COA) for every shipment?",
              a: "Yes. Every export batch can be accompanied by a batch COA, Certificate of Origin, Packing List, and Commercial Invoice."
            }
          ]
        }
      },
      {
        slug: "export",
        title: "Export Information",
        seoTitle: "International Salt Export Logistics & Bulk Orders | THE RAYA",
        seoDesc: "Global shipping methods, container capacities, Incoterms (FOB/CIF), documentation, and buyer onboarding for bulk pink salt imports.",
        content: {
          heroTitle: "Seamless Container & LCL Exports From Pakistan",
          intro: "Whether you require a trial LCL pallet or recurring 20ft/40ft Full Container Loads, our export desk handles processing, moisture-barrier packing, customs clearance, and vessel booking."
        }
      },
      {
        slug: "packaging",
        title: "Packaging & Private Label",
        seoTitle: "Custom Salt Packaging & Private Label OEM | THE RAYA",
        seoDesc: "Retail pouches, glass salt grinders, bulk 25kg bags, FIBC jumbo totes, and turnkey private-label branding for international brands.",
        content: {
          heroTitle: "Turnkey Private Label & Bulk Export Packaging",
          intro: "Launch or expand your Himalayan Pink Salt line with custom-printed pouches, ergonomic grinders, display cartons, or industrial sacks tailored to your market regulations."
        }
      },
      {
        slug: "quality",
        title: "Quality & Certifications",
        seoTitle: "Quality Control, Lab Testing & Certifications | THE RAYA",
        seoDesc: "Inspect THE RAYA quality assurance stages, laboratory mineral testing standards, and verified export compliance documents.",
        content: {
          heroTitle: "Rigorous Quality Assurance From Mine Face to Port",
          intro: "Every shipment undergoes visual rock sorting, purified brine washing, food-grade milling, magnetic metal detection, sieve verification, and sealed moisture testing."
        }
      },
      {
        slug: "faq",
        title: "Frequently Asked Questions",
        seoTitle: "Export & Product FAQs | THE RAYA",
        seoDesc: "Answers to common B2B buyer questions on MOQ, shipping lead times, private labeling, sample orders, and documentation.",
        content: {
          faqs: [
            { q: "What is your Minimum Order Quantity (MOQ)?", a: "For bulk 25 kg bags, our standard FCL is 1 x 20ft container (24\u201326 MT). Trial LCL shipments from 5\u201310 MT and sample courier parcels are also available." },
            { q: "How many metric tons fit in a 20ft container?", a: "Depending on packaging type and destination road-weight limits, a 20ft container holds 24 to 26 MT loose-loaded or 20 to 22 MT palletized." },
            { q: "What payment terms do you accept?", a: "Standard international terms are Telegraphic Transfer (TT \u2014 50% advance, 50% against B/L copy) or Irrevocable Letter of Credit (L/C at sight) for qualified orders." },
            { q: "What is the typical production lead time?", a: "Standard bulk orders dispatch within 10\u201315 business days; custom-printed private-label retail orders take 21\u201330 days after artwork approval." }
          ]
        }
      },
      {
        slug: "privacy-policy",
        title: "Privacy Policy",
        seoTitle: "Privacy Policy | THE RAYA",
        seoDesc: "How THE RAYA collects, protects, and uses B2B buyer inquiry and contact information.",
        content: {
          body: `THE RAYA respects the confidentiality of every international buyer, importer, and website visitor.

1. Information We Collect: When you submit a Request a Quote form, contact inquiry, or newsletter subscription, we collect only the business details you voluntarily provide (name, company, email, phone/WhatsApp, country, and product specifications).

2. Purpose of Processing: Information is used strictly to prepare B2B quotations, coordinate export samples and logistics, and send requested trade updates.

3. Data Protection & Non-Disclosure: We never sell or rent buyer contact records to third parties. Data is stored with strict access controls and retained only as needed for commercial communication and export compliance.

4. Your Rights: You may request access, correction, or deletion of your contact details at any time by writing to exports@theraya.pk.`
        }
      },
      {
        slug: "terms-and-conditions",
        title: "Terms & Conditions",
        seoTitle: "Terms & Conditions | THE RAYA",
        seoDesc: "Standard B2B export quotation, order, shipping, and website terms of use for THE RAYA.",
        content: {
          body: `1. Quotations & Validity: Formal B2B quotations issued by THE RAYA are valid strictly until the stated expiry date due to ocean freight and raw material fluctuations. Issuing a quotation does not constitute a binding sales contract until a signed Proforma Invoice and advance payment or L/C is confirmed.

2. Incoterms & Risk Transfer: All shipments are governed by the agreed ICC Incoterms\xAE 2020 (FOB Karachi, CFR, or CIF Destination Port).

3. Quality Claims: Natural Himalayan rock salt exhibits organic variation in pink shading and crystal veining. Any packaging or specification discrepancy must be reported with photographic evidence and batch numbers within 14 days of port arrival.

4. Intellectual Property: THE RAYA brand name, official logo, and product photography remain the exclusive property of THE RAYA.`
        }
      },
      {
        slug: "shipping-delivery",
        title: "Shipping & Delivery",
        seoTitle: "Shipping & International Delivery | THE RAYA",
        seoDesc: "Ocean freight, air cargo, container loading, moisture protection, and transit timelines from Pakistan.",
        content: {
          body: `Ports of Loading: Karachi International Container Terminal (KICT), SAPT, and Port Qasim, Pakistan.

Container Configurations:
\u2022 20ft FCL Standard Dry Container: 24\u201326 MT loose bags / 20\u201322 MT palletized.
\u2022 40ft FCL High-Cube: Volume-optimized for lightweight salt lamps and retail cartons.
\u2022 LCL Consolidation & Air Freight: Available for trial orders and urgent commercial samples.

Moisture Protection: All hygroscopic salt shipments utilize inner polyethylene (PE) liners, container desiccant strips, and heat-treated ISPM-15 wooden pallets on request.`
        }
      },
      {
        slug: "cookie-policy",
        title: "Cookie Policy",
        seoTitle: "Cookie Policy | THE RAYA",
        seoDesc: "Cookie and local browser preference usage on THE RAYA export platform.",
        content: {
          body: `THE RAYA uses minimal essential browser storage solely to remember your selected display language and preserve security during form submissions. We do not deploy intrusive third-party advertising trackers. If optional analytics are configured by the site administrator, usage metrics remain aggregated.`
        }
      }
    ];
    for (const pg of pages) {
      await db.prepare(
        `INSERT INTO page_content (page_slug, page_title, seo_title, seo_description, content_json)
         VALUES (?, ?, ?, ?, ?)`
      ).run(pg.slug, pg.title, pg.seoTitle, pg.seoDesc, JSON.stringify(pg.content));
    }
  }
}

// server/routes/public.ts
import { Router } from "express";
var publicRouter = Router();
async function getPublicSettingsMap() {
  const db = getDb();
  const rows = await db.prepare("SELECT setting_key, setting_value, is_secret FROM website_settings").all();
  const map = {};
  for (const r of rows) {
    if (!r.is_secret) {
      map[r.setting_key] = r.setting_value;
    }
  }
  return map;
}
publicRouter.get("/bootstrap", asyncHandler(async (req, res) => {
  const db = getDb();
  const settings = await getPublicSettingsMap();
  const isPreview = req.query.preview === "1";
  const navItems = await db.prepare("SELECT id, location, label, url, parent_id, sort_order FROM navigation_menus WHERE is_active = 1 ORDER BY sort_order ASC").all();
  const categories = await db.prepare("SELECT * FROM product_categories WHERE is_active = 1 ORDER BY sort_order ASC").all();
  const products = await db.prepare(
    `SELECT p.*, c.name as category_name, c.slug as category_slug
       FROM products p
       LEFT JOIN product_categories c ON c.id = p.category_id
       WHERE p.is_published = 1
       ORDER BY p.sort_order ASC, p.id ASC`
  ).all();
  const certifications = await db.prepare(
    `SELECT id, title, issuing_organization, certificate_number, issue_date, expiry_date, file_url, doc_type
       FROM certifications
       WHERE is_verified = 1 AND is_published = 1
       ORDER BY id DESC`
  ).all();
  const testimonials = await db.prepare(
    "SELECT id, customer_name, company_name, country, quote_text, rating, is_sample FROM testimonials WHERE is_published = 1 ORDER BY sort_order ASC, id DESC"
  ).all();
  const destinations = await db.prepare("SELECT * FROM export_destinations WHERE is_active = 1 ORDER BY id ASC").all();
  const packagingOptions = await db.prepare("SELECT * FROM packaging_options WHERE is_active = 1 ORDER BY id ASC").all();
  const blogPosts = await db.prepare(
    `SELECT b.id, b.title, b.slug, b.excerpt, b.featured_image, b.author_name, b.published_at, c.name as category_name, c.slug as category_slug
       FROM blog_posts b
       LEFT JOIN blog_categories c ON c.id = b.category_id
       WHERE b.status = 'published'
       ORDER BY b.published_at DESC, b.id DESC
       LIMIT 6`
  ).all();
  const sections = await db.prepare(
    `SELECT id, section_key, section_type, title, subtitle, content_json, layout_variant, sort_order, is_enabled
       FROM page_sections
       WHERE page_slug = 'home' AND is_draft = ?
       ORDER BY sort_order ASC`
  ).all(isPreview ? 1 : 0);
  const designRow = await db.prepare("SELECT settings_json FROM design_settings WHERE mode = ? ORDER BY id DESC LIMIT 1").get(isPreview ? "draft" : "published");
  res.json({
    installed: isInstallLocked(),
    maintenanceMode: settings.maintenance_mode === "1",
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
    designTokens: designRow ? JSON.parse(designRow.settings_json) : {}
  });
}));
publicRouter.get("/products", asyncHandler(async (req, res) => {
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
  const params = [];
  if (category && category !== "all") {
    sql += " AND c.slug = ?";
    params.push(category);
  }
  if (search) {
    sql += " AND (LOWER(p.name) LIKE ? OR LOWER(p.short_description) LIKE ? OR LOWER(p.grades_json) LIKE ?)";
    const like = `%${search}%`;
    params.push(like, like, like);
  }
  if (sort === "name_asc") {
    sql += " ORDER BY p.name ASC";
  } else if (sort === "popular") {
    sql += " ORDER BY p.quote_count DESC, p.view_count DESC";
  } else {
    sql += " ORDER BY p.sort_order ASC, p.id ASC";
  }
  const products = await db.prepare(sql).all(...params);
  const categories = await db.prepare("SELECT * FROM product_categories WHERE is_active = 1 ORDER BY sort_order ASC").all();
  res.json({ products, categories });
}));
publicRouter.get("/products/:slug", asyncHandler(async (req, res) => {
  const db = getDb();
  const slug = cleanString(req.params.slug, 120);
  const product = await db.prepare(
    `SELECT p.*, c.name as category_name, c.slug as category_slug
       FROM products p
       LEFT JOIN product_categories c ON c.id = p.category_id
       WHERE p.slug = ? AND p.is_published = 1`
  ).get(slug);
  if (!product) {
    res.status(404).json({ error: "Product not found." });
    return;
  }
  await db.prepare("UPDATE products SET view_count = view_count + 1 WHERE id = ?").run(product.id);
  const images = await db.prepare("SELECT id, image_url, alt_text, sort_order FROM product_images WHERE product_id = ? ORDER BY sort_order ASC").all(product.id);
  const specifications = await db.prepare("SELECT id, spec_key, spec_value, unit FROM product_specifications WHERE product_id = ? ORDER BY sort_order ASC").all(product.id);
  const documents = await db.prepare("SELECT id, title, file_url, doc_type, file_size FROM product_documents WHERE product_id = ? ORDER BY id DESC").all(product.id);
  const related = await db.prepare(
    `SELECT p.*, c.name as category_name
       FROM products p
       LEFT JOIN product_categories c ON c.id = p.category_id
       WHERE p.is_published = 1 AND p.id != ?
       ORDER BY p.featured DESC, p.sort_order ASC
       LIMIT 3`
  ).all(product.id);
  res.json({ product, images, specifications, documents, related });
}));
publicRouter.get("/blog", asyncHandler(async (req, res) => {
  const db = getDb();
  const category = cleanString(req.query.category, 80);
  const search = cleanString(req.query.q, 120).toLowerCase();
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = 6;
  const offset = (page - 1) * limit;
  let where = "WHERE b.status = 'published'";
  const params = [];
  if (category && category !== "all") {
    where += " AND c.slug = ?";
    params.push(category);
  }
  if (search) {
    where += " AND (LOWER(b.title) LIKE ? OR LOWER(b.excerpt) LIKE ?)";
    const like = `%${search}%`;
    params.push(like, like);
  }
  const totalRow = await db.prepare(`SELECT COUNT(*) as total FROM blog_posts b LEFT JOIN blog_categories c ON c.id = b.category_id ${where}`).get(...params);
  const total = Number(totalRow?.total ?? 0);
  const posts = await db.prepare(
    `SELECT b.*, c.name as category_name, c.slug as category_slug
       FROM blog_posts b
       LEFT JOIN blog_categories c ON c.id = b.category_id
       ${where}
       ORDER BY b.published_at DESC, b.id DESC
       LIMIT ? OFFSET ?`
  ).all(...params, limit, offset);
  const categories = await db.prepare("SELECT * FROM blog_categories ORDER BY name ASC").all();
  res.json({
    posts,
    categories,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  });
}));
publicRouter.get("/blog/:slug", asyncHandler(async (req, res) => {
  const db = getDb();
  const slug = cleanString(req.params.slug, 180);
  const post = await db.prepare(
    `SELECT b.*, c.name as category_name, c.slug as category_slug
       FROM blog_posts b
       LEFT JOIN blog_categories c ON c.id = b.category_id
       WHERE b.slug = ? AND b.status = 'published'`
  ).get(slug);
  if (!post) {
    res.status(404).json({ error: "Article not found." });
    return;
  }
  const related = await db.prepare(
    `SELECT id, title, slug, excerpt, featured_image, published_at
       FROM blog_posts
       WHERE status = 'published' AND id != ?
       ORDER BY published_at DESC LIMIT 3`
  ).all(post.id);
  res.json({ post, related });
}));
publicRouter.get("/pages/:slug", asyncHandler(async (req, res) => {
  const db = getDb();
  const slug = cleanString(req.params.slug, 100);
  const page = await db.prepare("SELECT * FROM page_content WHERE page_slug = ?").get(slug);
  if (!page) {
    res.status(404).json({ error: "Page not found." });
    return;
  }
  res.json({ page });
}));
publicRouter.get("/certifications", asyncHandler(async (_req, res) => {
  const db = getDb();
  const certifications = await db.prepare(
    "SELECT id, title, issuing_organization, certificate_number, issue_date, expiry_date, file_url, doc_type FROM certifications WHERE is_verified = 1 AND is_published = 1 ORDER BY id DESC"
  ).all();
  res.json({ certifications });
}));
publicRouter.post("/quote", rateLimit("quote", 12, 6e4), asyncHandler(async (req, res) => {
  const validation = validateQuoteSubmission(req.body || {});
  if (!validation.ok || !validation.data) {
    res.status(400).json({ error: "Please verify the highlighted fields.", errors: validation.errors });
    return;
  }
  const d = validation.data;
  const db = getDb();
  const refCode = `RAYA-INQ-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
  const matchedProduct = await db.prepare("SELECT id FROM products WHERE LOWER(name) = LOWER(?) OR slug = ? LIMIT 1").get(d.productRequired, d.productRequired);
  const result = await db.prepare(
    `INSERT INTO inquiries (
        reference_code, full_name, company_name, business_email, phone_whatsapp,
        country, product_id, product_name, product_grade, quantity_required,
        packaging_requirements, private_label_required, shipping_destination,
        additional_message, inquiry_type, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'quote', 'New')`
  ).run(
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
    await db.prepare("UPDATE products SET quote_count = quote_count + 1 WHERE id = ?").run(matchedProduct.id);
  }
  await logActivity({
    action: "Public B2B Quote Submitted",
    entityType: "inquiry",
    entityId: Number(result.lastInsertRowid),
    details: `${refCode} from ${d.companyName} (${d.country})`,
    ipAddress: req.ip || ""
  });
  res.status(201).json({
    ok: true,
    referenceCode: refCode,
    inquiryId: Number(result.lastInsertRowid),
    message: "Your B2B quotation inquiry has been received and logged with our export desk."
  });
}));
publicRouter.post("/contact", rateLimit("contact", 15, 6e4), asyncHandler(async (req, res) => {
  const body = req.body || {};
  if (cleanString(body.websiteHoneypot, 100)) {
    res.status(400).json({ error: "Spam verification failed." });
    return;
  }
  const fullName = cleanString(body.fullName, 120);
  const companyName = cleanString(body.companyName, 140);
  const businessEmail = cleanString(body.email, 160);
  const phoneWhatsapp = cleanString(body.phone, 60);
  const country = cleanString(body.country, 100);
  const category = cleanString(body.category, 100) || "General Export Inquiry";
  const message = cleanString(body.message, 2500);
  const errors = {};
  if (fullName.length < 2) errors.fullName = "Full name is required.";
  if (!isValidEmail(businessEmail)) errors.email = "Valid email address is required.";
  if (message.length < 10) errors.message = "Please enter a message of at least 10 characters.";
  if (Object.keys(errors).length > 0) {
    res.status(400).json({ error: "Please complete the required fields.", errors });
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
    message: "Thank you for contacting THE RAYA. Our export desk will respond shortly."
  });
}));
publicRouter.post("/newsletter", rateLimit("newsletter", 20, 6e4), asyncHandler(async (req, res) => {
  const body = req.body || {};
  const email = cleanString(body.email, 160).toLowerCase();
  const name = cleanString(body.name, 120);
  const company = cleanString(body.company, 140);
  const sourcePage = cleanString(body.sourcePage, 120) || "/";
  if (!isValidEmail(email)) {
    res.status(400).json({ error: "Please provide a valid email address." });
    return;
  }
  const db = getDb();
  const existing = await db.prepare("SELECT id, status FROM newsletter_subscribers WHERE email = ?").get(email);
  if (existing) {
    await db.prepare(
      "UPDATE newsletter_subscribers SET status = 'subscribed', unsubscribed_at = NULL, name = COALESCE(NULLIF(?, ''), name) WHERE id = ?"
    ).run(name, existing.id);
  } else {
    await db.prepare(
      "INSERT INTO newsletter_subscribers (email, name, company, status, source_page) VALUES (?, ?, ?, ?, ?)"
    ).run(email, name, company, "subscribed", sourcePage);
  }
  res.status(201).json({ ok: true, message: "Subscribed to THE RAYA trade updates." });
}));
publicRouter.post("/newsletter/unsubscribe", asyncHandler(async (req, res) => {
  const email = cleanString(req.body?.email, 160).toLowerCase();
  if (!isValidEmail(email)) {
    res.status(400).json({ error: "Valid email is required." });
    return;
  }
  const db = getDb();
  await db.prepare("UPDATE newsletter_subscribers SET status = 'unsubscribed', unsubscribed_at = datetime('now') WHERE email = ?").run(
    email
  );
  res.json({ ok: true, message: "You have been unsubscribed." });
}));

// server/routes/install.ts
import fs2 from "node:fs";
import { Router as Router2 } from "express";
var installRouter = Router2();
installRouter.get("/status", asyncHandler(async (_req, res) => {
  const db = getDb();
  const countRow = await db.prepare("SELECT COUNT(*) as c FROM admin_users").get();
  const adminCount = Number(countRow?.c ?? 0);
  const locked = isInstallLocked();
  const envEmail = cleanString(process.env.ADMIN_INITIAL_EMAIL || process.env.ADMIN_EMAIL || "", 160).toLowerCase();
  res.json({
    locked,
    hasAdmin: adminCount > 0,
    suggestedAdminEmail: !locked ? isValidEmail(envEmail) ? envEmail : "info@rayapinksalt.store" : void 0,
    runtime: "nodejs",
    dbDialect: db.dialect,
    nodeVersion: process.version
  });
}));
installRouter.get("/check", asyncHandler(async (_req, res) => {
  if (isInstallLocked()) {
    res.status(403).json({ error: "Installation is locked. Sign in as Super Admin to manage system setup." });
    return;
  }
  ensureAppDirectories();
  const { DATA_DIR: DATA_DIR2, UPLOADS_DIR: UPLOADS_DIR2, MIGRATIONS_DIR: MIGRATIONS_DIR2, DB_PATH } = getPaths();
  const checkWritable = (dir) => {
    try {
      fs2.accessSync(dir, fs2.constants.W_OK | fs2.constants.R_OK);
      return true;
    } catch {
      return false;
    }
  };
  const nodeMajor = Number(process.version.replace(/^v/, "").split(".")[0]);
  let dbAvailable = false;
  let dbDialect = "sqlite";
  try {
    const db = getDb();
    dbDialect = db.dialect;
    await db.prepare("SELECT 1").get();
    dbAvailable = true;
  } catch {
    dbAvailable = false;
  }
  const checks = [
    {
      key: "runtime_version",
      label: "Runtime Version (Node.js 20+ / Hostinger Node.js)",
      passed: nodeMajor >= 20,
      detail: `Active runtime: Node.js ${process.version}`,
      fix: "Select Node.js 20+ or 22+ in Hostinger hPanel Node.js settings."
    },
    {
      key: "database_engine",
      label: dbDialect === "mysql" ? "Hostinger MySQL Database Pool" : "Relational Database Engine (SQLite / Hostinger MySQL)",
      passed: dbAvailable,
      detail: dbAvailable ? dbDialect === "mysql" ? `Connected to Hostinger MySQL (${process.env.DB_NAME || process.env.MYSQL_DATABASE || "configured pool"})` : `Connected to local SQLite (${DB_PATH})` : "Database connection unavailable",
      fix: "Set DB_HOST, DB_PORT, DB_NAME, DB_USER, and DB_PASSWORD in Hostinger Environment Variables."
    },
    {
      key: "migrations_dir",
      label: "SQL Migration Scripts Readable",
      passed: fs2.existsSync(MIGRATIONS_DIR2),
      detail: MIGRATIONS_DIR2,
      fix: "Ensure server/migrations/001_mysql.sql and 001_initial.sql are present."
    },
    {
      key: "uploads_writable",
      label: "Uploads Directory Writable (/uploads)",
      passed: checkWritable(UPLOADS_DIR2),
      detail: UPLOADS_DIR2,
      fix: "Grant write permissions (chmod 755) to the uploads directory."
    },
    {
      key: "data_writable",
      label: "Storage & Lock Directory Writable (/data)",
      passed: checkWritable(DATA_DIR2),
      detail: DATA_DIR2,
      fix: "Grant write permissions (chmod 755) to the data directory."
    },
    {
      key: "ssl_https",
      label: "SSL / Reverse Proxy Header Support",
      passed: true,
      detail: process.env.APP_URL ? `Configured APP_URL: ${process.env.APP_URL}` : "Ready for HTTPS reverse proxy",
      fix: "Enable Force HTTPS / Let\u2019s Encrypt SSL in Hostinger before production launch."
    }
  ];
  res.json({
    allPassed: checks.every((c) => c.passed),
    checks
  });
}));
installRouter.post("/test-db", asyncHandler(async (req, res) => {
  if (isInstallLocked()) {
    res.status(403).json({ error: "Installation is locked." });
    return;
  }
  const mode = cleanString(req.body?.mode, 30) || "sqlite";
  if (mode === "sqlite") {
    try {
      const db = getDb();
      const row = await db.prepare("SELECT sqlite_version() as v").get();
      const engineLabel = db.dialect === "mysql" ? "Hostinger MySQL" : "SQLite";
      res.json({ ok: true, message: `${engineLabel} ${row?.v || ""} connection verified and ready for migrations.` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : "Database connection failed." });
    }
    return;
  }
  const host = cleanString(req.body?.host, 120) || (process.env.DB_HOST || process.env.MYSQL_HOST || "").trim();
  const database = cleanString(req.body?.database, 120) || (process.env.DB_NAME || process.env.MYSQL_DATABASE || "").trim();
  const username = cleanString(req.body?.username, 120) || (process.env.DB_USER || process.env.MYSQL_USER || "").trim();
  const password = req.body?.password !== void 0 && req.body?.password !== "" ? String(req.body.password) : process.env.DB_PASSWORD || process.env.MYSQL_PASSWORD || "";
  const port = Number(req.body?.port || process.env.DB_PORT || 3306);
  if (!host || !database || !username || !Number.isFinite(port) || port < 1 || port > 65535) {
    res.status(400).json({ ok: false, error: "Provide valid MySQL host, database name, username, and port." });
    return;
  }
  const result = await testMysqlConnection({ host, port, database, user: username, password });
  if (!result.ok) {
    res.status(400).json({ ok: false, error: result.error || "Could not connect to MySQL server." });
    return;
  }
  res.json({
    ok: true,
    message: `Connected to MySQL ${result.version} (${database}@${host}) cleanly. Add DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD in Hostinger Environment Variables for production persistence.`
  });
}));
installRouter.post("/run", asyncHandler(async (req, res) => {
  if (isInstallLocked()) {
    res.status(403).json({ error: "Installation is already completed and locked." });
    return;
  }
  const body = req.body || {};
  const siteName = cleanString(body.siteName, 120) || "THE RAYA";
  const siteUrl = cleanString(body.siteUrl, 200) || process.env.APP_URL || "http://localhost:3000";
  const adminEmail = cleanString(body.adminEmail, 160).toLowerCase();
  const timezone = cleanString(body.timezone, 80) || "Asia/Karachi";
  const defaultLanguage = cleanString(body.defaultLanguage, 20) || "EN";
  const fullName = cleanString(body.fullName, 120);
  const superEmail = cleanString(body.superAdminEmail, 160).toLowerCase();
  const password = String(body.password || "");
  const confirmPassword = String(body.confirmPassword || "");
  const errors = {};
  if (!isValidEmail(adminEmail)) errors.adminEmail = "Valid site contact email is required.";
  if (fullName.length < 2) errors.fullName = "Administrator full name is required.";
  if (!isValidEmail(superEmail)) errors.superAdminEmail = "Valid administrator email is required.";
  const pwErr = validatePasswordStrength(password);
  if (pwErr) errors.password = pwErr;
  if (password !== confirmPassword) errors.confirmPassword = "Passwords do not match.";
  if (Object.keys(errors).length > 0) {
    res.status(400).json({ error: "Please fix installation form validation errors.", errors });
    return;
  }
  ensureAppDirectories();
  const applied = await runMigrations();
  await seedInitialData();
  const db = getDb();
  const settingsUpdates = [
    ["site_name", siteName],
    ["site_url", siteUrl],
    ["contact_email", adminEmail],
    ["timezone", timezone],
    ["default_language", defaultLanguage]
  ];
  for (const [k, v] of settingsUpdates) {
    await db.prepare(
      `INSERT INTO website_settings (setting_key, setting_value, setting_group, updated_at)
       VALUES (?, ?, 'general', datetime('now'))
       ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = datetime('now')`
    ).run(k, v);
  }
  const superRole = await db.prepare("SELECT id FROM roles WHERE slug = 'super_admin'").get();
  if (!superRole) {
    res.status(500).json({ error: "Super Admin role missing after seed." });
    return;
  }
  const pwHash = hashPassword(password);
  const existingAdmin = await db.prepare("SELECT id FROM admin_users WHERE email = ?").get(superEmail);
  if (existingAdmin) {
    await db.prepare("UPDATE admin_users SET full_name = ?, password_hash = ?, role_id = ?, is_active = 1 WHERE id = ?").run(
      fullName,
      pwHash,
      superRole.id,
      existingAdmin.id
    );
  } else {
    await db.prepare("INSERT INTO admin_users (full_name, email, password_hash, role_id, is_active) VALUES (?, ?, ?, ?, 1)").run(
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
    migrationsApplied: applied
  });
  await logActivity({
    userEmail: superEmail,
    action: "System Installation Completed",
    entityType: "system",
    details: `Site "${siteName}" installed and locked (${db.dialect}).`,
    ipAddress: req.ip || ""
  });
  res.status(201).json({
    ok: true,
    locked: true,
    stepsCompleted: [
      "Database migrations executed",
      "Roles and RBAC permissions initialized",
      "Default catalog, pages, and settings seeded",
      "Super Admin account created with scrypt hash",
      "Storage & upload directories verified",
      "Installation lock written (.install.lock)"
    ]
  });
}));
installRouter.post("/unlock", requireAuth, requirePermission("security.manage"), asyncHandler(async (req, res) => {
  removeInstallLock();
  await logActivity({
    userId: req.authUser?.id,
    userEmail: req.authUser?.email,
    action: "Installation Lock Removed",
    entityType: "system",
    details: "Super Admin unlocked installer for reconfiguration.",
    ipAddress: req.ip || ""
  });
  res.json({ ok: true, locked: false });
}));

// server/routes/admin.ts
import fs3 from "node:fs";
import path2 from "node:path";
import { Router as Router3 } from "express";
import multer from "multer";

// src/utils/exportCalculations.ts
function roundCurrency(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
function computeLineTotal(quantity, unitPrice) {
  const safeQty = Number.isFinite(quantity) && quantity > 0 ? quantity : 0;
  const safePrice = Number.isFinite(unitPrice) && unitPrice >= 0 ? unitPrice : 0;
  return roundCurrency(safeQty * safePrice);
}
function computeQuotationTotals(items, packagingCharges = 0, shippingCharges = 0, discountAmount = 0) {
  const subtotal = roundCurrency(
    items.reduce((sum, item) => sum + computeLineTotal(item.quantity, item.unitPrice), 0)
  );
  const safePkg = roundCurrency(Math.max(0, Number(packagingCharges) || 0));
  const safeShip = roundCurrency(Math.max(0, Number(shippingCharges) || 0));
  const safeDisc = roundCurrency(Math.max(0, Number(discountAmount) || 0));
  const totalAmount = roundCurrency(Math.max(0, subtotal + safePkg + safeShip - safeDisc));
  return {
    subtotal,
    packagingCharges: safePkg,
    shippingCharges: safeShip,
    discountAmount: safeDisc,
    totalAmount
  };
}
function slugifyText(input) {
  return String(input || "").toLowerCase().trim().replace(/[^a-z0-9\s-]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
}
function escapeCsvCell(value) {
  const str = value === null || value === void 0 ? "" : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
function buildCsv(headers, rows) {
  const headerLine = headers.map(escapeCsvCell).join(",");
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(","));
  return [headerLine, ...dataLines].join("\r\n");
}

// server/routes/admin.ts
var authRouter = Router3();
var adminRouter = Router3();
async function ensureUniqueSlug(db, table, baseSlug, excludeId) {
  const cleanBase = baseSlug.replace(/-+$/, "") || "item";
  let candidate = cleanBase;
  let counter = 2;
  while (true) {
    const existing = excludeId ? await db.prepare(`SELECT id FROM ${table} WHERE slug = ? AND id != ?`).get(candidate, excludeId) : await db.prepare(`SELECT id FROM ${table} WHERE slug = ?`).get(candidate);
    if (!existing) return candidate;
    candidate = `${cleanBase}-${counter}`;
    counter += 1;
  }
}
var ALLOWED_MIMES = /* @__PURE__ */ new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf"
]);
var storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const folderRaw = cleanString(req.body?.folder || req.query?.folder, 40) || "general";
    const safeFolder = ["products", "certificates", "blog", "general"].includes(folderRaw) ? folderRaw : "general";
    const { UPLOADS_DIR: UPLOADS_DIR2 } = getPaths();
    const targetDir = path2.resolve(UPLOADS_DIR2, safeFolder);
    if (!targetDir.startsWith(UPLOADS_DIR2 + path2.sep)) {
      cb(new Error("Invalid upload folder"), UPLOADS_DIR2);
      return;
    }
    fs3.mkdirSync(targetDir, { recursive: true });
    cb(null, targetDir);
  },
  filename: (_req, file, cb) => {
    const ext = path2.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, "");
    const base = path2.basename(file.originalname, path2.extname(file.originalname)).toLowerCase().replace(/[^a-z0-9-_]/g, "-").slice(0, 40);
    cb(null, `${base || "file"}-${Date.now()}${ext}`);
  }
});
var upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      cb(new Error("Only JPG, PNG, WebP images and PDF documents are allowed."));
      return;
    }
    cb(null, true);
  }
});
authRouter.get("/status", asyncHandler(async (req, res) => {
  const db = getDb();
  const countRow = await db.prepare("SELECT COUNT(*) as c FROM admin_users").get();
  const count = Number(countRow?.c ?? 0);
  const token = extractSessionToken(req);
  const user = token ? await getAuthUserFromToken(token) : null;
  const envEmail = cleanString(process.env.ADMIN_INITIAL_EMAIL || process.env.ADMIN_EMAIL || "", 160).toLowerCase();
  res.json({
    needsSetup: count === 0,
    installed: isInstallLocked(),
    suggestedAdminEmail: count === 0 ? isValidEmail(envEmail) ? envEmail : "info@rayapinksalt.store" : void 0,
    user
  });
}));
authRouter.post("/setup-first-admin", rateLimit("auth", 10, 6e4), asyncHandler(async (req, res) => {
  const db = getDb();
  const countRow = await db.prepare("SELECT COUNT(*) as c FROM admin_users").get();
  const count = Number(countRow?.c ?? 0);
  if (count > 0) {
    res.status(409).json({ error: "An administrator account already exists. Please sign in." });
    return;
  }
  const fullName = cleanString(req.body?.fullName, 120);
  const email = cleanString(req.body?.email, 160).toLowerCase();
  const password = String(req.body?.password || "");
  if (fullName.length < 2 || !isValidEmail(email)) {
    res.status(400).json({ error: "Valid full name and email are required." });
    return;
  }
  const pwErr = validatePasswordStrength(password);
  if (pwErr) {
    res.status(400).json({ error: pwErr });
    return;
  }
  const superRole = await db.prepare("SELECT id FROM roles WHERE slug = 'super_admin'").get();
  if (!superRole) {
    res.status(500).json({ error: "Roles table not initialized." });
    return;
  }
  const result = await db.prepare("INSERT INTO admin_users (full_name, email, password_hash, role_id, is_active) VALUES (?, ?, ?, ?, 1)").run(fullName, email, hashPassword(password), superRole.id);
  const userId = Number(result.lastInsertRowid);
  if (!isInstallLocked()) {
    writeInstallLock({ claimedViaAdmin: true, superAdminEmail: email });
  }
  const session = await createSession(userId, req.ip || "", req.headers["user-agent"] || "");
  const user = await getAuthUserFromToken(session.token);
  await logActivity({
    userId,
    userEmail: email,
    action: "Initial Super Admin Claimed",
    entityType: "admin_user",
    entityId: userId,
    ipAddress: req.ip || ""
  });
  setSessionCookie(req, res, session.token);
  res.status(201).json({ token: session.token, expiresAt: session.expiresAt, user });
}));
authRouter.post("/login", rateLimit("login", 15, 6e4), asyncHandler(async (req, res) => {
  const email = cleanString(req.body?.email, 160).toLowerCase();
  const password = String(req.body?.password || "");
  if (!isValidEmail(email) || !password) {
    res.status(400).json({ error: "Email and password are required." });
    return;
  }
  const db = getDb();
  const row = await db.prepare("SELECT id, email, password_hash, is_active FROM admin_users WHERE email = ?").get(email);
  if (!row || !row.is_active || !verifyPassword(password, row.password_hash)) {
    await logActivity({
      userEmail: email,
      action: "Failed Login Attempt",
      entityType: "auth",
      details: "Invalid credentials or inactive account",
      ipAddress: req.ip || "",
      status: "failed"
    });
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }
  await db.prepare("UPDATE admin_users SET last_login_at = datetime('now') WHERE id = ?").run(row.id);
  const session = await createSession(row.id, req.ip || "", req.headers["user-agent"] || "");
  const user = await getAuthUserFromToken(session.token);
  await logActivity({
    userId: row.id,
    userEmail: row.email,
    action: "Admin Login",
    entityType: "auth",
    ipAddress: req.ip || ""
  });
  setSessionCookie(req, res, session.token);
  res.json({ token: session.token, expiresAt: session.expiresAt, user });
}));
authRouter.post("/logout", requireAuth, asyncHandler(async (req, res) => {
  const token = extractSessionToken(req);
  if (token) await deleteSessionByToken(token);
  clearSessionCookie(req, res);
  await logActivity({
    userId: req.authUser?.id,
    userEmail: req.authUser?.email,
    action: "Admin Logout",
    entityType: "auth",
    ipAddress: req.ip || ""
  });
  res.json({ ok: true });
}));
authRouter.post("/change-password", requireAuth, asyncHandler(async (req, res) => {
  const currentPassword = String(req.body?.currentPassword || "");
  const newPassword = String(req.body?.newPassword || "");
  const pwErr = validatePasswordStrength(newPassword);
  if (pwErr) {
    res.status(400).json({ error: pwErr });
    return;
  }
  const db = getDb();
  const row = await db.prepare("SELECT password_hash FROM admin_users WHERE id = ?").get(req.authUser.id);
  if (!row || !verifyPassword(currentPassword, row.password_hash)) {
    res.status(400).json({ error: "Current password is incorrect." });
    return;
  }
  await db.prepare("UPDATE admin_users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(
    hashPassword(newPassword),
    req.authUser.id
  );
  await logActivity({
    userId: req.authUser.id,
    userEmail: req.authUser.email,
    action: "Password Updated",
    entityType: "admin_user",
    entityId: req.authUser.id,
    ipAddress: req.ip || ""
  });
  res.json({ ok: true });
}));
adminRouter.use(requireAuth);
adminRouter.get("/dashboard", requirePermission("dashboard.view"), asyncHandler(async (_req, res) => {
  const db = getDb();
  const stats = {
    totalProducts: Number((await db.prepare("SELECT COUNT(*) as c FROM products").get())?.c ?? 0),
    totalInquiries: Number((await db.prepare("SELECT COUNT(*) as c FROM inquiries WHERE is_archived = 0").get())?.c ?? 0),
    newInquiries: Number((await db.prepare("SELECT COUNT(*) as c FROM inquiries WHERE status = 'New' AND is_archived = 0").get())?.c ?? 0),
    pendingQuotes: Number((await db.prepare("SELECT COUNT(*) as c FROM quotations WHERE status IN ('Draft','Sent','Revised')").get())?.c ?? 0),
    publishedArticles: Number((await db.prepare("SELECT COUNT(*) as c FROM blog_posts WHERE status = 'published'").get())?.c ?? 0),
    newsletterSubscribers: Number((await db.prepare("SELECT COUNT(*) as c FROM newsletter_subscribers WHERE status = 'subscribed'").get())?.c ?? 0)
  };
  const recentInquiries = await db.prepare("SELECT * FROM inquiries WHERE is_archived = 0 ORDER BY created_at DESC, id DESC LIMIT 6").all();
  const recentActivity = await db.prepare("SELECT * FROM activity_logs ORDER BY created_at DESC, id DESC LIMIT 10").all();
  const productPerformance = await db.prepare("SELECT id, name, slug, view_count, quote_count, is_published FROM products ORDER BY quote_count DESC, view_count DESC LIMIT 6").all();
  res.json({ stats, recentInquiries, recentActivity, productPerformance });
}));
adminRouter.get("/categories", requirePermission("products.manage"), asyncHandler(async (_req, res) => {
  const db = getDb();
  const categories = await db.prepare("SELECT * FROM product_categories ORDER BY sort_order ASC, id ASC").all();
  res.json({ categories });
}));
adminRouter.post("/categories", requirePermission("products.manage"), asyncHandler(async (req, res) => {
  const name = cleanString(req.body?.name, 120);
  const rawSlug = slugifyText(cleanString(req.body?.slug, 120) || name);
  const description = cleanString(req.body?.description, 500);
  const imageUrl = cleanString(req.body?.image_url, 300);
  if (!name || !rawSlug) {
    res.status(400).json({ error: "Category name is required." });
    return;
  }
  const db = getDb();
  const slug = await ensureUniqueSlug(db, "product_categories", rawSlug);
  const r = await db.prepare("INSERT INTO product_categories (name, slug, description, image_url, sort_order) VALUES (?, ?, ?, ?, ?)").run(name, slug, description, imageUrl, Number(req.body?.sort_order) || 0);
  await logActivity({ userId: req.authUser.id, userEmail: req.authUser.email, action: "Category Created", entityType: "category", entityId: Number(r.lastInsertRowid) });
  res.status(201).json({ id: Number(r.lastInsertRowid), slug });
}));
adminRouter.delete("/categories/:id", requirePermission("products.manage"), asyncHandler(async (req, res) => {
  const db = getDb();
  await db.prepare("DELETE FROM product_categories WHERE id = ?").run(Number(req.params.id));
  await logActivity({ userId: req.authUser.id, userEmail: req.authUser.email, action: "Category Deleted", entityType: "category", entityId: req.params.id });
  res.json({ ok: true });
}));
adminRouter.get("/products", requirePermission("products.manage"), asyncHandler(async (_req, res) => {
  const db = getDb();
  const products = await db.prepare(
    `SELECT p.*, c.name as category_name
       FROM products p LEFT JOIN product_categories c ON c.id = p.category_id
       ORDER BY p.sort_order ASC, p.id DESC`
  ).all();
  const categories = await db.prepare("SELECT * FROM product_categories ORDER BY sort_order ASC").all();
  res.json({ products, categories });
}));
adminRouter.get("/products/:id", requirePermission("products.manage"), asyncHandler(async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const product = await db.prepare("SELECT * FROM products WHERE id = ?").get(id);
  if (!product) {
    res.status(404).json({ error: "Product not found." });
    return;
  }
  const images = await db.prepare("SELECT * FROM product_images WHERE product_id = ? ORDER BY sort_order ASC").all(id);
  const specifications = await db.prepare("SELECT * FROM product_specifications WHERE product_id = ? ORDER BY sort_order ASC").all(id);
  const documents = await db.prepare("SELECT * FROM product_documents WHERE product_id = ? ORDER BY id DESC").all(id);
  res.json({ product, images, specifications, documents });
}));
adminRouter.post("/products", requirePermission("products.manage"), asyncHandler(async (req, res) => {
  const b = req.body || {};
  const name = cleanString(b.name, 160);
  const rawSlug = slugifyText(cleanString(b.slug, 160) || name);
  if (!name || !rawSlug) {
    res.status(400).json({ error: "Product name is required." });
    return;
  }
  const primaryImage = cleanString(b.primary_image, 300);
  if (!isSafeHttpOrRelativeUrl(primaryImage)) {
    res.status(400).json({ error: "Invalid image URL." });
    return;
  }
  const db = getDb();
  const slug = await ensureUniqueSlug(db, "products", rawSlug);
  const result = await db.prepare(
    `INSERT INTO products (
        category_id, name, slug, short_description, full_description,
        grades_json, variations_json, packaging_options_json, applications_json,
        moq, origin, primary_image, seo_title, seo_description, is_published, featured, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    b.category_id ? Number(b.category_id) : null,
    name,
    slug,
    cleanString(b.short_description, 500),
    cleanString(b.full_description, 5e3),
    JSON.stringify(Array.isArray(b.grades) ? b.grades : []),
    JSON.stringify(Array.isArray(b.variations) ? b.variations : []),
    JSON.stringify(Array.isArray(b.packaging_options) ? b.packaging_options : []),
    JSON.stringify(Array.isArray(b.applications) ? b.applications : []),
    cleanString(b.moq, 120),
    cleanString(b.origin, 160) || "Khewra Salt Range, Pakistan",
    primaryImage,
    cleanString(b.seo_title, 160) || `${name} | THE RAYA`,
    cleanString(b.seo_description, 300) || cleanString(b.short_description, 300),
    b.is_published === false || b.is_published === 0 ? 0 : 1,
    b.featured ? 1 : 0,
    Number(b.sort_order) || 0
  );
  const productId = Number(result.lastInsertRowid);
  if (Array.isArray(b.specifications)) {
    for (const [idx, s] of b.specifications.entries()) {
      if (s.spec_key && s.spec_value) {
        await db.prepare("INSERT INTO product_specifications (product_id, spec_key, spec_value, unit, sort_order) VALUES (?, ?, ?, ?, ?)").run(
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
    for (const [idx, url] of b.gallery.entries()) {
      if (isSafeHttpOrRelativeUrl(url) && url) {
        await db.prepare("INSERT INTO product_images (product_id, image_url, alt_text, sort_order) VALUES (?, ?, ?, ?)").run(
          productId,
          url,
          `${name} image ${idx + 1}`,
          idx
        );
      }
    }
  }
  await logActivity({ userId: req.authUser.id, userEmail: req.authUser.email, action: "Product Created", entityType: "product", entityId: productId, details: name });
  res.status(201).json({ id: productId, slug });
}));
adminRouter.put("/products/:id", requirePermission("products.manage"), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  const name = cleanString(b.name, 160);
  const rawSlug = slugifyText(cleanString(b.slug, 160) || name);
  if (!name || !rawSlug) {
    res.status(400).json({ error: "Product name is required." });
    return;
  }
  const db = getDb();
  const existingProduct = await db.prepare("SELECT id FROM products WHERE id = ?").get(id);
  if (!existingProduct) {
    res.status(404).json({ error: "Product not found." });
    return;
  }
  const slug = await ensureUniqueSlug(db, "products", rawSlug, id);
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
    cleanString(b.full_description, 5e3),
    JSON.stringify(Array.isArray(b.grades) ? b.grades : []),
    JSON.stringify(Array.isArray(b.variations) ? b.variations : []),
    JSON.stringify(Array.isArray(b.packaging_options) ? b.packaging_options : []),
    JSON.stringify(Array.isArray(b.applications) ? b.applications : []),
    cleanString(b.moq, 120),
    cleanString(b.origin, 160) || "Khewra Salt Range, Pakistan",
    cleanString(b.primary_image, 300),
    cleanString(b.seo_title, 160) || `${name} | THE RAYA`,
    cleanString(b.seo_description, 300) || cleanString(b.short_description, 300),
    b.is_published === false || b.is_published === 0 ? 0 : 1,
    b.featured ? 1 : 0,
    Number(b.sort_order) || 0,
    id
  );
  if (Array.isArray(b.specifications)) {
    await db.prepare("DELETE FROM product_specifications WHERE product_id = ?").run(id);
    for (const [idx, s] of b.specifications.entries()) {
      if (s.spec_key && s.spec_value) {
        await db.prepare("INSERT INTO product_specifications (product_id, spec_key, spec_value, unit, sort_order) VALUES (?, ?, ?, ?, ?)").run(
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
    await db.prepare("DELETE FROM product_images WHERE product_id = ?").run(id);
    for (const [idx, url] of b.gallery.entries()) {
      if (isSafeHttpOrRelativeUrl(url) && url) {
        await db.prepare("INSERT INTO product_images (product_id, image_url, alt_text, sort_order) VALUES (?, ?, ?, ?)").run(
          id,
          cleanString(url, 300),
          `${name} image ${idx + 1}`,
          idx
        );
      }
    }
  }
  if (Array.isArray(b.documents)) {
    await db.prepare("DELETE FROM product_documents WHERE product_id = ?").run(id);
    for (const doc of b.documents) {
      if (doc.title && doc.file_url && isSafeHttpOrRelativeUrl(doc.file_url)) {
        await db.prepare("INSERT INTO product_documents (product_id, title, file_url, doc_type) VALUES (?, ?, ?, ?)").run(
          id,
          cleanString(doc.title, 160),
          cleanString(doc.file_url, 300),
          cleanString(doc.doc_type, 80) || "Specification Sheet"
        );
      }
    }
  }
  await logActivity({ userId: req.authUser.id, userEmail: req.authUser.email, action: "Product Updated", entityType: "product", entityId: id, details: name });
  res.json({ ok: true, slug });
}));
adminRouter.delete("/products/:id", requirePermission("products.manage"), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  await db.prepare("DELETE FROM products WHERE id = ?").run(id);
  await logActivity({ userId: req.authUser.id, userEmail: req.authUser.email, action: "Product Deleted", entityType: "product", entityId: id });
  res.json({ ok: true });
}));
adminRouter.get("/inquiries", requirePermission("inquiries.manage"), asyncHandler(async (req, res) => {
  const db = getDb();
  const status = cleanString(req.query.status, 40);
  const country = cleanString(req.query.country, 80);
  const q = cleanString(req.query.q, 120).toLowerCase();
  let sql = "SELECT i.*, u.full_name as assigned_name FROM inquiries i LEFT JOIN admin_users u ON u.id = i.assigned_to WHERE i.is_archived = 0";
  const params = [];
  if (status && status !== "All") {
    sql += " AND i.status = ?";
    params.push(status);
  }
  if (country && country !== "All") {
    sql += " AND i.country = ?";
    params.push(country);
  }
  if (q) {
    sql += " AND (LOWER(i.reference_code) LIKE ? OR LOWER(i.full_name) LIKE ? OR LOWER(i.company_name) LIKE ? OR LOWER(i.product_name) LIKE ?)";
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }
  sql += " ORDER BY i.created_at DESC, i.id DESC";
  const inquiries = await db.prepare(sql).all(...params);
  const team = await db.prepare("SELECT id, full_name, email FROM admin_users WHERE is_active = 1").all();
  res.json({ inquiries, team });
}));
adminRouter.get("/inquiries/export/csv", requirePermission("inquiries.manage"), asyncHandler(async (_req, res) => {
  const db = getDb();
  const rows = await db.prepare("SELECT * FROM inquiries WHERE is_archived = 0 ORDER BY created_at DESC").all();
  const csv = buildCsv(
    ["Reference", "Date", "Full Name", "Company", "Email", "Phone/WhatsApp", "Country", "Product", "Grade", "Quantity", "Packaging", "Private Label", "Destination", "Status"],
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
      r.private_label_required ? "Yes" : "No",
      r.shipping_destination,
      r.status
    ])
  );
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="theraya-inquiries.csv"');
  res.send(csv);
}));
adminRouter.get("/inquiries/:id", requirePermission("inquiries.manage"), asyncHandler(async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const inquiry = await db.prepare("SELECT * FROM inquiries WHERE id = ?").get(id);
  if (!inquiry) {
    res.status(404).json({ error: "Inquiry not found." });
    return;
  }
  const notes = await db.prepare("SELECT * FROM inquiry_notes WHERE inquiry_id = ? ORDER BY created_at DESC").all(id);
  res.json({ inquiry, notes });
}));
adminRouter.patch("/inquiries/:id", requirePermission("inquiries.manage"), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const allowedStatuses = ["New", "Contacted", "Qualified", "Quotation Sent", "Negotiation", "Won", "Lost"];
  const status = cleanString(req.body?.status, 40);
  const assignedTo = req.body?.assigned_to ? Number(req.body.assigned_to) : null;
  const db = getDb();
  if (status && !allowedStatuses.includes(status)) {
    res.status(400).json({ error: "Invalid status value." });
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
    userId: req.authUser.id,
    userEmail: req.authUser.email,
    action: "Inquiry Updated",
    entityType: "inquiry",
    entityId: id,
    details: status ? `Status changed to ${status}` : "Assignee updated"
  });
  res.json({ ok: true });
}));
adminRouter.post("/inquiries/:id/notes", requirePermission("inquiries.manage"), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const note = cleanString(req.body?.note, 2e3);
  if (!note) {
    res.status(400).json({ error: "Note text is required." });
    return;
  }
  const db = getDb();
  await db.prepare("INSERT INTO inquiry_notes (inquiry_id, author_id, author_name, note) VALUES (?, ?, ?, ?)").run(
    id,
    req.authUser.id,
    req.authUser.fullName,
    note
  );
  res.status(201).json({ ok: true });
}));
adminRouter.delete("/inquiries/:id", requirePermission("inquiries.manage"), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  await db.prepare("UPDATE inquiries SET is_archived = 1, updated_at = datetime('now') WHERE id = ?").run(id);
  await logActivity({ userId: req.authUser.id, userEmail: req.authUser.email, action: "Inquiry Archived", entityType: "inquiry", entityId: id });
  res.json({ ok: true });
}));
adminRouter.get("/quotations", requirePermission("quotations.manage"), asyncHandler(async (_req, res) => {
  const db = getDb();
  const quotations = await db.prepare("SELECT * FROM quotations ORDER BY created_at DESC, id DESC").all();
  const withItems = [];
  for (const q of quotations) {
    const items = await db.prepare("SELECT * FROM quotation_items WHERE quotation_id = ?").all(q.id);
    withItems.push({ ...q, items });
  }
  res.json({ quotations: withItems });
}));
adminRouter.post("/quotations", requirePermission("quotations.manage"), asyncHandler(async (req, res) => {
  const b = req.body || {};
  const buyerName = cleanString(b.buyer_name, 140);
  const buyerEmail = cleanString(b.buyer_email, 160);
  const items = Array.isArray(b.items) ? b.items : [];
  if (!buyerName || !isValidEmail(buyerEmail) || items.length === 0) {
    res.status(400).json({ error: "Buyer name, valid email, and at least one line item are required." });
    return;
  }
  const parsedItems = items.map((it) => ({
    productId: it.product_id ? Number(it.product_id) : null,
    productName: cleanString(it.product_name, 160) || "Himalayan Pink Salt",
    grade: cleanString(it.grade, 100),
    quantity: Math.max(0.01, Number(it.quantity) || 1),
    unit: cleanString(it.unit, 20) || "MT",
    unitPrice: Math.max(0, Number(it.unit_price) || 0)
  }));
  const totals = computeQuotationTotals(
    parsedItems,
    Number(b.packaging_charges) || 0,
    Number(b.shipping_charges) || 0,
    Number(b.discount_amount) || 0
  );
  const quoteNumber = `RAYA-QT-${Date.now().toString().slice(-6)}-${Math.floor(10 + Math.random() * 89)}`;
  const db = getDb();
  const r = await db.prepare(
    `INSERT INTO quotations (
        quote_number, inquiry_id, buyer_name, buyer_company, buyer_email, buyer_country,
        currency, incoterms, packaging_charges, shipping_charges, discount_amount,
        subtotal, total_amount, payment_terms, validity_date, notes, status, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    quoteNumber,
    b.inquiry_id ? Number(b.inquiry_id) : null,
    buyerName,
    cleanString(b.buyer_company, 160),
    buyerEmail,
    cleanString(b.buyer_country, 100),
    cleanString(b.currency, 10) || "USD",
    cleanString(b.incoterms, 80) || "FOB Karachi",
    totals.packagingCharges,
    totals.shippingCharges,
    totals.discountAmount,
    totals.subtotal,
    totals.totalAmount,
    cleanString(b.payment_terms, 240) || "50% Advance TT, 50% Against Copy of B/L",
    cleanString(b.validity_date, 40),
    cleanString(b.notes, 2e3),
    "Draft",
    req.authUser.id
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
    userId: req.authUser.id,
    userEmail: req.authUser.email,
    action: "Quotation Created",
    entityType: "quotation",
    entityId: quotationId,
    details: quoteNumber
  });
  res.status(201).json({ id: quotationId, quoteNumber, totals });
}));
adminRouter.post("/quotations/:id/send", requirePermission("quotations.manage"), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const quote = await db.prepare("SELECT * FROM quotations WHERE id = ?").get(id);
  if (!quote) {
    res.status(404).json({ error: "Quotation not found." });
    return;
  }
  await db.prepare("UPDATE quotations SET status = 'Sent', sent_at = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(id);
  if (quote.inquiry_id) {
    await db.prepare("UPDATE inquiries SET status = 'Quotation Sent', updated_at = datetime('now') WHERE id = ?").run(quote.inquiry_id);
  }
  const smtpHostRow = await db.prepare("SELECT setting_value FROM website_settings WHERE setting_key = 'smtp_host'").get();
  const smtpConfigured = Boolean(smtpHostRow?.setting_value || process.env.SMTP_HOST);
  await logActivity({
    userId: req.authUser.id,
    userEmail: req.authUser.email,
    action: "Quotation Marked Sent",
    entityType: "quotation",
    entityId: id,
    details: `${quote.quote_number} -> ${quote.buyer_email}`
  });
  res.json({
    ok: true,
    smtpConfigured,
    message: smtpConfigured ? "Quotation dispatched and logged as Sent (awaiting buyer acceptance)." : "Quotation status updated to Sent. Configure SMTP in Settings to dispatch automated emails directly, or download the PDF to email via your mail client."
  });
}));
adminRouter.delete("/quotations/:id", requirePermission("quotations.manage"), asyncHandler(async (req, res) => {
  const db = getDb();
  await db.prepare("DELETE FROM quotations WHERE id = ?").run(Number(req.params.id));
  res.json({ ok: true });
}));
adminRouter.get("/export-management", requirePermission("export.manage"), asyncHandler(async (_req, res) => {
  const db = getDb();
  const destinations = await db.prepare("SELECT * FROM export_destinations ORDER BY id ASC").all();
  const packaging = await db.prepare("SELECT * FROM packaging_options ORDER BY id ASC").all();
  res.json({ destinations, packaging });
}));
adminRouter.post("/export-destinations", requirePermission("export.manage"), asyncHandler(async (req, res) => {
  const b = req.body || {};
  const countryName = cleanString(b.country_name, 100);
  if (!countryName) {
    res.status(400).json({ error: "Country name is required." });
    return;
  }
  const db = getDb();
  const r = await db.prepare(
    `INSERT INTO export_destinations (country_name, country_code, region, shipping_methods, transit_time_days, min_order_volume, notes, map_x, map_y)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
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
  await logActivity({ userId: req.authUser.id, userEmail: req.authUser.email, action: "Export Destination Added", entityType: "export_destination", entityId: Number(r.lastInsertRowid) });
  res.status(201).json({ id: Number(r.lastInsertRowid) });
}));
adminRouter.delete("/export-destinations/:id", requirePermission("export.manage"), asyncHandler(async (req, res) => {
  await getDb().prepare("DELETE FROM export_destinations WHERE id = ?").run(Number(req.params.id));
  res.json({ ok: true });
}));
adminRouter.post("/packaging-options", requirePermission("export.manage"), asyncHandler(async (req, res) => {
  const b = req.body || {};
  const name = cleanString(b.name, 140);
  if (!name) {
    res.status(400).json({ error: "Packaging option name is required." });
    return;
  }
  const r = await getDb().prepare(
    `INSERT INTO packaging_options (name, category_type, sizes_available, material, private_label_supported, moq, description, image_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    name,
    cleanString(b.category_type, 80) || "Bulk",
    cleanString(b.sizes_available, 160),
    cleanString(b.material, 200),
    b.private_label_supported ? 1 : 0,
    cleanString(b.moq, 120),
    cleanString(b.description, 500),
    cleanString(b.image_url, 300)
  );
  res.status(201).json({ id: Number(r.lastInsertRowid) });
}));
adminRouter.delete("/packaging-options/:id", requirePermission("export.manage"), asyncHandler(async (req, res) => {
  await getDb().prepare("DELETE FROM packaging_options WHERE id = ?").run(Number(req.params.id));
  res.json({ ok: true });
}));
adminRouter.get("/media", requirePermission("media.manage"), asyncHandler(async (req, res) => {
  const folder = cleanString(req.query.folder, 40);
  const db = getDb();
  const files = folder && folder !== "all" ? await db.prepare("SELECT * FROM media_files WHERE folder = ? ORDER BY created_at DESC").all(folder) : await db.prepare("SELECT * FROM media_files ORDER BY created_at DESC").all();
  res.json({ files });
}));
adminRouter.post("/media/upload", requirePermission("media.manage"), upload.single("file"), asyncHandler(async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: "No valid file uploaded." });
    return;
  }
  const folderRaw = cleanString(req.body?.folder, 40) || "general";
  const safeFolder = ["products", "certificates", "blog", "general"].includes(folderRaw) ? folderRaw : "general";
  const url = `/uploads/${safeFolder}/${req.file.filename}`;
  const db = getDb();
  const r = await db.prepare(
    "INSERT INTO media_files (filename, original_name, folder, mime_type, size_bytes, url, alt_text, uploaded_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(
    req.file.filename,
    req.file.originalname,
    safeFolder,
    req.file.mimetype,
    req.file.size,
    url,
    cleanString(req.body?.alt_text, 200) || req.file.originalname,
    req.authUser.id
  );
  await logActivity({ userId: req.authUser.id, userEmail: req.authUser.email, action: "Media Uploaded", entityType: "media", entityId: Number(r.lastInsertRowid), details: url });
  res.status(201).json({ id: Number(r.lastInsertRowid), url, filename: req.file.filename, original_name: req.file.originalname, mime_type: req.file.mimetype });
}));
adminRouter.delete("/media/:id", requirePermission("media.manage"), asyncHandler(async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const file = await db.prepare("SELECT * FROM media_files WHERE id = ?").get(id);
  if (file) {
    const { UPLOADS_DIR: UPLOADS_DIR2 } = getPaths();
    const resolved = path2.resolve(UPLOADS_DIR2, file.folder, file.filename);
    if (resolved.startsWith(UPLOADS_DIR2 + path2.sep) && fs3.existsSync(resolved)) {
      fs3.unlinkSync(resolved);
    }
    await db.prepare("DELETE FROM media_files WHERE id = ?").run(id);
  }
  await logActivity({ userId: req.authUser.id, userEmail: req.authUser.email, action: "Media Deleted", entityType: "media", entityId: id });
  res.json({ ok: true });
}));
adminRouter.get("/blog", requirePermission("blog.manage"), asyncHandler(async (_req, res) => {
  const db = getDb();
  const posts = await db.prepare("SELECT b.*, c.name as category_name FROM blog_posts b LEFT JOIN blog_categories c ON c.id = b.category_id ORDER BY b.created_at DESC, b.id DESC").all();
  const categories = await db.prepare("SELECT * FROM blog_categories ORDER BY name ASC").all();
  res.json({ posts, categories });
}));
adminRouter.post("/blog", requirePermission("blog.manage"), asyncHandler(async (req, res) => {
  const b = req.body || {};
  const title = cleanString(b.title, 200);
  const rawSlug = slugifyText(cleanString(b.slug, 200) || title);
  if (!title || !rawSlug) {
    res.status(400).json({ error: "Article title is required." });
    return;
  }
  const status = ["draft", "published", "scheduled"].includes(b.status) ? b.status : "published";
  const db = getDb();
  const slug = await ensureUniqueSlug(db, "blog_posts", rawSlug);
  const r = await db.prepare(
    `INSERT INTO blog_posts (category_id, title, slug, excerpt, content, featured_image, author_name, seo_title, seo_description, status, published_at, scheduled_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    b.category_id ? Number(b.category_id) : null,
    title,
    slug,
    cleanString(b.excerpt, 600),
    cleanString(b.content, 2e4),
    cleanString(b.featured_image, 300),
    cleanString(b.author_name, 100) || req.authUser.fullName,
    cleanString(b.seo_title, 180) || title,
    cleanString(b.seo_description, 300) || cleanString(b.excerpt, 300),
    status,
    status === "published" ? cleanString(b.published_at, 40) || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10) : null,
    cleanString(b.scheduled_at, 40) || null
  );
  await logActivity({ userId: req.authUser.id, userEmail: req.authUser.email, action: "Article Created", entityType: "blog_post", entityId: Number(r.lastInsertRowid), details: title });
  res.status(201).json({ id: Number(r.lastInsertRowid), slug });
}));
adminRouter.put("/blog/:id", requirePermission("blog.manage"), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  const title = cleanString(b.title, 200);
  const rawSlug = slugifyText(cleanString(b.slug, 200) || title);
  if (!title || !rawSlug) {
    res.status(400).json({ error: "Article title is required." });
    return;
  }
  const db = getDb();
  const existingPost = await db.prepare("SELECT id FROM blog_posts WHERE id = ?").get(id);
  if (!existingPost) {
    res.status(404).json({ error: "Article not found." });
    return;
  }
  const slug = await ensureUniqueSlug(db, "blog_posts", rawSlug, id);
  const status = ["draft", "published", "scheduled"].includes(b.status) ? b.status : "published";
  await db.prepare(
    `UPDATE blog_posts SET category_id = ?, title = ?, slug = ?, excerpt = ?, content = ?, featured_image = ?,
       author_name = ?, seo_title = ?, seo_description = ?, status = ?, published_at = ?, scheduled_at = ?, updated_at = datetime('now')
       WHERE id = ?`
  ).run(
    b.category_id ? Number(b.category_id) : null,
    title,
    slug,
    cleanString(b.excerpt, 600),
    cleanString(b.content, 2e4),
    cleanString(b.featured_image, 300),
    cleanString(b.author_name, 100),
    cleanString(b.seo_title, 180) || title,
    cleanString(b.seo_description, 300) || cleanString(b.excerpt, 300),
    status,
    status === "published" ? cleanString(b.published_at, 40) || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10) : null,
    cleanString(b.scheduled_at, 40) || null,
    id
  );
  await logActivity({ userId: req.authUser.id, userEmail: req.authUser.email, action: "Article Updated", entityType: "blog_post", entityId: id, details: title });
  res.json({ ok: true, slug });
}));
adminRouter.delete("/blog/:id", requirePermission("blog.manage"), asyncHandler(async (req, res) => {
  await getDb().prepare("DELETE FROM blog_posts WHERE id = ?").run(Number(req.params.id));
  res.json({ ok: true });
}));
adminRouter.get("/certifications", requirePermission("certifications.manage"), asyncHandler(async (_req, res) => {
  const certifications = await getDb().prepare("SELECT * FROM certifications ORDER BY id DESC").all();
  res.json({ certifications });
}));
adminRouter.post("/certifications", requirePermission("certifications.manage"), asyncHandler(async (req, res) => {
  const b = req.body || {};
  const title = cleanString(b.title, 160);
  const fileUrl = cleanString(b.file_url, 300);
  if (!title || !fileUrl || !isSafeHttpOrRelativeUrl(fileUrl)) {
    res.status(400).json({ error: "Certificate title and valid uploaded document URL are required." });
    return;
  }
  const r = await getDb().prepare(
    `INSERT INTO certifications (title, issuing_organization, certificate_number, issue_date, expiry_date, file_url, doc_type, is_verified, is_published)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    title,
    cleanString(b.issuing_organization, 160),
    cleanString(b.certificate_number, 100),
    cleanString(b.issue_date, 40),
    cleanString(b.expiry_date, 40),
    fileUrl,
    cleanString(b.doc_type, 80) || "Certificate",
    b.is_verified ? 1 : 0,
    b.is_published === false ? 0 : 1
  );
  await logActivity({ userId: req.authUser.id, userEmail: req.authUser.email, action: "Certification Added", entityType: "certification", entityId: Number(r.lastInsertRowid), details: title });
  res.status(201).json({ id: Number(r.lastInsertRowid) });
}));
adminRouter.patch("/certifications/:id", requirePermission("certifications.manage"), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  await getDb().prepare("UPDATE certifications SET is_verified = ?, is_published = ?, updated_at = datetime('now') WHERE id = ?").run(b.is_verified ? 1 : 0, b.is_published ? 1 : 0, id);
  res.json({ ok: true });
}));
adminRouter.delete("/certifications/:id", requirePermission("certifications.manage"), asyncHandler(async (req, res) => {
  await getDb().prepare("DELETE FROM certifications WHERE id = ?").run(Number(req.params.id));
  res.json({ ok: true });
}));
adminRouter.get("/testimonials", requirePermission("cms.manage"), asyncHandler(async (_req, res) => {
  const testimonials = await getDb().prepare("SELECT * FROM testimonials ORDER BY sort_order ASC, id DESC").all();
  res.json({ testimonials });
}));
adminRouter.post("/testimonials", requirePermission("cms.manage"), asyncHandler(async (req, res) => {
  const b = req.body || {};
  const name = cleanString(b.customer_name, 120);
  const quote = cleanString(b.quote_text, 1e3);
  if (!name || !quote) {
    res.status(400).json({ error: "Customer name and quote are required." });
    return;
  }
  const r = await getDb().prepare(
    "INSERT INTO testimonials (customer_name, company_name, country, quote_text, rating, is_sample, is_published) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(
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
adminRouter.delete("/testimonials/:id", requirePermission("cms.manage"), asyncHandler(async (req, res) => {
  await getDb().prepare("DELETE FROM testimonials WHERE id = ?").run(Number(req.params.id));
  res.json({ ok: true });
}));
adminRouter.get("/newsletter", requirePermission("newsletter.manage"), asyncHandler(async (req, res) => {
  const q = cleanString(req.query.q, 120).toLowerCase();
  const db = getDb();
  const rows = q ? await db.prepare("SELECT * FROM newsletter_subscribers WHERE LOWER(email) LIKE ? OR LOWER(company) LIKE ? ORDER BY subscribed_at DESC").all(`%${q}%`, `%${q}%`) : await db.prepare("SELECT * FROM newsletter_subscribers ORDER BY subscribed_at DESC").all();
  res.json({ subscribers: rows });
}));
adminRouter.patch("/newsletter/:id", requirePermission("newsletter.manage"), asyncHandler(async (req, res) => {
  const status = req.body?.status === "unsubscribed" ? "unsubscribed" : "subscribed";
  await getDb().prepare("UPDATE newsletter_subscribers SET status = ?, unsubscribed_at = CASE WHEN ? = 'unsubscribed' THEN datetime('now') ELSE NULL END WHERE id = ?").run(status, status, Number(req.params.id));
  res.json({ ok: true });
}));
adminRouter.get("/newsletter/export/csv", requirePermission("newsletter.manage"), asyncHandler(async (_req, res) => {
  const rows = await getDb().prepare("SELECT * FROM newsletter_subscribers ORDER BY subscribed_at DESC").all();
  const csv = buildCsv(
    ["Email", "Name", "Company", "Status", "Source Page", "Subscribed At"],
    rows.map((r) => [r.email, r.name, r.company, r.status, r.source_page, r.subscribed_at])
  );
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="theraya-subscribers.csv"');
  res.send(csv);
}));
adminRouter.get("/cms/overview", requirePermission("cms.manage"), asyncHandler(async (_req, res) => {
  const db = getDb();
  const draftSections = await db.prepare("SELECT * FROM page_sections WHERE page_slug = 'home' AND is_draft = 1 ORDER BY sort_order ASC").all();
  const publishedSections = await db.prepare("SELECT * FROM page_sections WHERE page_slug = 'home' AND is_draft = 0 ORDER BY sort_order ASC").all();
  const pages = await db.prepare("SELECT * FROM page_content ORDER BY page_slug ASC").all();
  const navigation = await db.prepare("SELECT * FROM navigation_menus ORDER BY sort_order ASC").all();
  const draftDesign = await db.prepare("SELECT settings_json FROM design_settings WHERE mode = 'draft' ORDER BY id DESC LIMIT 1").get();
  const publishedDesign = await db.prepare("SELECT settings_json FROM design_settings WHERE mode = 'published' ORDER BY id DESC LIMIT 1").get();
  const revisions = await db.prepare("SELECT id, entity_type, summary, created_at FROM revision_history ORDER BY created_at DESC LIMIT 15").all();
  res.json({
    draftSections,
    publishedSections,
    pages,
    navigation,
    draftDesign: draftDesign ? JSON.parse(draftDesign.settings_json) : {},
    publishedDesign: publishedDesign ? JSON.parse(publishedDesign.settings_json) : {},
    revisions
  });
}));
adminRouter.put("/cms/sections", requirePermission("cms.manage"), asyncHandler(async (req, res) => {
  const sections = Array.isArray(req.body?.sections) ? req.body.sections : [];
  const publish = Boolean(req.body?.publish);
  const db = getDb();
  await db.prepare("DELETE FROM page_sections WHERE page_slug = 'home' AND is_draft = 1").run();
  for (const [idx, s] of sections.entries()) {
    await db.prepare(
      `INSERT INTO page_sections (page_slug, section_key, section_type, title, subtitle, content_json, layout_variant, sort_order, is_enabled, is_draft)
       VALUES ('home', ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    ).run(
      cleanString(s.section_key, 80) || `custom_${idx}`,
      cleanString(s.section_type, 60) || "custom_banner",
      cleanString(s.title, 200),
      cleanString(s.subtitle, 240),
      typeof s.content_json === "string" ? s.content_json : JSON.stringify(s.content || {}),
      cleanString(s.layout_variant, 40) || "default",
      idx + 1,
      s.is_enabled === false || s.is_enabled === 0 ? 0 : 1
    );
  }
  if (publish) {
    const prev = await db.prepare("SELECT * FROM page_sections WHERE page_slug = 'home' AND is_draft = 0 ORDER BY sort_order ASC").all();
    await db.prepare("INSERT INTO revision_history (entity_type, entity_id, snapshot_json, summary, created_by) VALUES (?, ?, ?, ?, ?)").run(
      "home_sections",
      "home",
      JSON.stringify(prev),
      "Published homepage layout & content",
      req.authUser.id
    );
    await db.prepare("DELETE FROM page_sections WHERE page_slug = 'home' AND is_draft = 0").run();
    for (const [idx, s] of sections.entries()) {
      await db.prepare(
        `INSERT INTO page_sections (page_slug, section_key, section_type, title, subtitle, content_json, layout_variant, sort_order, is_enabled, is_draft)
         VALUES ('home', ?, ?, ?, ?, ?, ?, ?, ?, 0)`
      ).run(
        cleanString(s.section_key, 80) || `custom_${idx}`,
        cleanString(s.section_type, 60) || "custom_banner",
        cleanString(s.title, 200),
        cleanString(s.subtitle, 240),
        typeof s.content_json === "string" ? s.content_json : JSON.stringify(s.content || {}),
        cleanString(s.layout_variant, 40) || "default",
        idx + 1,
        s.is_enabled === false || s.is_enabled === 0 ? 0 : 1
      );
    }
  }
  await logActivity({
    userId: req.authUser.id,
    userEmail: req.authUser.email,
    action: publish ? "Homepage Sections Published" : "Homepage Sections Draft Saved",
    entityType: "page_sections"
  });
  res.json({ ok: true });
}));
adminRouter.put("/cms/design", requirePermission("design.manage"), asyncHandler(async (req, res) => {
  const tokens = req.body?.tokens || {};
  const publish = Boolean(req.body?.publish);
  const db = getDb();
  const json = JSON.stringify(tokens);
  await db.prepare("UPDATE design_settings SET settings_json = ?, updated_by = ?, updated_at = datetime('now') WHERE mode = 'draft'").run(
    json,
    req.authUser.id
  );
  if (publish) {
    const prev = await db.prepare("SELECT settings_json FROM design_settings WHERE mode = 'published' ORDER BY id DESC LIMIT 1").get();
    if (prev) {
      await db.prepare("INSERT INTO revision_history (entity_type, entity_id, snapshot_json, summary, created_by) VALUES (?, ?, ?, ?, ?)").run(
        "design_settings",
        "theme",
        prev.settings_json,
        "Published design customizer theme tokens",
        req.authUser.id
      );
    }
    await db.prepare("UPDATE design_settings SET settings_json = ?, updated_by = ?, updated_at = datetime('now') WHERE mode = 'published'").run(
      json,
      req.authUser.id
    );
  }
  await logActivity({
    userId: req.authUser.id,
    userEmail: req.authUser.email,
    action: publish ? "Theme Design Published" : "Theme Design Draft Saved",
    entityType: "design_settings"
  });
  res.json({ ok: true });
}));
adminRouter.post("/cms/restore/:revisionId", requirePermission("design.manage"), asyncHandler(async (req, res) => {
  const db = getDb();
  const rev = await db.prepare("SELECT * FROM revision_history WHERE id = ?").get(Number(req.params.revisionId));
  if (!rev) {
    res.status(404).json({ error: "Revision not found." });
    return;
  }
  if (rev.entity_type === "design_settings") {
    await db.prepare("UPDATE design_settings SET settings_json = ?, updated_by = ?, updated_at = datetime('now') WHERE mode IN ('draft','published')").run(
      rev.snapshot_json,
      req.authUser.id
    );
  } else if (rev.entity_type === "home_sections") {
    const sections = JSON.parse(rev.snapshot_json);
    for (const draftFlag of [0, 1]) {
      await db.prepare("DELETE FROM page_sections WHERE page_slug = 'home' AND is_draft = ?").run(draftFlag);
      for (const [idx, s] of sections.entries()) {
        await db.prepare(
          `INSERT INTO page_sections (page_slug, section_key, section_type, title, subtitle, content_json, layout_variant, sort_order, is_enabled, is_draft)
           VALUES ('home', ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          String(s.section_key || `section_${idx}`),
          String(s.section_type || "custom_banner"),
          String(s.title || ""),
          String(s.subtitle || ""),
          String(s.content_json || "{}"),
          String(s.layout_variant || "default"),
          idx + 1,
          Number(s.is_enabled ?? 1),
          draftFlag
        );
      }
    }
  }
  await logActivity({ userId: req.authUser.id, userEmail: req.authUser.email, action: "Revision Restored", entityType: rev.entity_type, entityId: req.params.revisionId });
  res.json({ ok: true });
}));
adminRouter.put("/cms/pages/:slug", requirePermission("cms.manage"), asyncHandler(async (req, res) => {
  const slug = cleanString(req.params.slug, 100);
  if (!slug) {
    res.status(400).json({ error: "Page slug is required." });
    return;
  }
  const b = req.body || {};
  const pageTitle = cleanString(b.page_title, 160) || slug;
  let contentJsonStr = "{}";
  if (typeof b.content_json === "string") {
    try {
      JSON.parse(b.content_json);
      contentJsonStr = b.content_json;
    } catch {
      res.status(400).json({ error: "Content JSON must be valid JSON." });
      return;
    }
  } else {
    contentJsonStr = JSON.stringify(b.content || {});
  }
  const db = getDb();
  const existing = await db.prepare("SELECT id FROM page_content WHERE page_slug = ?").get(slug);
  if (existing) {
    await db.prepare(
      `UPDATE page_content SET page_title = ?, seo_title = ?, seo_description = ?, og_image = ?, content_json = ?, updated_at = datetime('now')
         WHERE page_slug = ?`
    ).run(
      pageTitle,
      cleanString(b.seo_title, 180),
      cleanString(b.seo_description, 320),
      cleanString(b.og_image, 300),
      contentJsonStr,
      slug
    );
  } else {
    await db.prepare(
      `INSERT INTO page_content (page_slug, page_title, seo_title, seo_description, og_image, content_json)
         VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      slug,
      pageTitle,
      cleanString(b.seo_title, 180),
      cleanString(b.seo_description, 320),
      cleanString(b.og_image, 300),
      contentJsonStr
    );
  }
  await logActivity({ userId: req.authUser.id, userEmail: req.authUser.email, action: "CMS Page Updated", entityType: "page_content", entityId: slug });
  res.json({ ok: true });
}));
adminRouter.put("/cms/navigation", requirePermission("cms.manage"), asyncHandler(async (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  const db = getDb();
  await db.prepare("DELETE FROM navigation_menus WHERE location = 'header'").run();
  for (const [idx, it] of items.entries()) {
    if (it.label && it.url && isSafeHttpOrRelativeUrl(it.url)) {
      await db.prepare("INSERT INTO navigation_menus (location, label, url, sort_order, is_active) VALUES (?, ?, ?, ?, ?)").run(
        "header",
        cleanString(it.label, 60),
        cleanString(it.url, 200),
        idx + 1,
        it.is_active === false || it.is_active === 0 ? 0 : 1
      );
    }
  }
  res.json({ ok: true });
}));
async function readMaskedAdminSettings(db) {
  const rows = await db.prepare("SELECT setting_key, setting_value, setting_group, is_secret FROM website_settings").all();
  const settings = {};
  for (const r of rows) {
    settings[r.setting_key] = r.is_secret ? r.setting_value ? "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022" : "" : r.setting_value;
  }
  return settings;
}
adminRouter.get("/settings", requirePermission("settings.manage"), asyncHandler(async (_req, res) => {
  const settings = await readMaskedAdminSettings(getDb());
  res.json({ settings });
}));
adminRouter.put("/settings", requirePermission("settings.manage"), asyncHandler(async (req, res) => {
  const incoming = req.body?.settings;
  if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) {
    res.status(400).json({ error: "Invalid settings payload." });
    return;
  }
  const db = getDb();
  let updatedKeys = 0;
  for (const [rawKey, rawVal] of Object.entries(incoming)) {
    const key = cleanString(rawKey, 80);
    if (!key) continue;
    const val = String(rawVal ?? "").trim();
    if (key === "smtp_pass" && (val === "" || val === "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022")) continue;
    await db.prepare(
      `INSERT INTO website_settings (setting_key, setting_value, updated_at) VALUES (?, ?, datetime('now'))
       ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = datetime('now')`
    ).run(key, val.slice(0, 4e3));
    updatedKeys += 1;
  }
  await logActivity({
    userId: req.authUser.id,
    userEmail: req.authUser.email,
    action: "Website Settings Updated",
    entityType: "settings",
    details: `${updatedKeys} settings saved`
  });
  const settings = await readMaskedAdminSettings(db);
  res.json({ ok: true, settings });
}));
adminRouter.get("/users", requirePermission("users.manage"), asyncHandler(async (_req, res) => {
  const db = getDb();
  const users = await db.prepare(
    `SELECT u.id, u.full_name, u.email, u.is_active, u.last_login_at, u.created_at, r.id as role_id, r.name as role_name, r.slug as role_slug
       FROM admin_users u JOIN roles r ON r.id = u.role_id ORDER BY u.id ASC`
  ).all();
  const roles = await db.prepare("SELECT * FROM roles ORDER BY id ASC").all();
  const permissions = await db.prepare("SELECT * FROM permissions ORDER BY module, id").all();
  const rolePermissions = await db.prepare("SELECT * FROM role_permissions").all();
  res.json({ users, roles, permissions, rolePermissions });
}));
adminRouter.post("/users", requirePermission("users.manage"), asyncHandler(async (req, res) => {
  const b = req.body || {};
  const fullName = cleanString(b.full_name, 120);
  const email = cleanString(b.email, 160).toLowerCase();
  const password = String(b.password || "");
  const roleId = Number(b.role_id);
  if (!fullName || !isValidEmail(email) || !roleId) {
    res.status(400).json({ error: "Name, valid email, and role are required." });
    return;
  }
  const pwErr = validatePasswordStrength(password);
  if (pwErr) {
    res.status(400).json({ error: pwErr });
    return;
  }
  const db = getDb();
  try {
    const r = await db.prepare("INSERT INTO admin_users (full_name, email, password_hash, role_id, is_active) VALUES (?, ?, ?, ?, 1)").run(fullName, email, hashPassword(password), roleId);
    await logActivity({ userId: req.authUser.id, userEmail: req.authUser.email, action: "Admin User Created", entityType: "admin_user", entityId: Number(r.lastInsertRowid), details: email });
    res.status(201).json({ id: Number(r.lastInsertRowid) });
  } catch {
    res.status(409).json({ error: "An account with that email already exists." });
  }
}));
adminRouter.patch("/users/:id", requirePermission("users.manage"), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  const db = getDb();
  if (id === req.authUser.id && b.is_active === false) {
    res.status(400).json({ error: "You cannot deactivate your own active session." });
    return;
  }
  await db.prepare("UPDATE admin_users SET role_id = ?, is_active = ?, updated_at = datetime('now') WHERE id = ?").run(
    Number(b.role_id),
    b.is_active ? 1 : 0,
    id
  );
  res.json({ ok: true });
}));
adminRouter.get("/security/logs", requirePermission("security.manage"), asyncHandler(async (_req, res) => {
  const db = getDb();
  const logs = await db.prepare("SELECT * FROM activity_logs ORDER BY created_at DESC, id DESC LIMIT 100").all();
  res.json({ logs, installLocked: isInstallLocked() });
}));
adminRouter.get("/security/backup", requirePermission("security.manage"), asyncHandler(async (req, res) => {
  const db = getDb();
  const tables = [
    "product_categories",
    "products",
    "product_images",
    "product_specifications",
    "product_documents",
    "inquiries",
    "inquiry_notes",
    "quotations",
    "quotation_items",
    "blog_categories",
    "blog_posts",
    "testimonials",
    "certifications",
    "export_destinations",
    "packaging_options",
    "newsletter_subscribers",
    "website_settings",
    "navigation_menus",
    "page_content",
    "page_sections",
    "design_settings"
  ];
  const snapshot = {};
  for (const t of tables) {
    if (t === "website_settings") {
      snapshot[t] = await db.prepare("SELECT setting_key, setting_value, setting_group, is_secret FROM website_settings WHERE is_secret = 0").all();
    } else {
      snapshot[t] = await db.prepare(`SELECT * FROM ${t}`).all();
    }
  }
  await logActivity({ userId: req.authUser.id, userEmail: req.authUser.email, action: "Full Database Backup Exported", entityType: "system" });
  res.setHeader("Content-Disposition", `attachment; filename="theraya-backup-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json"`);
  res.json({ exportedAt: (/* @__PURE__ */ new Date()).toISOString(), version: "1.0", data: snapshot });
}));
adminRouter.post("/security/restore", requirePermission("security.manage"), asyncHandler(async (req, res) => {
  const data = req.body?.data;
  if (!data || typeof data !== "object") {
    res.status(400).json({ error: "Invalid backup payload." });
    return;
  }
  const db = getDb();
  if (Array.isArray(data.website_settings)) {
    for (const s of data.website_settings) {
      if (s.setting_key && !s.is_secret) {
        await db.prepare(
          "INSERT INTO website_settings (setting_key, setting_value, setting_group) VALUES (?, ?, ?) ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value"
        ).run(s.setting_key, s.setting_value, s.setting_group || "general");
      }
    }
  }
  await logActivity({ userId: req.authUser.id, userEmail: req.authUser.email, action: "Settings Restored From Backup", entityType: "system" });
  res.json({ ok: true, message: "Backup configuration restored." });
}));

// server.ts
async function startServer() {
  let startupDbError = null;
  let dbDialect = "unknown";
  try {
    ensureAppDirectories();
    dbDialect = getDb().dialect;
    await runMigrations();
    await seedInitialData();
    checkpointDb();
  } catch (err) {
    startupDbError = err instanceof Error ? err.message : String(err);
    console.error("[THE RAYA] Startup database error:", startupDbError);
  }
  const app = express();
  const PORT = Number(process.env.PORT) || 3e3;
  const { UPLOADS_DIR: UPLOADS_DIR2 } = getPaths();
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "5mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(
    "/uploads",
    (_req, res, next) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      next();
    },
    express.static(UPLOADS_DIR2)
  );
  app.get("/robots.txt", (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get("host")}`;
    res.type("text/plain").send(
      `User-agent: *
Allow: /
Disallow: /admin
Disallow: /install
Disallow: /api/
Sitemap: ${baseUrl}/sitemap.xml
`
    );
  });
  app.get("/sitemap.xml", asyncHandler(async (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
    const db = getDb();
    const staticPaths = [
      "/",
      "/about",
      "/products",
      "/why-pink-salt",
      "/export",
      "/packaging",
      "/quality",
      "/resources",
      "/contact",
      "/quote",
      "/faq",
      "/shipping-delivery",
      "/privacy-policy",
      "/terms-and-conditions",
      "/cookie-policy"
    ];
    const products = await db.prepare("SELECT slug, updated_at FROM products WHERE is_published = 1").all();
    const posts = await db.prepare("SELECT slug, updated_at FROM blog_posts WHERE status = 'published'").all();
    const urls = [
      ...staticPaths.map((p) => `<url><loc>${baseUrl}${p}</loc><changefreq>weekly</changefreq></url>`),
      ...products.map(
        (p) => `<url><loc>${baseUrl}/products/${p.slug}</loc><lastmod>${String(p.updated_at || "").slice(0, 10)}</lastmod></url>`
      ),
      ...posts.map(
        (b) => `<url><loc>${baseUrl}/resources/${b.slug}</loc><lastmod>${String(b.updated_at || "").slice(0, 10)}</lastmod></url>`
      )
    ].join("\n  ");
    res.type("application/xml").send(
      `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  ${urls}
</urlset>`
    );
  }));
  app.get("/api/health", (_req, res) => {
    if (startupDbError) {
      res.status(503).json({ ok: false, dbDialect, nodeVersion: process.version, error: startupDbError });
      return;
    }
    res.json({ ok: true, dbDialect, nodeVersion: process.version });
  });
  app.use("/api", (req, res, next) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    if (req.method !== "GET" && req.method !== "HEAD" && req.method !== "OPTIONS") {
      res.on("finish", () => {
        if (res.statusCode < 500) {
          checkpointDb();
        }
      });
    }
    if (startupDbError && req.path !== "/health") {
      res.status(503).json({ error: startupDbError });
      return;
    }
    next();
  });
  app.use("/api/public", publicRouter);
  app.use("/api/install", installRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found." });
  });
  app.use((err, req, res, _next) => {
    const message = err instanceof Error ? err.message : "Internal server error.";
    console.error("[THE RAYA] Request error:", req.method, req.originalUrl, message);
    if (res.headersSent) return;
    res.status(500).json({ error: req.path.startsWith("/api") ? message : "Unexpected server error." });
  });
  const distCandidates = [
    path3.resolve(process.cwd(), "dist"),
    path3.resolve(import.meta.dirname, "dist"),
    path3.resolve(import.meta.dirname, "..", "dist")
  ];
  const distDir = distCandidates.find((dir) => fs4.existsSync(path3.join(dir, "index.html"))) || distCandidates[0];
  const distIndex = path3.join(distDir, "index.html");
  const entryScript = process.argv[1] || "";
  const isCompiledServerJs = path3.basename(entryScript).endsWith(".js");
  const useProdStatic = process.env.NODE_ENV === "production" || isCompiledServerJs && fs4.existsSync(distIndex);
  if (!useProdStatic) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      if (fs4.existsSync(distIndex)) {
        res.sendFile(distIndex);
      } else {
        res.status(500).send("Production build not found. Run npm run build first.");
      }
    });
  }
  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`THE RAYA server listening on http://localhost:${PORT} (DB: ${dbDialect})`);
  });
  const gracefulShutdown = (signal) => {
    console.log(`[THE RAYA] Received ${signal}, flushing database and shutting down...`);
    server.close(() => {
      void closeDb().finally(() => process.exit(0));
    });
    setTimeout(() => {
      void closeDb().finally(() => process.exit(0));
    }, 3e3).unref();
  };
  process.on("SIGINT", () => gracefulShutdown("SIGINT"));
  process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
