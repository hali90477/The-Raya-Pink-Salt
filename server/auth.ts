import crypto from 'node:crypto';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { getDb } from './db.ts';

export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  roleSlug: string;
  roleName: string;
  permissions: string[];
}

export interface AuthedRequest extends Request {
  authUser?: AuthUser;
}

export function asyncHandler(
  fn: (req: AuthedRequest, res: Response, next: NextFunction) => Promise<void> | void
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req as AuthedRequest, res, next)).catch(next);
  };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function formatUtcDatetime(date: Date): string {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

function parseUtcDatetime(raw: string | Date): number {
  if (raw instanceof Date) return raw.getTime();
  const s = String(raw || '').trim();
  if (!s) return 0;
  return new Date(s.includes('T') ? s : `${s.replace(' ', 'T')}Z`).getTime();
}

export async function createSession(
  userId: number,
  ip: string,
  userAgent: string
): Promise<{ token: string; expiresAt: string }> {
  const db = getDb();
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  const expiresDate = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7);
  const expiresAtDb = formatUtcDatetime(expiresDate);
  await db
    .prepare('INSERT INTO admin_sessions (user_id, token_hash, ip_address, user_agent, expires_at) VALUES (?, ?, ?, ?, ?)')
    .run(userId, tokenHash, ip.slice(0, 80), userAgent.slice(0, 240), expiresAtDb);
  return { token, expiresAt: expiresDate.toISOString() };
}

export const SESSION_COOKIE_NAME = 'raya_admin_session';

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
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

export function extractSessionToken(req: Request): string {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer && bearer !== 'cookie-session') return bearer;
  }
  const cookies = parseCookies(req.headers.cookie);
  return (cookies[SESSION_COOKIE_NAME] || '').trim();
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${60 * 60 * 24 * 7}`,
  ];
  if (isHttps) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isHttps) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export async function deleteSessionByToken(token: string): Promise<void> {
  const db = getDb();
  await db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(hashToken(token));
}

export async function getAuthUserFromToken(token: string): Promise<AuthUser | null> {
  if (!token) return null;
  const db = getDb();
  const row = await db
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.is_active, r.slug as role_slug, r.name as role_name, s.expires_at, r.id as role_id
       FROM admin_sessions s
       JOIN admin_users u ON u.id = s.user_id
       JOIN roles r ON r.id = u.role_id
       WHERE s.token_hash = ?`
    )
    .get<{
      id: number;
      full_name: string;
      email: string;
      is_active: number;
      role_slug: string;
      role_name: string;
      expires_at: string;
      role_id: number;
    }>(hashToken(token));

  if (!row || !row.is_active) return null;
  if (parseUtcDatetime(row.expires_at) < Date.now()) {
    await db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(hashToken(token));
    return null;
  }

  const perms = await db
    .prepare(
      `SELECT p.perm_key
       FROM role_permissions rp
       JOIN permissions p ON p.id = rp.permission_id
       WHERE rp.role_id = ?`
    )
    .all<{ perm_key: string }>(row.role_id);

  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    roleSlug: row.role_slug,
    roleName: row.role_name,
    permissions: perms.map((p) => p.perm_key),
  };
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractSessionToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  getAuthUserFromToken(token)
    .then((user) => {
      if (!user) {
        res.status(401).json({ error: 'Session expired or invalid.' });
        return;
      }
      req.authUser = user;
      next();
    })
    .catch(next);
}

export function requirePermission(permKey: string) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const user = req.authUser;
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (user.roleSlug === 'super_admin' || user.permissions.includes(permKey)) {
      next();
      return;
    }
    res.status(403).json({ error: `Permission denied: requires ${permKey}.` });
  };
}

export async function logActivity(params: {
  userId?: number | null;
  userEmail?: string;
  action: string;
  entityType?: string;
  entityId?: string | number;
  details?: string;
  ipAddress?: string;
  status?: 'success' | 'failed';
}): Promise<void> {
  try {
    const db = getDb();
    await db
      .prepare(
        `INSERT INTO activity_logs (user_id, user_email, action, entity_type, entity_id, details, ip_address, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        params.userId ?? null,
        params.userEmail ?? '',
        params.action,
        params.entityType ?? '',
        String(params.entityId ?? ''),
        params.details ?? '',
        params.ipAddress ?? '',
        params.status ?? 'success'
      );
  } catch {
    // Non-fatal logging failure
  }
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(keyPrefix: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    const existing = rateBuckets.get(key);
    if (!existing || existing.resetAt < now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (existing.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }
    existing.count += 1;
    next();
  };
}
