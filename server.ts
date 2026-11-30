import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { checkpointDb, closeDb, ensureAppDirectories, getDb, getPaths, runMigrations } from './server/db.ts';
import { asyncHandler } from './server/auth.ts';
import { seedInitialData } from './server/seed.ts';
import { publicRouter } from './server/routes/public.ts';
import { installRouter } from './server/routes/install.ts';
import { adminRouter, authRouter } from './server/routes/admin.ts';

async function startServer() {
  let startupDbError: string | null = null;
  let dbDialect: 'mysql' | 'sqlite' | 'unknown' = 'unknown';
  try {
    ensureAppDirectories();
    dbDialect = getDb().dialect;
    await runMigrations();
    await seedInitialData();
    checkpointDb();
  } catch (err) {
    startupDbError = err instanceof Error ? err.message : String(err);
    console.error('[THE RAYA] Startup database error:', startupDbError);
  }

  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const { UPLOADS_DIR } = getPaths();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Serve uploaded media files with nosniff header
  app.use(
    '/uploads',
    (_req, res, next) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      next();
    },
    express.static(UPLOADS_DIR)
  );

  // Dynamic SEO endpoints
  app.get('/robots.txt', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /install\nDisallow: /api/\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', asyncHandler(async (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const db = getDb();
    const staticPaths = [
      '/',
      '/about',
      '/products',
      '/why-pink-salt',
      '/export',
      '/packaging',
      '/quality',
      '/resources',
      '/contact',
      '/quote',
      '/faq',
      '/shipping-delivery',
      '/privacy-policy',
      '/terms-and-conditions',
      '/cookie-policy',
    ];
    const products = await db.prepare('SELECT slug, updated_at FROM products WHERE is_published = 1').all<{
      slug: string;
      updated_at: string;
    }>();
    const posts = await db.prepare("SELECT slug, updated_at FROM blog_posts WHERE status = 'published'").all<{
      slug: string;
      updated_at: string;
    }>();

    const urls = [
      ...staticPaths.map((p) => `<url><loc>${baseUrl}${p}</loc><changefreq>weekly</changefreq></url>`),
      ...products.map(
        (p) =>
          `<url><loc>${baseUrl}/products/${p.slug}</loc><lastmod>${String(p.updated_at || '').slice(0, 10)}</lastmod></url>`
      ),
      ...posts.map(
        (b) =>
          `<url><loc>${baseUrl}/resources/${b.slug}</loc><lastmod>${String(b.updated_at || '').slice(0, 10)}</lastmod></url>`
      ),
    ].join('\n  ');

    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  ${urls}\n</urlset>`
    );
  }));

  // Health check
  app.get('/api/health', (_req, res) => {
    if (startupDbError) {
      res.status(503).json({ ok: false, dbDialect, nodeVersion: process.version, error: startupDbError });
      return;
    }
    res.json({ ok: true, dbDialect, nodeVersion: process.version });
  });

  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
      res.on('finish', () => {
        if (res.statusCode < 500) {
          checkpointDb();
        }
      });
    }

    if (startupDbError && req.path !== '/health') {
      res.status(503).json({ error: startupDbError });
      return;
    }
    next();
  });

  // API Routes
  app.use('/api/public', publicRouter);
  app.use('/api/install', installRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/admin', adminRouter);

  // API 404 handler
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global error handler (must sit after API routes)
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Internal server error.';
    console.error('[THE RAYA] Request error:', req.method, req.originalUrl, message);
    if (res.headersSent) return;
    res.status(500).json({ error: req.path.startsWith('/api') ? message : 'Unexpected server error.' });
  });

  // Vite dev middleware or production static build
  const distCandidates = [
    path.resolve(process.cwd(), 'dist'),
    path.resolve(import.meta.dirname, 'dist'),
    path.resolve(import.meta.dirname, '..', 'dist'),
  ];
  const distDir = distCandidates.find((dir) => fs.existsSync(path.join(dir, 'index.html'))) || distCandidates[0];
  const distIndex = path.join(distDir, 'index.html');
  const entryScript = process.argv[1] || '';
  const isCompiledServerJs = path.basename(entryScript).endsWith('.js');
  const useProdStatic =
    process.env.NODE_ENV === 'production' ||
    (isCompiledServerJs && fs.existsSync(distIndex));

  if (!useProdStatic) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      if (fs.existsSync(distIndex)) {
        res.sendFile(distIndex);
      } else {
        res.status(500).send('Production build not found. Run npm run build first.');
      }
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`THE RAYA server listening on http://localhost:${PORT} (DB: ${dbDialect})`);
  });

  const gracefulShutdown = (signal: string) => {
    console.log(`[THE RAYA] Received ${signal}, flushing database and shutting down...`);
    server.close(() => {
      void closeDb().finally(() => process.exit(0));
    });
    setTimeout(() => {
      void closeDb().finally(() => process.exit(0));
    }, 3000).unref();
  };

  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
