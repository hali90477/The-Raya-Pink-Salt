import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { DatabaseSync as DatabaseSyncType } from 'node:sqlite';

const require = createRequire(import.meta.url);

const appRootCandidates = [
  process.cwd(),
  import.meta.dirname,
  path.resolve(import.meta.dirname, '..'),
];
const APP_ROOT =
  appRootCandidates.find((dir) => fs.existsSync(path.join(dir, 'server', 'migrations'))) || process.cwd();

const DATA_DIR = path.resolve(APP_ROOT, 'data');
const UPLOADS_DIR = path.resolve(APP_ROOT, 'uploads');
const MIGRATIONS_DIR = path.resolve(APP_ROOT, 'server', 'migrations');
const DB_PATH = path.join(DATA_DIR, 'theraya.db');
const INSTALL_LOCK_PATH = path.join(DATA_DIR, '.install.lock');

let dbInstance: DatabaseSyncType | null = null;

export function ensureAppDirectories(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.mkdirSync(path.join(UPLOADS_DIR, 'products'), { recursive: true });
  fs.mkdirSync(path.join(UPLOADS_DIR, 'certificates'), { recursive: true });
  fs.mkdirSync(path.join(UPLOADS_DIR, 'blog'), { recursive: true });
  fs.mkdirSync(path.join(UPLOADS_DIR, 'general'), { recursive: true });
}

export function getDb(): DatabaseSyncType {
  if (!dbInstance) {
    ensureAppDirectories();
    let DatabaseSync: typeof DatabaseSyncType;
    try {
      ({ DatabaseSync } = require('node:sqlite') as { DatabaseSync: typeof DatabaseSyncType });
    } catch (err) {
      throw new Error(
        `node:sqlite is unavailable on Node ${process.version}. In Hostinger, select Node.js 24 (or add NODE_OPTIONS=--experimental-sqlite). Original error: ${
          err instanceof Error ? err.message : String(err)
        }`
      );
    }
    dbInstance = new DatabaseSync(DB_PATH);
    dbInstance.exec('PRAGMA foreign_keys = ON;');
    dbInstance.exec('PRAGMA journal_mode = WAL;');
  }
  return dbInstance;
}

export function runMigrations(): string[] {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      version TEXT NOT NULL UNIQUE,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const files = fs.existsSync(MIGRATIONS_DIR)
    ? fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort()
    : [];

  const appliedRows = db.prepare('SELECT version FROM schema_migrations').all() as { version: string }[];
  const applied = new Set(appliedRows.map((r) => r.version));
  const newlyApplied: string[] = [];

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    db.exec(sql);
    db.prepare('INSERT INTO schema_migrations (version) VALUES (?)').run(file);
    newlyApplied.push(file);
  }

  return newlyApplied;
}

export function isInstallLocked(): boolean {
  return fs.existsSync(INSTALL_LOCK_PATH);
}

export function writeInstallLock(payload: Record<string, unknown>): void {
  ensureAppDirectories();
  fs.writeFileSync(
    INSTALL_LOCK_PATH,
    JSON.stringify({ ...payload, lockedAt: new Date().toISOString() }, null, 2),
    { mode: 0o600 }
  );
}

export function removeInstallLock(): void {
  if (fs.existsSync(INSTALL_LOCK_PATH)) {
    fs.unlinkSync(INSTALL_LOCK_PATH);
  }
}

export function getPaths() {
  return {
    DATA_DIR,
    UPLOADS_DIR,
    MIGRATIONS_DIR,
    DB_PATH,
    INSTALL_LOCK_PATH,
  };
}
