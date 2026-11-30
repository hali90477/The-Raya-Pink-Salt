import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import { DEFAULT_BLOG_POSTS, DEFAULT_PRODUCT_DETAILS } from './src/seed/defaultSiteData.ts';

async function fetchPublishedSlugsFromFirestore(collectionName: string): Promise<string[]> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const url = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/${collectionName}?pageSize=100`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return [];
    const json = (await res.json()) as {
      documents?: Array<{
        name: string;
        fields?: {
          slug?: { stringValue?: string };
          isPublished?: { booleanValue?: boolean };
          status?: { stringValue?: string };
        };
      }>;
    };
    const docs = json.documents || [];
    return docs
      .filter((d) => {
        if (collectionName === 'products') {
          return d.fields?.isPublished?.booleanValue !== false;
        }
        if (collectionName === 'blogPosts') {
          return d.fields?.status?.stringValue === 'published';
        }
        return true;
      })
      .map((d) => d.fields?.slug?.stringValue || d.name.split('/').pop() || '')
      .filter(Boolean);
  } catch {
    return [];
  }
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Dynamic SEO endpoints
  app.get('/robots.txt', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', async (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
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

    const [fsProducts, fsPosts] = await Promise.all([
      fetchPublishedSlugsFromFirestore('products'),
      fetchPublishedSlugsFromFirestore('blogPosts'),
    ]);

    const productSlugs =
      fsProducts.length > 0 ? fsProducts : DEFAULT_PRODUCT_DETAILS.map((d) => d.product.slug);
    const blogSlugs =
      fsPosts.length > 0
        ? fsPosts
        : DEFAULT_BLOG_POSTS.filter((p) => p.status === 'published').map((p) => p.slug);

    const urls = [
      ...staticPaths.map((p) => `<url><loc>${baseUrl}${p}</loc><changefreq>weekly</changefreq></url>`),
      ...productSlugs.map((slug) => `<url><loc>${baseUrl}/products/${slug}</loc><changefreq>weekly</changefreq></url>`),
      ...blogSlugs.map((slug) => `<url><loc>${baseUrl}/resources/${slug}</loc><changefreq>monthly</changefreq></url>`),
    ].join('\n  ');

    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  ${urls}\n</urlset>`
    );
  });

  // Health check endpoint for hosting providers
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      backend: 'firebase',
      firestoreDatabaseId: firebaseConfig.firestoreDatabaseId,
      nodeVersion: process.version,
    });
  });

  // Legacy /api/* fallback (all persistence runs directly on Cloud Firestore)
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found. Backend operates on Firebase Cloud Firestore.' });
  });

  // Global error handler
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
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      if (fs.existsSync(distIndex)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(distIndex);
      } else {
        res.status(500).send('Production build not found. Run npm run build first.');
      }
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`THE RAYA server listening on http://localhost:${PORT} (Backend: Firebase Cloud Firestore)`);
  });

  const gracefulShutdown = (signal: string) => {
    console.log(`[THE RAYA] Received ${signal}, shutting down...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
  };

  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
