import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import {
  fetchPublicBootstrapFromFirestore,
  mapDocToCategory,
  mapDocToProduct,
  mapSiteConfigDocToSettings,
} from '../services/firestoreBackend';
import {
  mapDocToProductPackaging,
  mapDocToShippingMethod,
  mapDocToShippingRate,
} from '../services/edibleBackend';
import {
  ALL_CATALOG_PRODUCTS,
  ALL_PRODUCT_PACKAGING,
  LEGACY_SUPERSEDED_PRODUCT_SLUGS,
} from '../seed/catalog/index';
import { DEFAULT_CATEGORIES } from '../seed/defaultSiteData';
import { DEFAULT_SHIPPING_RATES } from '../seed/ediblePinkSaltData';
import { useFirebase } from './FirebaseContext';
import type { SiteBootstrap } from '../types/raya';

export type SupportedLang = 'EN' | 'AR' | 'FR' | 'DE';

const UI_COPY: Record<SupportedLang, Record<string, string>> = {
  EN: {
    getQuote: 'Get a Quote',
    exploreProducts: 'Explore Products',
    viewDetails: 'View Details',
    viewAllProducts: 'View All Products',
    exportInfo: 'Export Information',
    learnMore: 'Learn More',
    viewAllArticles: 'View All Articles',
    readMore: 'Read More',
    subscribe: 'Subscribe',
  },
  AR: {
    getQuote: 'اطلب عرض سعر',
    exploreProducts: 'استكشف المنتجات',
    viewDetails: 'عرض التفاصيل',
    viewAllProducts: 'عرض جميع المنتجات',
    exportInfo: 'معلومات التصدير',
    learnMore: 'اعرف المزيد',
    viewAllArticles: 'جميع المقالات',
    readMore: 'اقرأ المزيد',
    subscribe: 'اشتراك',
  },
  FR: {
    getQuote: 'Demander un Devis',
    exploreProducts: 'Découvrir les Produits',
    viewDetails: 'Voir Détails',
    viewAllProducts: 'Tous les Produits',
    exportInfo: 'Infos Export',
    learnMore: 'En Savoir Plus',
    viewAllArticles: 'Tous les Articles',
    readMore: 'Lire la Suite',
    subscribe: "S'abonner",
  },
  DE: {
    getQuote: 'Angebot Anfordern',
    exploreProducts: 'Produkte Entdecken',
    viewDetails: 'Details Ansehen',
    viewAllProducts: 'Alle Produkte',
    exportInfo: 'Export-Infos',
    learnMore: 'Mehr Erfahren',
    viewAllArticles: 'Alle Artikel',
    readMore: 'Weiterlesen',
    subscribe: 'Abonnieren',
  },
};

interface SiteContextValue {
  data: SiteBootstrap | null;
  loading: boolean;
  error: string | null;
  lang: SupportedLang;
  setLang: (l: SupportedLang) => void;
  t: (key: string, fallback?: string) => string;
  refreshBootstrap: (preview?: boolean) => Promise<void>;
}

const SiteContext = createContext<SiteContextValue | undefined>(undefined);

function applyDesignTokens(tokens: SiteBootstrap['designTokens']) {
  const root = document.documentElement;
  if (tokens.primaryColor) root.style.setProperty('--raya-burgundy', tokens.primaryColor);
  if (tokens.secondaryColor) root.style.setProperty('--raya-rose-gold', tokens.secondaryColor);
  if (tokens.accentPink) root.style.setProperty('--raya-dusty-pink', tokens.accentPink);
  if (tokens.blushSurface) root.style.setProperty('--raya-blush', tokens.blushSurface);
  if (tokens.canvasBg) root.style.setProperty('--raya-white', tokens.canvasBg);
  if (tokens.textCharcoal) root.style.setProperty('--raya-charcoal', tokens.textCharcoal);
  if (tokens.mutedText) root.style.setProperty('--raya-muted', tokens.mutedText);
  if (tokens.headingFont) root.style.setProperty('--raya-font-heading', `'${tokens.headingFont}', Georgia, serif`);
  if (tokens.bodyFont) root.style.setProperty('--raya-font-body', `'${tokens.bodyFont}', system-ui, sans-serif`);
  if (tokens.buttonRadius) root.style.setProperty('--raya-radius', tokens.buttonRadius);
  if (tokens.containerWidth) root.style.setProperty('--raya-container-max', tokens.containerWidth);
  const spacingMap = { compact: '3rem', comfortable: '4.5rem', airy: '6rem' };
  if (tokens.sectionSpacing && spacingMap[tokens.sectionSpacing]) {
    root.style.setProperty('--raya-section-py', spacingMap[tokens.sectionSpacing]);
  }
}

export const SiteProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isRootAdmin, authReady } = useFirebase();
  const [data, setData] = useState<SiteBootstrap | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState<SupportedLang>('EN');

  const refreshBootstrap = useCallback(
    async (_preview = false) => {
      try {
        const json = await fetchPublicBootstrapFromFirestore(isRootAdmin);
        setData(json);
        if (json.designTokens) {
          applyDesignTokens(json.designTokens);
        }
        if (json.settings?.seo_default_title) {
          document.title = json.settings.seo_default_title;
        }
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load site data from Firebase');
      } finally {
        setLoading(false);
      }
    },
    [isRootAdmin]
  );

  useEffect(() => {
    if (!authReady) return;
    void refreshBootstrap();
  }, [authReady, refreshBootstrap]);

  // Real-time listeners for siteConfig/public and designSettings/published
  useEffect(() => {
    const unsubCfg = onSnapshot(
      doc(db, 'siteConfig', 'public'),
      (snap) => {
        if (!snap.exists()) return;
        const nextSettings = mapSiteConfigDocToSettings(snap.data() as Record<string, unknown>);
        setData((prev) =>
          prev
            ? {
                ...prev,
                maintenanceMode: nextSettings.maintenance_mode === '1',
                settings: nextSettings,
              }
            : prev
        );
        if (nextSettings.seo_default_title) {
          document.title = nextSettings.seo_default_title;
        }
      },
      () => undefined
    );

    const unsubDesign = onSnapshot(
      doc(db, 'designSettings', 'published'),
      (snap) => {
        if (!snap.exists()) return;
        const tokens = snap.data() as SiteBootstrap['designTokens'];
        applyDesignTokens(tokens);
        setData((prev) => (prev ? { ...prev, designTokens: tokens } : prev));
      },
      () => undefined
    );

    const qCats = isRootAdmin
      ? collection(db, 'categories')
      : query(collection(db, 'categories'), where('isActive', '==', true));

    const unsubCats = onSnapshot(
      qCats,
      (snap) => {
        if (snap.empty) return;
        const nextCats = snap.docs
          .map((d, i) => mapDocToCategory(d.id, d.data() as Record<string, unknown>, i))
          .filter((c) => c.is_active === 1);
        const existingCatSlugs = new Set(nextCats.map((c) => c.slug));
        const mergedCats = [
          ...nextCats,
          ...DEFAULT_CATEGORIES.filter((c) => !existingCatSlugs.has(c.slug)),
        ].sort((a, b) => a.sort_order - b.sort_order);
        if (mergedCats.length > 0) {
          setData((prev) => (prev ? { ...prev, categories: mergedCats } : prev));
        }
      },
      () => undefined
    );

    const qPkg = isRootAdmin
      ? collection(db, 'productPackaging')
      : query(collection(db, 'productPackaging'), where('isActive', '==', true));

    const unsubProdPkg = onSnapshot(
      qPkg,
      (snap) => {
        if (snap.empty) return;
        const nextPkgs = snap.docs
          .map((d, i) => mapDocToProductPackaging(d.id, d.data() as Record<string, unknown>, i))
          .filter((pk) => pk.isActive);
        const existingPkgSlugs = new Set(nextPkgs.map((pk) => pk.slug));
        const mergedPkgs = [
          ...nextPkgs,
          ...ALL_PRODUCT_PACKAGING.filter((pk) => !existingPkgSlugs.has(pk.slug)),
        ].sort((a, b) => a.sortOrder - b.sortOrder);
        if (mergedPkgs.length > 0) {
          setData((prev) => (prev ? { ...prev, productPackaging: mergedPkgs } : prev));
        }
      },
      () => undefined
    );

    const qMethods = isRootAdmin
      ? collection(db, 'shippingMethods')
      : query(collection(db, 'shippingMethods'), where('isActive', '==', true));

    const unsubShipMethods = onSnapshot(
      qMethods,
      (snap) => {
        if (snap.empty) return;
        const nextMethods = snap.docs
          .map((d, i) => mapDocToShippingMethod(d.id, d.data() as Record<string, unknown>, i))
          .filter((m) => m.isActive)
          .sort((a, b) => a.sortOrder - b.sortOrder);
        if (nextMethods.length > 0) {
          setData((prev) => (prev ? { ...prev, shippingMethods: nextMethods } : prev));
        }
      },
      () => undefined
    );

    const qRates = isRootAdmin
      ? collection(db, 'shippingRates')
      : query(collection(db, 'shippingRates'), where('isActive', '==', true));

    const unsubShipRates = onSnapshot(
      qRates,
      (snap) => {
        if (snap.empty) return;
        const nextRates = snap.docs
          .map((d) => mapDocToShippingRate(d.id, d.data() as Record<string, unknown>))
          .filter((r) => r.isActive);
        const existingRateSlugs = new Set(nextRates.map((r) => r.slug));
        const mergedRates = [
          ...nextRates,
          ...DEFAULT_SHIPPING_RATES.filter((r) => !existingRateSlugs.has(r.slug)),
        ];
        if (mergedRates.length > 0) {
          setData((prev) => (prev ? { ...prev, shippingRates: mergedRates } : prev));
        }
      },
      () => undefined
    );

    const qProds = isRootAdmin
      ? collection(db, 'products')
      : query(collection(db, 'products'), where('isPublished', '==', true));

    const unsubProds = onSnapshot(
      qProds,
      (snap) => {
        if (snap.empty) return;
        const nextProds = snap.docs
          .map((d, i) => mapDocToProduct(d.id, d.data() as Record<string, unknown>, i))
          .filter((p) => p.is_published === 1 && !LEGACY_SUPERSEDED_PRODUCT_SLUGS.has(p.slug));
        const slugs = new Set(nextProds.map((p) => p.slug));
        const missingDefaults = ALL_CATALOG_PRODUCTS.map((d) => d.product).filter(
          (p) => !slugs.has(p.slug)
        );
        const resolvedProds = [...nextProds, ...missingDefaults].sort(
          (a, b) => a.sort_order - b.sort_order
        );
        setData((prev) => (prev ? { ...prev, products: resolvedProds } : prev));
      },
      () => undefined
    );

    return () => {
      unsubCfg();
      unsubDesign();
      unsubCats();
      unsubProds();
      unsubProdPkg();
      unsubShipMethods();
      unsubShipRates();
    };
  }, [isRootAdmin]);

  const t = useCallback(
    (key: string, fallback?: string) => UI_COPY[lang]?.[key] || UI_COPY.EN[key] || fallback || key,
    [lang]
  );

  return (
    <SiteContext.Provider value={{ data, loading, error, lang, setLang, t, refreshBootstrap }}>
      {children}
    </SiteContext.Provider>
  );
};

export function useSite(): SiteContextValue {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error('useSite must be used within SiteProvider');
  return ctx;
}
