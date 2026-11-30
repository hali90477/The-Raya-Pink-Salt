import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { DatabaseSync as DatabaseSyncType } from 'node:sqlite';
import mysql, { type Pool, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';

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
const DEFAULT_DB_PATH = path.join(DATA_DIR, 'theraya.db');
const INSTALL_LOCK_PATH = path.join(DATA_DIR, '.install.lock');

function getDbPath(): string {
  return process.env.SQLITE_DB_PATH ? path.resolve(process.env.SQLITE_DB_PATH) : DEFAULT_DB_PATH;
}

export interface RunResult {
  lastInsertRowid: number;
  changes: number;
}

export interface PreparedStatement {
  get<T = Record<string, unknown>>(...params: unknown[]): Promise<T | undefined>;
  all<T = Record<string, unknown>>(...params: unknown[]): Promise<T[]>;
  run(...params: unknown[]): Promise<RunResult>;
}

export interface DbClient {
  readonly dialect: 'mysql' | 'sqlite';
  prepare(sql: string): PreparedStatement;
  exec(sql: string): Promise<void>;
}

interface MysqlConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  ssl: boolean;
}

function getMysqlConfig(): MysqlConfig | null {
  const dbUrl = (process.env.DATABASE_URL || '').trim();
  if (dbUrl && /^mysql2?:\/\//i.test(dbUrl)) {
    try {
      const parsed = new URL(dbUrl);
      const database = parsed.pathname.replace(/^\//, '');
      if (parsed.hostname && database && parsed.username) {
        return {
          host: parsed.hostname,
          port: Number(parsed.port) || 3306,
          database,
          user: decodeURIComponent(parsed.username),
          password: decodeURIComponent(parsed.password || ''),
          ssl: process.env.DB_SSL === 'true' || parsed.searchParams.get('ssl') === 'true',
        };
      }
    } catch {
      // Fall back to discrete DB_* variables
    }
  }

  const host = (process.env.DB_HOST || process.env.MYSQL_HOST || '').trim();
  const database = (process.env.DB_NAME || process.env.DB_DATABASE || process.env.MYSQL_DATABASE || '').trim();
  const user = (process.env.DB_USER || process.env.DB_USERNAME || process.env.MYSQL_USER || '').trim();
  const password = process.env.DB_PASSWORD ?? process.env.DB_PASS ?? process.env.MYSQL_PASSWORD ?? '';
  const port = Number(process.env.DB_PORT || process.env.MYSQL_PORT || 3306);

  if (!host || !database || !user) return null;
  return {
    host,
    port: Number.isFinite(port) && port > 0 ? port : 3306,
    database,
    user,
    password,
    ssl: process.env.DB_SSL === 'true',
  };
}

function translateSqlForMysql(sql: string): string {
  return sql
    .replace(/\bINSERT\s+OR\s+IGNORE\s+INTO\b/gi, 'INSERT IGNORE INTO')
    .replace(/\bdatetime\s*\(\s*'now'\s*\)/gi, 'UTC_TIMESTAMP()')
    .replace(/\bsqlite_version\s*\(\s*\)/gi, 'VERSION()')
    .replace(
      /ON\s+CONFLICT\s*\(\s*setting_key\s*\)\s*DO\s+UPDATE\s+SET\s+setting_value\s*=\s*excluded\.setting_value\s*,\s*updated_at\s*=\s*(?:UTC_TIMESTAMP\(\)|datetime\s*\(\s*'now'\s*\))/gi,
      'ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = UTC_TIMESTAMP()'
    )
    .replace(
      /ON\s+CONFLICT\s*\(\s*setting_key\s*\)\s*DO\s+UPDATE\s+SET\s+setting_value\s*=\s*excluded\.setting_value/gi,
      'ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)'
    );
}

let dbInstance: DbClient | null = null;
let mysqlPool: Pool | null = null;
let sqliteRawDb: DatabaseSyncType | null = null;

function createMysqlClient(pool: Pool): DbClient {
  return {
    dialect: 'mysql',
    prepare(sql: string): PreparedStatement {
      const translated = translateSqlForMysql(sql);
      return {
        async get<T = Record<string, unknown>>(...params: unknown[]): Promise<T | undefined> {
          const [rows] = await pool.query<RowDataPacket[]>(translated, params);
          return rows[0] as T | undefined;
        },
        async all<T = Record<string, unknown>>(...params: unknown[]): Promise<T[]> {
          const [rows] = await pool.query<RowDataPacket[]>(translated, params);
          return rows as T[];
        },
        async run(...params: unknown[]): Promise<RunResult> {
          const [res] = await pool.query<ResultSetHeader>(translated, params);
          return {
            lastInsertRowid: Number(res.insertId || 0),
            changes: Number(res.affectedRows || 0),
          };
        },
      };
    },
    async exec(sql: string): Promise<void> {
      const statements = sql
        .split(/;\s*(?:\r?\n|$)/)
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && !s.startsWith('--'));
      for (const stmt of statements) {
        await pool.query(stmt);
      }
    },
  };
}

function createSqliteClient(rawDb: DatabaseSyncType): DbClient {
  return {
    dialect: 'sqlite',
    prepare(sql: string): PreparedStatement {
      const stmt = rawDb.prepare(sql);
      return {
        async get<T = Record<string, unknown>>(...params: unknown[]): Promise<T | undefined> {
          return stmt.get(...(params as never[])) as T | undefined;
        },
        async all<T = Record<string, unknown>>(...params: unknown[]): Promise<T[]> {
          return stmt.all(...(params as never[])) as T[];
        },
        async run(...params: unknown[]): Promise<RunResult> {
          const res = stmt.run(...(params as never[]));
          return {
            lastInsertRowid: Number(res.lastInsertRowid || 0),
            changes: Number(res.changes || 0),
          };
        },
      };
    },
    async exec(sql: string): Promise<void> {
      rawDb.exec(sql);
    },
  };
}

export function ensureAppDirectories(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.mkdirSync(path.join(UPLOADS_DIR, 'products'), { recursive: true });
  fs.mkdirSync(path.join(UPLOADS_DIR, 'certificates'), { recursive: true });
  fs.mkdirSync(path.join(UPLOADS_DIR, 'blog'), { recursive: true });
  fs.mkdirSync(path.join(UPLOADS_DIR, 'general'), { recursive: true });
}

export function getDb(): DbClient {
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
        charset: 'utf8mb4',
        dateStrings: true,
        waitForConnections: true,
        connectionLimit: 10,
        connectTimeout: 10000,
        ssl: mysqlCfg.ssl ? { rejectUnauthorized: true } : undefined,
      });
      dbInstance = createMysqlClient(mysqlPool);
      return dbInstance;
    }

    let DatabaseSync: typeof DatabaseSyncType;
    try {
      ({ DatabaseSync } = require('node:sqlite') as { DatabaseSync: typeof DatabaseSyncType });
    } catch (err) {
      throw new Error(
        `No Hostinger MySQL credentials found (DB_HOST/DB_NAME/DB_USER) and node:sqlite is unavailable on Node ${process.version}. Add Hostinger MySQL credentials in Environment Variables or use Node 24. Original error: ${
          err instanceof Error ? err.message : String(err)
        }`
      );
    }
    const dbPath = getDbPath();
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const rawDb = new DatabaseSync(dbPath);
    rawDb.exec('PRAGMA foreign_keys = ON;');
    rawDb.exec('PRAGMA busy_timeout = 5000;');
    rawDb.exec('PRAGMA journal_mode = WAL;');
    rawDb.exec('PRAGMA synchronous = NORMAL;');
    rawDb.exec('PRAGMA wal_autocheckpoint = 100;');
    sqliteRawDb = rawDb;
    dbInstance = createSqliteClient(rawDb);
  }
  return dbInstance;
}

export function checkpointDb(): void {
  if (!sqliteRawDb) return;
  try {
    sqliteRawDb.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch {
    // busy_timeout handles lock contention; non-fatal if another query is mid-read
  }
}

export async function closeDb(): Promise<void> {
  if (sqliteRawDb) {
    try {
      sqliteRawDb.exec('PRAGMA wal_checkpoint(TRUNCATE);');
      sqliteRawDb.close();
    } catch {
      // ignore close errors
    }
    sqliteRawDb = null;
  }
  if (mysqlPool) {
    try {
      await mysqlPool.end();
    } catch {
      // ignore pool shutdown errors
    }
    mysqlPool = null;
  }
  dbInstance = null;
}

export async function testMysqlConnection(cfg: {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
}): Promise<{ ok: boolean; version?: string; error?: string }> {
  try {
    const conn = await mysql.createConnection({
      host: cfg.host,
      port: cfg.port,
      database: cfg.database,
      user: cfg.user,
      password: cfg.password,
      connectTimeout: 6000,
    });
    const [rows] = await conn.query<RowDataPacket[]>('SELECT VERSION() as v');
    await conn.end();
    return { ok: true, version: String(rows[0]?.v || 'MySQL') };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'MySQL connection failed.' };
  }
}

export async function runMigrations(): Promise<string[]> {
  const db = getDb();

  if (db.dialect === 'mysql') {
    await db.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id INT AUTO_INCREMENT PRIMARY KEY,
        version VARCHAR(64) NOT NULL UNIQUE,
        applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    const appliedRows = await db.prepare('SELECT version FROM schema_migrations').all<{ version: string }>();
    const applied = new Set(appliedRows.map((r) => r.version));
    const mysqlSchemaPath = path.join(MIGRATIONS_DIR, '001_mysql.sql');
    if (!applied.has('001_mysql.sql') && fs.existsSync(mysqlSchemaPath)) {
      const sql = fs.readFileSync(mysqlSchemaPath, 'utf8');
      await db.exec(sql);
      await db.prepare('INSERT IGNORE INTO schema_migrations (version) VALUES (?)').run('001_mysql.sql');
      return ['001_mysql.sql'];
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

  const files = fs.existsSync(MIGRATIONS_DIR)
    ? fs
        .readdirSync(MIGRATIONS_DIR)
        .filter((f) => f.endsWith('.sql') && !f.includes('mysql'))
        .sort()
    : [];

  const appliedRows = await db.prepare('SELECT version FROM schema_migrations').all<{ version: string }>();
  const applied = new Set(appliedRows.map((r) => r.version));
  const newlyApplied: string[] = [];

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    await db.exec(sql);
    await db.prepare('INSERT INTO schema_migrations (version) VALUES (?)').run(file);
    newlyApplied.push(file);
  }

  checkpointDb();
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
    DB_PATH: getDbPath(),
    INSTALL_LOCK_PATH,
  };
}
