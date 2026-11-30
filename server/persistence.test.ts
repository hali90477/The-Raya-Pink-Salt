import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Request } from 'express';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'theraya-db-test-'));
const testDbPath = path.join(tmpDir, 'theraya.db');
process.env.SQLITE_DB_PATH = testDbPath;

import { checkpointDb, closeDb, getDb, runMigrations } from './db.ts';
import { seedInitialData } from './seed.ts';
import { extractSessionToken, parseCookies, SESSION_COOKIE_NAME } from './auth.ts';
import { ensureUniqueSlug } from './routes/admin.ts';

test.after(async () => {
  await closeDb();
  fs.rmSync(tmpDir, { recursive: true, force: true });
  delete process.env.SQLITE_DB_PATH;
});

test('SQLite WAL checkpointing flushes website_settings updates permanently across close & reopen', async () => {
  await runMigrations();
  await seedInitialData();
  checkpointDb();

  const db1 = getDb();
  const newAddress = 'Suite 88, Export Processing Zone, Khewra / Islamabad, Pakistan';
  await db1
    .prepare(
      `INSERT INTO website_settings (setting_key, setting_value, updated_at)
       VALUES (?, ?, datetime('now'))
       ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = datetime('now')`
    )
    .run('business_address', newAddress);
  checkpointDb();

  // Close DB cleanly and verify WAL data was flushed into the main .db file
  await closeDb();
  assert.ok(fs.existsSync(testDbPath), 'SQLite database file must exist on disk');
  assert.ok(fs.statSync(testDbPath).size > 4096, 'SQLite main DB file should hold flushed tables & rows');

  // Reopen DB pointing to the exact same path and verify persistence
  const db2 = getDb();
  const row = await db2
    .prepare('SELECT setting_value FROM website_settings WHERE setting_key = ?')
    .get<{ setting_value: string }>('business_address');
  assert.equal(row?.setting_value, newAddress);
});

test('ensureUniqueSlug deduplicates colliding slugs across products, categories, and blog_posts', async () => {
  const db = getDb();
  const existingProduct = await db.prepare('SELECT id, slug FROM products LIMIT 1').get<{ id: number; slug: string }>();
  assert.ok(existingProduct?.slug, 'Seeded products should exist');

  const uniqueForNew = await ensureUniqueSlug(db, 'products', existingProduct.slug);
  assert.notEqual(uniqueForNew, existingProduct.slug);
  assert.equal(uniqueForNew, `${existingProduct.slug}-2`);

  // Updating the same item with its own slug should keep the existing slug
  const keptForSame = await ensureUniqueSlug(db, 'products', existingProduct.slug, existingProduct.id);
  assert.equal(keptForSame, existingProduct.slug);
});

test('parseCookies and extractSessionToken ignore cookie-session placeholder and read HttpOnly cookie', () => {
  const parsed = parseCookies(`foo=bar; ${SESSION_COOKIE_NAME}=abc%2B123; theme=dark`);
  assert.equal(parsed.foo, 'bar');
  assert.equal(parsed[SESSION_COOKIE_NAME], 'abc+123');

  const reqWithPlaceholder = {
    headers: {
      authorization: 'Bearer cookie-session',
      cookie: `${SESSION_COOKIE_NAME}=real-cookie-token-xyz`,
    },
  } as unknown as Request;
  assert.equal(extractSessionToken(reqWithPlaceholder), 'real-cookie-token-xyz');

  const reqWithRealBearer = {
    headers: {
      authorization: 'Bearer explicit-bearer-token',
      cookie: `${SESSION_COOKIE_NAME}=other-cookie-token`,
    },
  } as unknown as Request;
  assert.equal(extractSessionToken(reqWithRealBearer), 'explicit-bearer-token');
});
