import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { ensureAppDirectories, getDb, getPaths, runMigrations } from './server/db.ts';
import { seedInitialData } from './server/seed.ts';
import { publicRouter } from './server/routes/public.ts';
import { installRouter } from './server/routes/install.ts';
import { adminRouter, authRouter } from './server/routes/admin.ts';

async function startServer() {
  ensureAppDirectories();
  runMigrations();
  seedInitialData();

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

  app.get('/sitemap.xml', (req, res) => {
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
    const products = db.prepare('SELECT slug, updated_at FROM products WHERE is_published = 1').all() as {
      slug: string;
      updated_at: string;
    }[];
    const posts = db.prepare("SELECT slug, updated_at FROM blog_posts WHERE status = 'published'").all() as {
      slug: string;
      updated_at: string;
    }[];

    const urls = [
      ...staticPaths.map((p) => `<url><loc>${baseUrl}${p}</loc><changefreq>weekly</changefreq></url>`),
      ...products.map(
        (p) =>
          `<url><loc>${baseUrl}/products/${p.slug}</loc><lastmod>${(p.updated_at || '').slice(0, 10)}</lastmod></url>`
      ),
      ...posts.map(
        (b) =>
          `<url><loc>${baseUrl}/resources/${b.slug}</loc><lastmod>${(b.updated_at || '').slice(0, 10)}</lastmod></url>`
      ),
    ].join('\n  ');

    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  ${urls}\n</urlset>`
    );
  });

  // API Routes
  app.use('/api/public', publicRouter);
  app.use('/api/install', installRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/admin', adminRouter);

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // API 404 handler
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Vite dev middleware or production static build
  const distCandidates = [
    path.resolve(process.cwd(), 'dist'),
    path.resolve(import.meta.dirname, 'dist'),
    path.resolve(import.meta.dirname, '..', 'dist'),
  ];
  let distDir = distCandidates.find((dir) => fs.existsSync(path.join(dir, 'index.html'))) || distCandidates[0];
  let distIndex = path.join(distDir, 'index.html');
  const entryScript = process.argv[1] || '';
  const isCompiledServerJs = path.basename(entryScript).endsWith('.js');
  const useProdStatic =
    process.env.NODE_ENV === 'production' ||
    (isCompiledServerJs && fs.existsSync(distIndex));

  if (useProdStatic && !fs.existsSync(distIndex)) {
    const rootCandidates = [
      process.cwd(),
      import.meta.dirname,
      path.resolve(import.meta.dirname, '..'),
    ];
    const appRoot =
      rootCandidates.find((dir) => fs.existsSync(path.join(dir, 'index.html')) && fs.existsSync(path.join(dir, 'src'))) ||
      process.cwd();
    const targetDist = path.resolve(appRoot, 'dist');
    console.log('[THE RAYA] Production dist/index.html not found; running automatic Vite build...');
    try {
      const { build: viteBuild } = await import('vite');
      await viteBuild({
        root: appRoot,
        configFile: fs.existsSync(path.join(appRoot, 'vite.config.ts'))
          ? path.join(appRoot, 'vite.config.ts')
          : undefined,
        build: { outDir: targetDist, emptyOutDir: true },
      });
      if (fs.existsSync(path.join(targetDist, 'index.html'))) {
        distDir = targetDist;
        distIndex = path.join(targetDist, 'index.html');
        console.log('[THE RAYA] Automatic Vite build completed successfully.');
      }
    } catch (buildErr) {
      console.error('[THE RAYA] Automatic Vite build failed:', buildErr);
    }
  }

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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`THE RAYA server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
