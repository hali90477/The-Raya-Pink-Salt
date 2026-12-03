import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Box,
  Check,
  ChevronDown,
  Download,
  FileCheck2,
  Globe,
  Info,
  Layers,
  MapPin,
  Package,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import { SafeImage } from '../../components/SafeImage';
import { LoadingScreen } from '../../components/LoadingScreen';
import { useFirebase } from '../../context/FirebaseContext';
import { useSite } from '../../context/SiteContext';
import { ALL_PRODUCT_PACKAGING } from '../../seed/catalog/index';
import { DEFAULT_SHIPPING_METHODS, DEFAULT_SHIPPING_RATES } from '../../seed/ediblePinkSaltData';
import { listProductPackagingFromFirestore } from '../../services/edibleBackend';
import { fetchProductDetailFromFirestore } from '../../services/firestoreBackend';
import { resolvePackagingSelection, resolvePackagingViewSlots } from '../../utils/packagingHelpers';
import { downloadProductSpecPdf } from '../../utils/pdfGenerator';
import { calculateDestinationShipping } from '../../utils/shippingCalculator';
import type {
  PackagingImageView,
  Product,
  ProductPackagingItem,
} from '../../types/raya';

interface SpecRow {
  id: number;
  spec_key: string;
  spec_value: string;
  unit: string;
}

function parseArray(raw: string): string[] {
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { data } = useSite();
  const { isRootAdmin } = useFirebase();

  const [product, setProduct] = useState<Product | null>(null);
  const [productGallery, setProductGallery] = useState<string[]>([]);
  const [specs, setSpecs] = useState<SpecRow[]>([]);
  const [related, setRelated] = useState<Product[]>([]);
  const [packagingList, setPackagingList] = useState<ProductPackagingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Interactive configurator state
  const [selectedGrade, setSelectedGrade] = useState<string>('');
  const [selectedPkgSlug, setSelectedPkgSlug] = useState<string>('');
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [galleryMode, setGalleryMode] = useState<'packaging' | 'product'>('packaging');
  const [activePkgView, setActivePkgView] = useState<PackagingImageView>('front');
  const [activeSaltImg, setActiveSaltImg] = useState<string>('');

  // Shipping calculator state
  const [orderQty, setOrderQty] = useState<number>(500);
  const [destCode, setDestCode] = useState<string>('US');
  const [methodSlug, setMethodSlug] = useState<string>('sea-freight');

  // FAQ accordion state
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const loadProduct = useCallback(async () => {
    if (!slug) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    setNotFound(false);
    try {
      const [result, fetchedPkg] = await Promise.all([
        fetchProductDetailFromFirestore(slug, isRootAdmin),
        listProductPackagingFromFirestore(slug, isRootAdmin),
      ]);

      let activeProd: Product | null = result.product;
      let galleryArr: string[] = [];
      let specArr: SpecRow[] = [];
      let relArr: Product[] = result.related;

      if (!activeProd) {
        const fallback = data?.products?.find((p) => p.slug === slug) || null;
        if (!fallback) {
          setNotFound(true);
          return;
        }
        activeProd = fallback;
        galleryArr = fallback.primary_image ? [fallback.primary_image] : [];
        specArr = [];
        relArr = (data?.products || []).filter((p) => p.slug !== slug).slice(0, 3);
      } else {
        galleryArr =
          activeProd.gallery && activeProd.gallery.length > 0
            ? activeProd.gallery
            : activeProd.primary_image
            ? [activeProd.primary_image]
            : [];
        specArr = (activeProd.specifications || []).map((s, idx) => ({
          id: idx + 1,
          spec_key: s.spec_key,
          spec_value: s.spec_value,
          unit: s.unit,
        }));
      }

      setProduct(activeProd);
      setProductGallery(galleryArr);
      setSpecs(specArr);
      setRelated(relArr);
      setActiveSaltImg(activeProd.primary_image || galleryArr[0] || '');

      const grades = parseArray(activeProd.grades_json || '[]');
      setSelectedGrade(grades[0] || '');

      const contextPkg = (data?.productPackaging || []).filter(
        (pk) => pk.productSlug === slug && (isRootAdmin || pk.isActive)
      );
      const effectivePkg =
        contextPkg.length > 0
          ? contextPkg
          : fetchedPkg.length > 0
          ? fetchedPkg
          : ALL_PRODUCT_PACKAGING.filter((pk) => pk.productSlug === slug && pk.isActive);

      setPackagingList(effectivePkg);

      if (effectivePkg.length > 0) {
        const firstPkg = effectivePkg[0];
        const resolved = resolvePackagingSelection(firstPkg);
        const firstUploadedView = firstPkg.images.find((i) => Boolean(i.url))?.view || 'front';
        setSelectedPkgSlug(firstPkg.slug);
        setSelectedSize(resolved.activeSizeLabel);
        setOrderQty(resolved.moq);
        setGalleryMode(firstPkg.images.some((i) => Boolean(i.url)) ? 'packaging' : 'product');
        setActivePkgView(firstUploadedView);
      } else {
        setSelectedPkgSlug('');
        setSelectedSize('');
        setGalleryMode('product');
      }

      if (activeProd.seo_title) {
        document.title = activeProd.seo_title;
      } else {
        document.title = `${activeProd.name} | THE RAYA Export Catalog`;
      }
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc && activeProd.seo_description) {
        metaDesc.setAttribute('content', activeProd.seo_description);
      }
    } catch {
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, [slug, isRootAdmin, data?.products, data?.productPackaging]);

  useEffect(() => {
    void loadProduct();
  }, [loadProduct]);

  const activePackaging = useMemo(
    () => packagingList.find((p) => p.slug === selectedPkgSlug) || packagingList[0] || null,
    [packagingList, selectedPkgSlug]
  );

  const selectionDetails = useMemo(() => {
    if (!activePackaging) {
      return {
        activeSizeLabel: '',
        moq: 10,
        moqUnit: 'units',
        unitWeightKg: 25,
        unitPriceUsd: undefined as number | undefined,
      };
    }
    return resolvePackagingSelection(activePackaging, selectedSize);
  }, [activePackaging, selectedSize]);

  const packagingSlots = useMemo(
    () => resolvePackagingViewSlots(activePackaging),
    [activePackaging]
  );

  const activeViewSlot = useMemo(
    () => packagingSlots.find((s) => s.view === activePkgView) || packagingSlots[0],
    [packagingSlots, activePkgView]
  );

  const retailPackagings = useMemo(
    () => packagingList.filter((p) => p.packagingType === 'retail' || p.packagingType === 'custom'),
    [packagingList]
  );
  const bulkPackagings = useMemo(
    () => packagingList.filter((p) => p.packagingType === 'bulk'),
    [packagingList]
  );

  const shippingMethods = useMemo(
    () =>
      (data?.shippingMethods && data.shippingMethods.length > 0
        ? data.shippingMethods
        : DEFAULT_SHIPPING_METHODS
      ).filter((m) => m.isActive),
    [data?.shippingMethods]
  );

  const shippingRates = useMemo(
    () =>
      (data?.shippingRates && data.shippingRates.length > 0
        ? data.shippingRates
        : DEFAULT_SHIPPING_RATES
      ).filter((r) => r.isActive),
    [data?.shippingRates]
  );

  const destinationOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const d of data?.destinations || []) {
      if (d.country_code && d.country_name) {
        map.set(d.country_code.toUpperCase(), d.country_name);
      }
    }
    for (const r of shippingRates) {
      if (r.destinationCode && r.destinationCode !== 'ALL') {
        map.set(r.destinationCode.toUpperCase(), r.destinationName || r.destinationCode.toUpperCase());
      }
    }
    return Array.from(map.entries())
      .map(([code, name]) => ({ code, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [data?.destinations, shippingRates]);

  const activeDestName = useMemo(
    () => destinationOptions.find((d) => d.code === destCode)?.name || destCode,
    [destinationOptions, destCode]
  );

  const shippingEstimate = useMemo(() => {
    return calculateDestinationShipping({
      destinationCode: destCode,
      methodSlug,
      packagingType: activePackaging?.packagingType || 'bulk',
      categorySlug: product?.category_slug,
      fragilityClass: product?.export_specs?.fragilityClass,
      quantity: orderQty,
      unitWeightKg: selectionDetails.unitWeightKg,
      rates: shippingRates,
    });
  }, [
    destCode,
    methodSlug,
    activePackaging?.packagingType,
    product?.category_slug,
    product?.export_specs?.fragilityClass,
    orderQty,
    selectionDetails.unitWeightKg,
    shippingRates,
  ]);

  const handleSelectPackaging = (pkg: ProductPackagingItem) => {
    setSelectedPkgSlug(pkg.slug);
    const resolved = resolvePackagingSelection(pkg);
    setSelectedSize(resolved.activeSizeLabel);
    setOrderQty(resolved.moq);
    const firstUploaded = pkg.images.find((i) => Boolean(i.url));
    if (firstUploaded) {
      setGalleryMode('packaging');
      setActivePkgView(firstUploaded.view);
    } else {
      setActivePkgView('front');
    }
  };

  const handleSelectSize = (sizeLabel: string) => {
    setSelectedSize(sizeLabel);
    if (activePackaging) {
      const resolved = resolvePackagingSelection(activePackaging, sizeLabel);
      if (orderQty < resolved.moq) {
        setOrderQty(resolved.moq);
      }
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12">
        <LoadingScreen
          fullScreen={false}
          minHeight="min-h-[55vh]"
          label="Loading product specifications & packaging data..."
        />
      </div>
    );
  }

  if (notFound || !product) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-24 text-center space-y-4">
        <h1 className="font-serif-display text-4xl font-semibold text-[#292426]">Product Not Found</h1>
        <p className="text-sm text-[#777174]">The requested Himalayan salt specification could not be located.</p>
        <Link to="/products" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#6E202A] text-white text-sm">
          <ArrowLeft className="w-4 h-4" /> Back to Catalog
        </Link>
      </div>
    );
  }

  const grades = parseArray(product.grades_json);
  const variations = parseArray(product.variations_json);
  const fallbackPackaging = parseArray(product.packaging_options_json);
  const applications = parseArray(product.applications_json);
  const faqs = product.faqs || [];
  const expSpecs = product.export_specs;

  const isUnderMoq = activePackaging ? orderQty < selectionDetails.moq : false;
  const activePkgLabel = activePackaging
    ? `${activePackaging.name} (${selectionDetails.activeSizeLabel})`
    : fallbackPackaging[0] || 'Standard Export Packaging';

  const quoteQuery = new URLSearchParams({
    product: product.name,
    grade: selectedGrade || '',
    packaging: activePkgLabel,
    qty: `${orderQty} ${selectionDetails.moqUnit}`,
    destination: activeDestName,
    type: activePackaging?.packagingType === 'bulk' ? 'wholesale' : 'retail',
  }).toString();

  const sampleQuery = new URLSearchParams({
    product: product.name,
    grade: selectedGrade || '',
    packaging: activePkgLabel,
    qty: 'Buyer Sample Pack',
    destination: activeDestName,
    sample: '1',
  }).toString();

  const isEdibleCategory = product.category_slug === 'edible-himalayan-pink-salt';

  const privateLabelQuery = new URLSearchParams({
    category: product.category_slug || '',
    product: product.slug,
    packaging: activePackaging?.name || 'Custom OEM Packaging',
    size: selectionDetails.activeSizeLabel || 'Standard',
  }).toString();

  return (
    <div className="bg-white">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10 space-y-14">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs text-[#777174] flex flex-wrap items-center gap-2">
          <Link to="/" className="hover:text-[#6E202A]">Home</Link>
          <span>/</span>
          <Link to="/products" className="hover:text-[#6E202A]">Products</Link>
          {product.category_slug && (
            <>
              <span>/</span>
              <Link to={`/products?category=${product.category_slug}`} className="hover:text-[#6E202A]">
                {product.category_name || 'Category'}
              </Link>
            </>
          )}
          <span>/</span>
          <span className="text-[#292426] font-medium">{product.name}</span>
        </nav>

        {/* Top Split: Dynamic Packaging & Product Gallery (Left) + Product Configurator (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* LEFT COLUMN: Gallery */}
          <div className="lg:col-span-6 space-y-4 lg:sticky lg:top-28">
            {/* Mode Switcher when Packaging Configs Exist */}
            {activePackaging && (
              <div className="flex items-center justify-between gap-3 bg-[#FAF2F1] border border-[#EAD9D6] rounded-xl p-1.5">
                <button
                  type="button"
                  onClick={() => setGalleryMode('packaging')}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                    galleryMode === 'packaging'
                      ? 'bg-[#6E202A] text-white shadow-xs'
                      : 'text-[#292426] hover:text-[#6E202A]'
                  }`}
                >
                  Packaging Views ({activePackaging.name})
                </button>
                <button
                  type="button"
                  onClick={() => setGalleryMode('product')}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                    galleryMode === 'product'
                      ? 'bg-[#6E202A] text-white shadow-xs'
                      : 'text-[#292426] hover:text-[#6E202A]'
                  }`}
                >
                  {isEdibleCategory ? 'Salt Grain & Texture Views' : 'Product Finish & Angles'}
                </button>
              </div>
            )}

            {/* Main Viewport */}
            {galleryMode === 'packaging' && activePackaging ? (
              <div className="space-y-3">
                <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#EAD9D6] bg-[#FAF2F1] relative">
                  {activeViewSlot?.image ? (
                    <SafeImage
                      src={activeViewSlot.image.url}
                      alt={activeViewSlot.image.alt || `${activePackaging.name} ${activeViewSlot.label}`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#FAF2F1] to-[#F3E2DF]">
                      <Box className="w-11 h-11 text-[#6E202A]/70 mb-3" />
                      <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#BD7770]">
                        {activePackaging.packagingType.toUpperCase()} PACKAGING SLOT · {product.sku || product.slug}
                      </div>
                      <h2 className="font-serif-display text-2xl font-semibold text-[#292426] mt-1">
                        {activePackaging.name} — {activeViewSlot?.label}
                      </h2>
                      <p className="text-xs text-[#777174] max-w-sm mt-2 leading-relaxed">
                        {activePackaging.material} · Size: {selectionDetails.activeSizeLabel}
                        {activePackaging.dimensions ? ` · ${activePackaging.dimensions}` : ''}
                      </p>
                      <div className="mt-4 px-3.5 py-2 rounded-lg bg-white/90 border border-[#EAD9D6] text-[11px] text-[#6E202A] font-medium">
                        No separate packaging photo uploaded yet for {product.name} ({activePackaging.name} · {activeViewSlot?.label}). Upload directly in Admin &gt; Packaging &amp; MOQ.
                      </div>
                    </div>
                  )}
                  <div className="absolute bottom-3 left-3 bg-[#292426]/85 text-white text-[11px] font-medium px-3 py-1 rounded-md">
                    {activePackaging.name} · {activeViewSlot?.label}
                  </div>
                </div>

                {/* Packaging Multi-View Angle Selector: Front / Back / Side / Close-Up */}
                <div className="grid grid-cols-4 gap-2.5">
                  {packagingSlots.map((slot) => (
                    <button
                      key={slot.view}
                      type="button"
                      onClick={() => setActivePkgView(slot.view)}
                      className={`rounded-xl border-2 p-1.5 text-left transition-all ${
                        activePkgView === slot.view
                          ? 'border-[#6E202A] bg-[#FAF2F1]'
                          : 'border-[#EFE3E1] bg-white hover:border-[#BD7770]'
                      }`}
                    >
                      <div className="aspect-[4/3] rounded-md overflow-hidden bg-[#FAF2F1] flex items-center justify-center mb-1">
                        {slot.image ? (
                          <SafeImage
                            src={slot.image.url}
                            alt={slot.image.alt || slot.label}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Package className="w-5 h-5 text-[#BD7770]" />
                        )}
                      </div>
                      <div className="text-[11px] font-semibold text-[#292426] truncate">{slot.label}</div>
                      <div className="text-[10px] text-[#777174]">
                        {slot.image ? 'Uploaded' : 'Upload slot'}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#EAD9D6] bg-[#FAF2F1]">
                  <SafeImage
                    src={activeSaltImg || product.primary_image}
                    alt={product.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                {productGallery.length > 1 && (
                  <div className="grid grid-cols-4 gap-3">
                    {productGallery.map((url, idx) => (
                      <button
                        key={`${url}-${idx}`}
                        type="button"
                        onClick={() => setActiveSaltImg(url)}
                        className={`aspect-[4/3] rounded-lg overflow-hidden border-2 transition-colors ${
                          activeSaltImg === url ? 'border-[#6E202A]' : 'border-[#EFE3E1]'
                        }`}
                      >
                        <SafeImage
                          src={url}
                          alt={`${product.name} grain view ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Selected Packaging Spec Card */}
            {activePackaging && (
              <div className="bg-[#FAF2F1]/70 border border-[#EAD9D6] rounded-2xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#BD7770]">
                      SELECTED PACKAGING FORMAT
                    </div>
                    <h3 className="font-serif-display text-xl font-semibold text-[#292426]">{activePackaging.name}</h3>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded bg-white border border-[#EAD9D6] text-[#6E202A] capitalize">
                    {activePackaging.packagingType}
                  </span>
                </div>
                {activePackaging.description && (
                  <p className="text-xs text-[#777174] leading-relaxed">{activePackaging.description}</p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs pt-1">
                  <div>
                    <span className="text-[#777174]">Material:</span>{' '}
                    <span className="font-medium text-[#292426]">{activePackaging.material || 'Food-grade barrier'}</span>
                  </div>
                  {activePackaging.dimensions && (
                    <div>
                      <span className="text-[#777174]">Dimensions:</span>{' '}
                      <span className="font-medium text-[#292426]">{activePackaging.dimensions}</span>
                    </div>
                  )}
                  <div>
                    <span className="text-[#777174]">Unit Net Weight:</span>{' '}
                    <span className="font-medium text-[#292426] tabular-nums">{selectionDetails.unitWeightKg} kg</span>
                  </div>
                  <div>
                    <span className="text-[#777174]">Pricing Basis:</span>{' '}
                    <span className="font-medium text-[#6E202A]">
                      {activePackaging.pricingMode === 'fixed' && selectionDetails.unitPriceUsd !== undefined
                        ? `$${selectionDetails.unitPriceUsd.toFixed(2)} USD / unit`
                        : 'Custom Export Quote'}
                    </span>
                  </div>
                </div>
                {activePackaging.specifications.length > 0 && (
                  <div className="border-t border-[#EAD9D6] pt-2.5 space-y-1">
                    {activePackaging.specifications.map((sp, i) => (
                      <div key={i} className="flex justify-between text-[11px]">
                        <span className="text-[#777174]">{sp.spec_key}</span>
                        <span className="font-medium text-[#292426]">
                          {sp.spec_value} {sp.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Product Info, Interactive Packaging/MOQ, Shipping Calculator & CTAs */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.16em] font-semibold text-[#BD7770]">
                <span>{product.category_name || 'Himalayan Pink Salt'}</span>
                {product.subcategory && (
                  <>
                    <span>·</span>
                    <span>{product.subcategory}</span>
                  </>
                )}
                {product.sku && (
                  <span
                    data-testid="product-sku-badge"
                    className="ml-auto font-mono text-[11px] bg-[#FAF2F1] border border-[#EAD9D6] text-[#6E202A] px-2.5 py-0.5 rounded"
                  >
                    SKU: {product.sku}
                  </span>
                )}
              </div>
              <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold text-[#292426] leading-tight">
                {product.name}
              </h1>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#777174] pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#BD7770]" />
                  {product.origin}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-[#BD7770]" />
                  Active MOQ:{' '}
                  <strong className="text-[#6E202A] tabular-nums" data-testid="active-moq-readout">
                    {activePackaging
                      ? `${selectionDetails.moq.toLocaleString()} ${selectionDetails.moqUnit}`
                      : product.moq || 'On Request'}
                  </strong>
                </span>
              </div>
            </div>

            <p className="text-sm sm:text-base text-[#777174] leading-relaxed">
              {product.short_description}
            </p>

            {/* Grade Selector */}
            {grades.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#292426]">
                  Select Grain / Variation Grade
                </div>
                <div className="flex flex-wrap gap-2">
                  {grades.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setSelectedGrade(g)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        selectedGrade === g
                          ? 'bg-[#6E202A] text-white border-[#6E202A]'
                          : 'bg-[#FAF2F1] text-[#292426] border-[#EAD9D6] hover:border-[#BD7770]'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Dynamic Packaging Configurator */}
            {packagingList.length > 0 && (
              <div className="space-y-4 border-t border-b border-[#EFE3E1] py-5">
                {retailPackagings.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold uppercase tracking-wider text-[#292426]">
                        {isEdibleCategory
                          ? 'Retail & Private-Label Packaging'
                          : 'Retail, Gift Box & OEM Packaging'}
                      </span>
                      <span className="text-[#777174]">
                        {isEdibleCategory ? 'Default Retail MOQ: 500 units' : 'OEM & Gift Pack Ready'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {retailPackagings.map((pk) => {
                        const sel = resolvePackagingSelection(pk);
                        const isSelected = activePackaging?.slug === pk.slug;
                        return (
                          <button
                            key={pk.slug}
                            type="button"
                            onClick={() => handleSelectPackaging(pk)}
                            className={`p-3 rounded-xl border text-left transition-all ${
                              isSelected
                                ? 'border-[#6E202A] bg-[#FAF2F1] ring-1 ring-[#6E202A]'
                                : 'border-[#EAD9D6] bg-white hover:border-[#BD7770]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[#292426]">{pk.name}</span>
                              {pk.images.length > 0 ? (
                                <span className="text-[10px] font-semibold text-emerald-700">
                                  {pk.images.length} photo{pk.images.length > 1 ? 's' : ''}
                                </span>
                              ) : pk.privateLabelAvailable ? (
                                <span className="text-[10px] font-medium text-[#6E202A]">OEM</span>
                              ) : null}
                            </div>
                            <div className="text-[11px] text-[#777174] mt-0.5 tabular-nums">
                              MOQ {sel.moq.toLocaleString()} {sel.moqUnit} · {pk.weightsAvailable.join(', ')}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {bulkPackagings.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold uppercase tracking-wider text-[#292426]">
                        {isEdibleCategory
                          ? 'Food-Grade Bulk & Industrial Sacks'
                          : 'Master Export Cartons, Crates & Bulk'}
                      </span>
                      <span className="text-[#777174]">Wholesale / Container Supply</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {bulkPackagings.map((pk) => {
                        const sel = resolvePackagingSelection(pk);
                        const isSelected = activePackaging?.slug === pk.slug;
                        return (
                          <button
                            key={pk.slug}
                            type="button"
                            onClick={() => handleSelectPackaging(pk)}
                            className={`p-3 rounded-xl border text-left transition-all ${
                              isSelected
                                ? 'border-[#6E202A] bg-[#FAF2F1] ring-1 ring-[#6E202A]'
                                : 'border-[#EAD9D6] bg-white hover:border-[#BD7770]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[#292426]">{pk.name}</span>
                              {pk.images.length > 0 && (
                                <span className="text-[10px] font-semibold text-emerald-700">
                                  {pk.images.length} photo{pk.images.length > 1 ? 's' : ''}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#777174] mt-0.5 tabular-nums">
                              MOQ {sel.moq.toLocaleString()} {sel.moqUnit} · {pk.weightsAvailable.join(', ')}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Weight / Size Selector */}
                {activePackaging && activePackaging.weightsAvailable.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#292426]">
                      Select Pack Net Weight / Size
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {activePackaging.weightsAvailable.map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => handleSelectSize(w)}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                            selectionDetails.activeSizeLabel === w
                              ? 'bg-[#6E202A] text-white border-[#6E202A]'
                              : 'bg-white text-[#292426] border-[#EAD9D6] hover:border-[#BD7770]'
                          }`}
                        >
                          {w}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Destination-Based Shipping Estimator */}
            <div className="bg-[#FAF2F1]/80 border border-[#EAD9D6] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#6E202A]" />
                  <h2 className="font-serif-display text-xl font-semibold text-[#292426]">
                    Destination Shipping Calculator
                  </h2>
                </div>
                <span className="text-[11px] font-medium text-[#777174]">Live Tariff Engine</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="ship-dest" className="block text-[11px] font-semibold uppercase tracking-wider text-[#292426] mb-1">
                    Destination
                  </label>
                  <select
                    id="ship-dest"
                    value={destCode}
                    onChange={(e) => setDestCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white text-xs text-[#292426] focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
                  >
                    {destinationOptions.map((d) => (
                      <option key={d.code} value={d.code}>
                        {d.name} ({d.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="ship-method" className="block text-[11px] font-semibold uppercase tracking-wider text-[#292426] mb-1">
                    Shipping Method
                  </label>
                  <select
                    id="ship-method"
                    value={methodSlug}
                    onChange={(e) => setMethodSlug(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white text-xs text-[#292426] focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
                  >
                    {shippingMethods.map((m) => (
                      <option key={m.slug} value={m.slug}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="ship-qty" className="block text-[11px] font-semibold uppercase tracking-wider text-[#292426] mb-1">
                    Quantity ({selectionDetails.moqUnit})
                  </label>
                  <input
                    id="ship-qty"
                    type="number"
                    min={1}
                    value={orderQty}
                    onChange={(e) => setOrderQty(Math.max(1, Math.trunc(Number(e.target.value) || 1)))}
                    className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white text-xs text-[#292426] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
                  />
                </div>
              </div>

              {isUnderMoq && (
                <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                  <span>
                    Selected quantity ({orderQty}) is below the MOQ of{' '}
                    <strong>
                      {selectionDetails.moq.toLocaleString()} {selectionDetails.moqUnit}
                    </strong>{' '}
                    for {activePackaging?.name}. Samples may still be requested below MOQ.
                  </span>
                </div>
              )}

              <div data-testid="shipping-result-box" className="bg-white border border-[#EAD9D6] rounded-xl p-4">
                {shippingEstimate.status === 'calculated' ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-xs font-semibold text-[#6E202A]">
                        Estimated Freight ({activeDestName})
                      </div>
                      <div className="text-xs text-[#777174]">{shippingEstimate.breakdownLabel}</div>
                      <div className="text-[11px] text-[#777174]">
                        Transit Estimate: <strong className="text-[#292426]">{shippingEstimate.transitDays}</strong> · Total Cargo Weight:{' '}
                        <strong className="text-[#292426] tabular-nums">{shippingEstimate.billableWeightKg.toLocaleString()} kg</strong>
                      </div>
                    </div>
                    <div className="text-left sm:text-right shrink-0">
                      <div className="font-serif-display text-2xl font-bold text-[#6E202A] tabular-nums">
                        ${shippingEstimate.totalUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
                      </div>
                      <div className="text-[10px] text-[#777174]">Guide tariff (Admin-configured)</div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-xs font-semibold text-[#292426]">
                        Custom Freight Schedule Required ({shippingEstimate.billableWeightKg.toLocaleString()} kg)
                      </div>
                      <p className="text-xs text-[#777174]">{shippingEstimate.reason}</p>
                    </div>
                    <Link
                      to={`/quote?${quoteQuery}`}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#6E202A] text-white text-xs font-semibold hover:bg-[#581820] shrink-0"
                    >
                      Request Shipping Quote <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                )}
              </div>
            </div>

            {/* Action CTAs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <Link
                to={`/quote?${quoteQuery}`}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#6E202A] hover:bg-[#581820] text-white text-sm font-semibold transition-colors"
              >
                {activePackaging?.packagingType === 'bulk' ? 'Send Wholesale Inquiry' : 'Request a Quote'}
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                to={`/quote?${sampleQuery}`}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-[#6E202A] text-[#6E202A] hover:bg-[#FAF2F1] text-sm font-semibold transition-colors"
              >
                Request a Sample
              </Link>

              {product.private_label_enabled !== false && (
                <Link
                  to={`/private-label?${privateLabelQuery}`}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#FAF2F1] hover:bg-[#F2E2DF] border border-[#EAD9D6] text-[#292426] text-sm font-semibold transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-[#6E202A]" />
                  Customize Packaging / Private Label
                </Link>
              )}

              <button
                type="button"
                onClick={() =>
                  downloadProductSpecPdf({
                    name: product.name,
                    origin: product.origin,
                    moq: activePackaging
                      ? `${selectionDetails.moq} ${selectionDetails.moqUnit} (${activePackaging.name})`
                      : product.moq,
                    description: product.full_description || product.short_description,
                    grades,
                    packaging: packagingList.length > 0 ? packagingList.map((pk) => pk.name) : fallbackPackaging,
                    specifications: specs,
                  })
                }
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-[#EAD9D6] text-[#292426] hover:bg-[#FAF2F1] text-sm font-medium transition-colors"
              >
                <Download className="w-4 h-4 text-[#6E202A]" />
                Download Spec Sheet (PDF)
              </button>
            </div>
          </div>
        </div>

        {/* Detailed Product Profile Sections */}
        <div className="pt-8 border-t border-[#EFE3E1] space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Overview & Composition */}
            <div className="lg:col-span-7 space-y-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#BD7770]">DETAILED OVERVIEW</p>
                <h2 className="font-serif-display text-3xl font-semibold text-[#292426] mt-1">
                  {isEdibleCategory
                    ? 'Product Profile & Culinary Processing'
                    : 'Craftsmanship, Engineering & Material Profile'}
                </h2>
                <p className="text-sm sm:text-base text-[#777174] leading-relaxed mt-3">
                  {product.full_description || product.short_description}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {product.texture_grain_size && (
                  <div className="bg-[#FAF2F1]/60 border border-[#EAD9D6] rounded-xl p-4 space-y-1">
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#6E202A]">
                      {isEdibleCategory ? 'Salt Texture & Grain Size' : 'Material Form & Dimensions'}
                    </div>
                    <p className="text-xs sm:text-sm text-[#292426] leading-relaxed">{product.texture_grain_size}</p>
                  </div>
                )}
                {product.natural_color_appearance && (
                  <div className="bg-[#FAF2F1]/60 border border-[#EAD9D6] rounded-xl p-4 space-y-1">
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#6E202A]">
                      Natural Colour &amp; Surface Finish
                    </div>
                    <p className="text-xs sm:text-sm text-[#292426] leading-relaxed">{product.natural_color_appearance}</p>
                  </div>
                )}
                {product.ingredients_composition && (
                  <div className="bg-[#FAF2F1]/60 border border-[#EAD9D6] rounded-xl p-4 space-y-1">
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#6E202A]">
                      {isEdibleCategory ? 'Ingredients & Composition' : 'Crystal Origin & Composition'}
                    </div>
                    <p className="text-xs sm:text-sm text-[#292426] leading-relaxed">{product.ingredients_composition}</p>
                  </div>
                )}
                {(product.storage_instructions || product.shelf_life) && (
                  <div className="bg-[#FAF2F1]/60 border border-[#EAD9D6] rounded-xl p-4 space-y-1">
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#6E202A]">
                      {isEdibleCategory ? 'Storage & Shelf-Life Guidance' : 'Handling & Care Storage'}
                    </div>
                    <p className="text-xs sm:text-sm text-[#292426] leading-relaxed">
                      {[product.storage_instructions, product.shelf_life].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                )}
                {expSpecs?.electricalSpecs && (
                  <div className="bg-[#FAF2F1]/60 border border-[#EAD9D6] rounded-xl p-4 space-y-1 sm:col-span-2">
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#6E202A]">
                      Electrical, Cord &amp; Lighting Compliance
                    </div>
                    <p className="text-xs sm:text-sm text-[#292426] leading-relaxed">{expSpecs.electricalSpecs}</p>
                  </div>
                )}
                {expSpecs?.careInstructions && (
                  <div className="bg-[#FAF2F1]/60 border border-[#EAD9D6] rounded-xl p-4 space-y-1 sm:col-span-2">
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#6E202A]">
                      Usage, Seasoning &amp; Care Instructions
                    </div>
                    <p className="text-xs sm:text-sm text-[#292426] leading-relaxed">{expSpecs.careInstructions}</p>
                  </div>
                )}
              </div>

              {variations.length > 0 && (
                <div className="border border-[#EAD9D6] rounded-xl p-5 space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#292426]">
                    {isEdibleCategory
                      ? 'Available Variations & Colour Sort Options'
                      : 'Configuration Specs & Build Options'}
                  </div>
                  <p className="text-sm text-[#777174]">{variations.join('  ·  ')}</p>
                </div>
              )}

              {product.wholesale_info && (
                <div className="border border-[#EAD9D6] rounded-xl p-5 space-y-1.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#6E202A]">
                    Wholesale &amp; Bulk Supply Program
                  </div>
                  <p className="text-sm text-[#777174] leading-relaxed">{product.wholesale_info}</p>
                </div>
              )}
            </div>

            {/* Technical Specs + Commercial Applications */}
            <div className="lg:col-span-5 space-y-6">
              <div>
                <h2 className="font-serif-display text-2xl font-semibold text-[#292426] mb-3">
                  Technical Specifications
                </h2>
                <div className="border border-[#EAD9D6] rounded-xl overflow-hidden">
                  <table className="w-full text-sm">
                    <tbody className="divide-y divide-[#EFE3E1]">
                      {specs.map((s) => (
                        <tr key={s.id} className="bg-white">
                          <td className="px-4 py-3 font-medium text-[#292426] bg-[#FAF2F1]/50 w-1/2">{s.spec_key}</td>
                          <td className="px-4 py-3 text-[#777174] tabular-nums">
                            {s.spec_value} {s.unit}
                          </td>
                        </tr>
                      ))}
                      {specs.length === 0 && (
                        <tr>
                          <td className="px-4 py-4 text-xs text-[#777174]">
                            Batch laboratory specifications provided per lot upon export inquiry.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {applications.length > 0 && (
                <div className="bg-[#FAF2F1]/60 border border-[#EAD9D6] rounded-xl p-6 space-y-3">
                  <h3 className="font-serif-display text-xl font-semibold text-[#292426]">
                    {isEdibleCategory
                      ? 'Food Applications & Recommended Uses'
                      : 'Commercial & Recommended Applications'}
                  </h3>
                  <ul className="space-y-2 text-sm text-[#777174]">
                    {applications.map((app, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-[#6E202A] shrink-0 mt-0.5" />
                        <span>{app}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Export, Logistics & Verified QA Documentation */}
          <div className="bg-[#FAF2F1]/60 border border-[#EAD9D6] rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EAD9D6] pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#BD7770]">
                  EXPORT & VERIFIED COMPLIANCE
                </p>
                <h2 className="font-serif-display text-2xl sm:text-3xl font-semibold text-[#292426] mt-1">
                  Export Logistics & Trade Documentation
                </h2>
              </div>
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#EAD9D6] bg-white text-xs font-semibold text-[#6E202A] hover:bg-[#FAF2F1]"
              >
                <Globe className="w-3.5 h-3.5" /> Contact Export Desk
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 text-xs">
              <div className="bg-white border border-[#EAD9D6] rounded-xl p-4 space-y-1.5">
                <div className="font-semibold text-[#6E202A] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" /> Origin & HS Classification
                </div>
                <p className="text-[#292426]">
                  <strong>Origin:</strong> {expSpecs?.origin || product.origin}
                </p>
                <p className="text-[#777174]">
                  <strong className="text-[#292426]">HS Code:</strong>{' '}
                  {expSpecs?.isVerifiedHsCode && expSpecs.hsCode
                    ? expSpecs.hsCode
                    : 'Verified HS classification confirmed per destination customs schedule upon inquiry'}
                </p>
              </div>

              <div className="bg-white border border-[#EAD9D6] rounded-xl p-4 space-y-1.5">
                <div className="font-semibold text-[#6E202A] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" /> Weight & Carton Dimensions
                </div>
                <p className="text-[#292426]">
                  <strong>Net / Gross:</strong> {expSpecs?.netWeightPerUnit || 'Per selected packaging'} /{' '}
                  {expSpecs?.grossWeightPerUnit || 'Quoted on packing list'}
                </p>
                <p className="text-[#777174]">
                  {expSpecs?.cartonSpecs || '5-ply export corrugated cartons'} ·{' '}
                  {expSpecs?.unitsPerCarton || 'Configured per unit weight'}
                </p>
              </div>

              <div className="bg-white border border-[#EAD9D6] rounded-xl p-4 space-y-1.5">
                <div className="font-semibold text-[#6E202A] flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5" /> Palletization & Lead Time
                </div>
                <p className="text-[#292426]">
                  <strong>Pallet Spec:</strong> {expSpecs?.palletization || 'ISPM-15 export heat-treated pallets'}
                </p>
                <p className="text-[#777174]">
                  <strong className="text-[#292426]">Lead Time:</strong> {expSpecs?.leadTime || '14–21 days after PO'}
                </p>
              </div>

              <div className="bg-white border border-[#EAD9D6] rounded-xl p-4 space-y-1.5 md:col-span-2 lg:col-span-3">
                <div className="font-semibold text-[#6E202A] flex items-center gap-1.5">
                  <FileCheck2 className="w-3.5 h-3.5" /> Quality Assurance & Verified Documentation
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1 text-[#777174]">
                  <div>
                    <strong className="text-[#292426] block">Trade Documents</strong>
                    {expSpecs?.tradeDocuments || 'Commercial Invoice, Packing List, Certificate of Origin'}
                  </div>
                  <div>
                    <strong className="text-[#292426] block">
                      {isEdibleCategory ? 'COA & Food Safety Docs' : 'Quality Inspection & Safety Docs'}
                    </strong>
                    {product.qa_documentation ||
                      expSpecs?.foodSafetyDocs ||
                      'Batch quality & inspection certificate provided upon export inquiry'}
                  </div>
                  <div>
                    <strong className="text-[#292426] block">Certifications & Compliance</strong>
                    {expSpecs?.certificationsVerified || 'Verified only where published in Admin Certifications Vault'}{' '}
                    {expSpecs?.countryCompliance ? `· ${expSpecs.countryCompliance}` : ''}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Product-Specific FAQs */}
          {faqs.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#6E202A]" />
                <h2 className="font-serif-display text-2xl sm:text-3xl font-semibold text-[#292426]">
                  Product Export & Usage FAQs
                </h2>
              </div>
              <div className="divide-y divide-[#EAD9D6] border border-[#EAD9D6] rounded-2xl overflow-hidden">
                {faqs.map((faq, idx) => {
                  const isOpen = openFaqIndex === idx;
                  return (
                    <div key={idx} className="bg-white">
                      <button
                        type="button"
                        onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                        className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#FAF2F1]/50 transition-colors"
                      >
                        <span className="text-sm font-semibold text-[#292426]">{faq.question}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#6E202A] shrink-0 transition-transform ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="px-5 pb-4 text-sm text-[#777174] leading-relaxed">{faq.answer}</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Private Label Callout Strip */}
          {product.private_label_enabled !== false && (
            <div className="bg-[#6E202A] text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[#E6B8B3] flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5" /> OEM & PRIVATE LABEL PACKING
                </div>
                <h2 className="font-serif-display text-2xl sm:text-3xl font-semibold">
                  Launch {product.name} Under Your Brand
                </h2>
                <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                  {isEdibleCategory
                    ? 'Minimum retail production starts at 500 pouches or jars per SKU with custom front/back artwork, nutrition facts, barcodes, and export master cartons.'
                    : 'Custom printed sleeves, retail gift boxes, barcode stickers, cord-plug country options, and branded master cartons available across wholesale runs.'}
                </p>
              </div>
              <Link
                to={`/private-label?${privateLabelQuery}`}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-white text-[#6E202A] text-sm font-semibold hover:bg-[#FAF2F1] shrink-0"
              >
                Start Private Label Brief <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </div>

        {/* Related Products */}
        {related.length > 0 && (
          <div className="pt-8 border-t border-[#EFE3E1] space-y-6">
            <h2 className="font-serif-display text-3xl font-semibold text-[#292426]">Related Export Products</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {related.map((rp) => (
                <Link
                  key={rp.id}
                  to={`/products/${rp.slug}`}
                  className="bg-white border border-[#EAD9D6] rounded-xl overflow-hidden hover:shadow-sm transition-shadow"
                >
                  <div className="aspect-[4/3] bg-[#FAF2F1]">
                    <SafeImage src={rp.primary_image} alt={rp.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-4">
                    {rp.sku && <div className="text-[11px] font-mono text-[#BD7770] mb-0.5">{rp.sku}</div>}
                    <h3 className="font-semibold text-sm text-[#292426]">{rp.name}</h3>
                    <p className="text-xs text-[#777174] line-clamp-2 mt-1">{rp.short_description}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
