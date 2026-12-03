import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Cloud,
  FileCheck2,
  Layers,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useFirebase } from '../../context/FirebaseContext';
import { useSite } from '../../context/SiteContext';
import { createCustomizationInquiryInFirestore } from '../../services/edibleBackend';
import { compressImageFileToDataUrl, readArtworkOrImageToDataUrl } from '../../utils/imageUpload';

const PACKAGING_FORMATS = [
  'Stand-up Zipper Pouch',
  'Kraft Paper Pouch',
  'Premium Matte Pouch',
  'Multilayer Food-Grade Pouch',
  'Glass Jar (Acacia / Metal Lid)',
  'PET Plastic Jar',
  'Salt Shaker Bottle / Grinder',
  'Custom Printed Color Box + EPE Foam (Lamps)',
  'E-Commerce Mailer Carton (Individually Boxed)',
  'Partitioned Gift Box (Candle Holders / Serveware)',
  'Shrink-Wrapped Inner Sleeve + Master Carton (Slabs / Blocks)',
  'ISPM-15 Timber Crate + Moisture Liner (Tiles / Bricks)',
  'Frosted Spa Jar / Kraft Bath Pouch',
  'Rope-Ready Shrink Block Pack (Animal Licks)',
  '25 kg Bulk Bag (Custom Branded)',
  '50 kg Bulk Export Bag',
  '1,000 kg FIBC Jumbo Tote',
  'Custom Spec Container / Tin',
];

export const PrivateLabelPage: React.FC = () => {
  const { data } = useSite();
  const { user, signInWithGoogle } = useFirebase();
  const [searchParams] = useSearchParams();

  const categories = useMemo(() => data?.categories || [], [data?.categories]);
  const allProducts = useMemo(
    () => (data?.products || []).filter((p) => p.is_published !== 0),
    [data?.products]
  );

  const paramProductSlug = searchParams.get('product') || '';
  const paramCategorySlug = searchParams.get('category') || '';

  const matchedParamProduct = useMemo(
    () => allProducts.find((p) => p.slug === paramProductSlug) || null,
    [allProducts, paramProductSlug]
  );

  const [categorySlug, setCategorySlug] = useState<string>(
    paramCategorySlug || matchedParamProduct?.category_slug || 'all'
  );
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(() =>
    paramProductSlug ? [paramProductSlug] : []
  );
  const [productQuery, setProductQuery] = useState('');

  useEffect(() => {
    if (matchedParamProduct && !paramCategorySlug) {
      setCategorySlug(matchedParamProduct.category_slug || 'all');
    }
    if (paramProductSlug && selectedSlugs.length === 0) {
      setSelectedSlugs([paramProductSlug]);
    }
  }, [matchedParamProduct, paramCategorySlug, paramProductSlug, selectedSlugs.length]);

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return allProducts.filter((p) => {
      if (categorySlug !== 'all' && p.category_slug !== categorySlug) return false;
      if (q) {
        const hay = `${p.name} ${p.sku || ''} ${p.subcategory || ''} ${p.category_name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allProducts, categorySlug, productQuery]);

  const selectedProductObjects = useMemo(
    () => allProducts.filter((p) => selectedSlugs.includes(p.slug)),
    [allProducts, selectedSlugs]
  );

  const activeCategoryObj = useMemo(
    () => (categorySlug !== 'all' ? categories.find((c) => c.slug === categorySlug) || null : null),
    [categories, categorySlug]
  );

  const isEdibleContext =
    categorySlug === 'edible-himalayan-pink-salt' ||
    selectedProductObjects.some((p) => p.category_slug === 'edible-himalayan-pink-salt');

  const [form, setForm] = useState({
    fullName: '',
    companyName: '',
    businessEmail: '',
    phoneWhatsapp: '',
    country: '',
    destinationPortCity: '',
    brandName: '',
    packagingType: searchParams.get('packaging') || 'Stand-up Zipper Pouch',
    packagingMaterial: 'Export Grade Protective / Food-Contact Packaging',
    weightSize: searchParams.get('size') || 'Standard Retail / Wholesale Spec',
    quantityRequired: '500 Units',
    frontLabelNotes: '',
    backLabelNotes: '',
    foodGradeRequirements:
      'FDA / EU / Destination Compliance Labeling, UPC/EAN Barcodes & Origin Pakistan Mark',
    sampleRequested: true,
    targetLeadTime: '21–28 Days',
    additionalNotes: '',
  });

  const [logoUpload, setLogoUpload] = useState<{ fileName: string; dataUrl: string } | null>(null);
  const [artworkUpload, setArtworkUpload] = useState<{ fileName: string; dataUrl: string } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Private Label & Custom Himalayan Salt Packaging | THE RAYA';
  }, []);

  useEffect(() => {
    if (user && user.emailVerified) {
      setForm((prev) => ({
        ...prev,
        fullName: prev.fullName || user.displayName || '',
        businessEmail: prev.businessEmail || user.email || '',
      }));
    }
  }, [user]);

  const toggleProductSelection = (slug: string) => {
    setSelectedSlugs((prev) => {
      if (prev.includes(slug)) {
        return prev.filter((s) => s !== slug);
      }
      if (prev.length >= 25) return prev;
      return [...prev, slug];
    });
  };

  const isBulkSelected =
    form.packagingType.toLowerCase().includes('bulk') ||
    form.packagingType.toLowerCase().includes('25 kg') ||
    form.packagingType.toLowerCase().includes('50 kg') ||
    form.packagingType.toLowerCase().includes('fibc') ||
    form.packagingType.toLowerCase().includes('crate');
  const moqRecommendation = isBulkSelected
    ? '10 bags / totes / crates minimum wholesale run'
    : '500 pouches/jars (edible/bath) or 20–50 pcs (lamps/bowls/slabs)';

  const handleLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 200000);
      setLogoUpload({ fileName: file.name, dataUrl });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to process brand logo.');
    } finally {
      e.target.value = '';
    }
  };

  const handleArtworkFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const res = await readArtworkOrImageToDataUrl(file, 220000);
      setArtworkUpload(res);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to process artwork file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (
      form.fullName.trim().length < 2 ||
      !form.businessEmail.includes('@') ||
      form.country.trim().length < 2 ||
      form.brandName.trim().length < 1 ||
      !form.quantityRequired.trim()
    ) {
      setSubmitError('Please fill in your name, email, country, brand name, and quantity before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      let activeUser = user;
      if (!activeUser || !activeUser.emailVerified) {
        activeUser = await signInWithGoogle();
      }
      if (!activeUser || !activeUser.emailVerified) {
        setSubmitError('Please sign in with Google to save your private-label specification and files.');
        return;
      }

      const primaryProd = selectedProductObjects[0];
      const chosenCategorySlug =
        activeCategoryObj?.slug || primaryProd?.category_slug || 'all';
      const chosenCategoryName =
        activeCategoryObj?.name || primaryProd?.category_name || 'Multi-Category Salt Program';
      const selectedProductLabels = selectedProductObjects.map((p) =>
        p.sku ? `[${p.sku}] ${p.name}` : p.name
      );

      const res = await createCustomizationInquiryInFirestore({
        fullName: form.fullName,
        companyName: form.companyName,
        businessEmail: form.businessEmail,
        phoneWhatsapp: form.phoneWhatsapp,
        country: form.country,
        brandName: form.brandName,
        categorySlug: chosenCategorySlug,
        categoryName: chosenCategoryName,
        productSlug: primaryProd?.slug || (selectedSlugs[0] || 'custom-program'),
        productName:
          selectedProductObjects.length > 1
            ? `${primaryProd?.name || 'Multiple SKUs'} (+${selectedProductObjects.length - 1} more)`
            : primaryProd?.name || 'Custom Himalayan Salt Program',
        selectedProducts: selectedProductLabels,
        packagingType: form.packagingType,
        packagingMaterial: form.packagingMaterial,
        weightSize: form.weightSize,
        quantityRequired: form.quantityRequired,
        frontLabelNotes: form.frontLabelNotes,
        backLabelNotes: form.backLabelNotes,
        artworkFileName: artworkUpload?.fileName,
        artworkDataUrl: artworkUpload?.dataUrl,
        logoFileName: logoUpload?.fileName,
        logoDataUrl: logoUpload?.dataUrl,
        foodGradeRequirements: form.foodGradeRequirements,
        sampleRequested: form.sampleRequested,
        targetLeadTime: form.targetLeadTime,
        destinationPortCity: form.destinationPortCity,
        additionalNotes: form.additionalNotes,
      });
      setSubmittedRef(res.referenceCode);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Could not save customization inquiry to Cloud Firestore.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white">
      {/* Editorial Hero Banner */}
      <section className="bg-[#FAF2F1] border-b border-[#EAD9D6] py-14 sm:py-18">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-4">
            <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">
              OEM · PRIVATE LABEL · ALL 10 EXPORT CATEGORIES
            </p>
            <h1 className="font-serif-display text-4xl sm:text-5xl font-semibold text-[#292426] leading-tight">
              Launch Your Custom-Branded Himalayan Pink Salt Product Line
            </h1>
            <p className="text-sm sm:text-base text-[#777174] leading-relaxed max-w-2xl">
              Configure OEM packaging across edible pink salt pouches &amp; grinders, EPE-boxed salt lamps,
              partitioned candle holders &amp; serveware, shrink-sleeved cooking slabs, frosted bath jars, animal licks,
              and 25 kg / FIBC sacks directly from source in Pakistan.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3">
              <div className="bg-white border border-[#EAD9D6] rounded-xl p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#BD7770]">Retail Pouches &amp; Spa</div>
                <div className="font-serif-display text-2xl font-semibold text-[#292426] mt-0.5">500 Units</div>
                <div className="text-xs text-[#777174] mt-0.5">Per pouch, jar or shaker SKU</div>
              </div>
              <div className="bg-white border border-[#EAD9D6] rounded-xl p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#BD7770]">Lamps, Bowls &amp; Bulk</div>
                <div className="font-serif-display text-2xl font-semibold text-[#292426] mt-0.5">200 / 10 Min</div>
                <div className="text-xs text-[#777174] mt-0.5">Lamps/Slabs OEM &amp; 10 Bulk Sacks</div>
              </div>
              <div className="bg-white border border-[#EAD9D6] rounded-xl p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#BD7770]">Lead Time</div>
                <div className="font-serif-display text-2xl font-semibold text-[#292426] mt-0.5">18–25 Days</div>
                <div className="text-xs text-[#777174] mt-0.5">After artwork &amp; box approval</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#EAD9D6] rounded-2xl p-6 sm:p-8 space-y-4 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#6E202A]">
              <Layers className="w-4 h-4" />
              Cross-Category Private-Label Scope
            </div>
            <ul className="space-y-3 text-sm text-[#292426]">
              {[
                'Multi-SKU bundling across all 10 categories & 109 standard export products',
                'Custom die-cut retail pouches, EPE gift boxes, sleeve wraps & master cartons',
                'Region-specific UL / UKCA / CE / SAA cord sets & multilingual compliance panels',
                'Pre-production mockup proof & sealed physical sample dispatch via express courier',
                'Container mixing (edible + lamps + serveware + tiles) in unified 20ft/40ft FCL',
              ].map((line, i) => (
                <li key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#777174]">
                  <CheckCircle2 className="w-4 h-4 text-[#6E202A] shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <div className="pt-2 border-t border-[#F2E6E4] flex items-center justify-between text-xs">
              <span className="text-[#777174]">Explore full 109-SKU lineup?</span>
              <Link to="/products" className="font-semibold text-[#6E202A] hover:underline">
                Browse All Products →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Customization Inquiry Form */}
      <section className="max-w-[1040px] mx-auto px-4 sm:px-6 py-12 space-y-8">
        {submittedRef ? (
          <div className="bg-[#FAF2F1] border border-[#EAD9D6] rounded-2xl p-8 sm:p-12 text-center space-y-5">
            <CheckCircle2 className="w-12 h-12 text-[#16A34A] mx-auto" />
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#BD7770]">
              PRIVATE LABEL BRIEF SAVED
            </p>
            <h2 className="font-serif-display text-3xl sm:text-4xl font-semibold text-[#292426]">
              Customization Inquiry Logged for {form.brandName}
            </h2>
            <div className="inline-block bg-white border border-[#EAD9D6] rounded-xl px-6 py-3">
              <div className="text-xs text-[#777174]">Brief Reference Code</div>
              <div className="text-xl font-mono font-semibold text-[#6E202A] mt-0.5">{submittedRef}</div>
            </div>
            <p className="text-sm text-[#777174] max-w-xl mx-auto leading-relaxed">
              Our OEM engineering team has received your specification for{' '}
              <strong>{selectedProductObjects.length || 1} product(s)</strong> (
              <strong>{form.packagingType}</strong>, {form.weightSize}, Qty: {form.quantityRequired})
              {logoUpload || artworkUpload ? ' along with your uploaded brand files' : ''} and will reply within 24 business hours.
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => setSubmittedRef(null)}
                className="px-5 py-2.5 rounded-lg bg-[#6E202A] text-white text-sm font-medium"
              >
                Submit Another Brand Spec
              </button>
              <Link
                to="/products"
                className="px-5 py-2.5 rounded-lg border border-[#EAD9D6] bg-white text-sm font-medium text-[#292426]"
              >
                Return to Export Catalog
              </Link>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="bg-white border border-[#EAD9D6] rounded-2xl p-6 sm:p-10 space-y-8 shadow-xs"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EFE3E1] pb-6">
              <div>
                <h2 className="font-serif-display text-3xl font-semibold text-[#292426]">
                  Custom Packaging &amp; Brand Brief
                </h2>
                <p className="text-xs text-[#777174] mt-1">
                  Select one or multiple products across any category, upload artwork files, and submit directly to our OEM desk.
                </p>
              </div>
              <div className="text-xs px-3.5 py-2 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-[#6E202A] font-medium shrink-0">
                {user?.emailVerified ? `Verified Account: ${user.email}` : 'Google Verification Required on Submit'}
              </div>
            </div>

            {submitError && (
              <div role="alert" className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
                {submitError}
              </div>
            )}
            {uploadError && (
              <div role="alert" className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
                {uploadError}
              </div>
            )}

            {/* Step 1: Brand & Contact Info */}
            <div className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#BD7770]">
                1. Brand Identity &amp; Buyer Contact
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="pl-brand" className="block text-xs font-semibold text-[#292426] mb-1">
                    Brand Name (Printed on Pack) *
                  </label>
                  <input
                    id="pl-brand"
                    type="text"
                    required
                    value={form.brandName}
                    onChange={(e) => setForm({ ...form, brandName: e.target.value })}
                    placeholder="e.g. Alpine Harvest / Lumina Living"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="pl-fullname" className="block text-xs font-semibold text-[#292426] mb-1">
                    Full Name *
                  </label>
                  <input
                    id="pl-fullname"
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="pl-company" className="block text-xs font-semibold text-[#292426] mb-1">
                    Company Legal Name
                  </label>
                  <input
                    id="pl-company"
                    type="text"
                    value={form.companyName}
                    onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="pl-email" className="block text-xs font-semibold text-[#292426] mb-1">
                    Business Email *
                  </label>
                  <input
                    id="pl-email"
                    type="email"
                    required
                    value={form.businessEmail}
                    onChange={(e) => setForm({ ...form, businessEmail: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="pl-phone" className="block text-xs font-semibold text-[#292426] mb-1">
                    Phone / WhatsApp
                  </label>
                  <input
                    id="pl-phone"
                    type="tel"
                    value={form.phoneWhatsapp}
                    onChange={(e) => setForm({ ...form, phoneWhatsapp: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="pl-country" className="block text-xs font-semibold text-[#292426] mb-1">
                    Destination Country *
                  </label>
                  <input
                    id="pl-country"
                    type="text"
                    required
                    value={form.country}
                    onChange={(e) => setForm({ ...form, country: e.target.value })}
                    placeholder="e.g. United Kingdom"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Step 2: Category & Multi-Product Selection + Packaging Configuration */}
            <div className="space-y-5 pt-4 border-t border-[#F2E6E4]">
              <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#BD7770]">
                2. Category, Product Lineup &amp; Packaging Format
              </h3>

              {/* Category & Product Search */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="pl-category" className="block text-xs font-semibold text-[#292426] mb-1">
                    Filter by Category ({categories.length} Categories)
                  </label>
                  <select
                    id="pl-category"
                    value={categorySlug}
                    onChange={(e) => setCategorySlug(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm bg-white"
                  >
                    <option value="all">All Categories ({allProducts.length} SKUs)</option>
                    {categories.map((cat) => (
                      <option key={cat.slug} value={cat.slug}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="pl-product-search" className="block text-xs font-semibold text-[#292426] mb-1">
                    Search Specific SKUs to Bundle
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#777174] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="pl-product-search"
                      type="search"
                      value={productQuery}
                      onChange={(e) => setProductQuery(e.target.value)}
                      placeholder="Filter by SKU or product name (e.g. RY-LM-01)..."
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Multi-Product Selector Box */}
              <div className="border border-[#EAD9D6] rounded-xl bg-[#FAF2F1]/40 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#292426]">
                    Select One or More Products ({selectedSlugs.length} selected / max 25)
                  </span>
                  {selectedSlugs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedSlugs([])}
                      className="text-[#6E202A] hover:underline font-medium"
                    >
                      Clear selection
                    </button>
                  )}
                </div>

                {selectedProductObjects.length > 0 && (
                  <div className="flex flex-wrap gap-1.5" data-testid="selected-products-summary">
                    {selectedProductObjects.map((sp) => (
                      <span
                        key={sp.slug}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-[#EAD9D6] text-[11px] font-medium text-[#292426]"
                      >
                        {sp.sku && <span className="font-mono text-[#6E202A]">{sp.sku}</span>}
                        <span className="truncate max-w-[200px]">{sp.name}</span>
                        <button
                          type="button"
                          onClick={() => toggleProductSelection(sp.slug)}
                          aria-label={`Remove ${sp.name}`}
                          className="text-[#777174] hover:text-[#6E202A]"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div
                  data-testid="pl-multi-products"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1"
                >
                  {filteredProducts.map((p) => {
                    const checked = selectedSlugs.includes(p.slug);
                    return (
                      <label
                        key={p.slug}
                        className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                          checked
                            ? 'bg-white border-[#6E202A] ring-1 ring-[#6E202A]'
                            : 'bg-white/80 border-[#EAD9D6] hover:border-[#BD7770]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleProductSelection(p.slug)}
                          className="mt-0.5 accent-[#6E202A]"
                        />
                        <span className="min-w-0">
                          <span className="font-mono text-[10px] font-semibold text-[#6E202A] mr-1.5">
                            {p.sku}
                          </span>
                          <span className="font-medium text-[#292426]">{p.name}</span>
                          <span className="block text-[10px] text-[#777174]">
                            {p.category_name} · MOQ {p.moq}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="pl-pkgtype" className="block text-xs font-semibold text-[#292426] mb-1">
                    Packaging Format *
                  </label>
                  <select
                    id="pl-pkgtype"
                    value={form.packagingType}
                    onChange={(e) => {
                      const nextType = e.target.value;
                      const bulk =
                        nextType.toLowerCase().includes('bulk') ||
                        nextType.toLowerCase().includes('25 kg') ||
                        nextType.toLowerCase().includes('50 kg') ||
                        nextType.toLowerCase().includes('fibc') ||
                        nextType.toLowerCase().includes('crate');
                      setForm({
                        ...form,
                        packagingType: nextType,
                        quantityRequired: bulk ? '10 Bags / Crates' : '500 Units',
                      });
                    }}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm bg-white"
                  >
                    {PACKAGING_FORMATS.map((fmt) => (
                      <option key={fmt} value={fmt}>
                        {fmt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="pl-material" className="block text-xs font-semibold text-[#292426] mb-1">
                    Preferred Material / Finish
                  </label>
                  <input
                    id="pl-material"
                    type="text"
                    value={form.packagingMaterial}
                    onChange={(e) => setForm({ ...form, packagingMaterial: e.target.value })}
                    placeholder="Kraft paper, matte box, EPE foam, ISPM-15 crate..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="pl-weight" className="block text-xs font-semibold text-[#292426] mb-1">
                    Net Weight / Unit Size
                  </label>
                  <input
                    id="pl-weight"
                    type="text"
                    value={form.weightSize}
                    onChange={(e) => setForm({ ...form, weightSize: e.target.value })}
                    placeholder="e.g. 500 g, 2–3 kg lamp, 200x100x25 mm"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="pl-qty" className="block text-xs font-semibold text-[#292426] mb-1">
                    Order Quantity *
                  </label>
                  <input
                    id="pl-qty"
                    type="text"
                    required
                    value={form.quantityRequired}
                    onChange={(e) => setForm({ ...form, quantityRequired: e.target.value })}
                    placeholder={isBulkSelected ? 'Min 10 units' : 'Min 20–500 units'}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
                  />
                  <p className="text-[11px] text-[#777174] mt-1">MOQ Guide: {moqRecommendation}</p>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="pl-leadtime" className="block text-xs font-semibold text-[#292426] mb-1">
                    Target Lead Time / Delivery Window
                  </label>
                  <input
                    id="pl-leadtime"
                    type="text"
                    value={form.targetLeadTime}
                    onChange={(e) => setForm({ ...form, targetLeadTime: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Step 3: Artwork, Logo Upload & Compliance Specifications */}
            <div className="space-y-4 pt-4 border-t border-[#F2E6E4]">
              <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#BD7770]">
                3. Logo, Die-Line Artwork &amp; Compliance Requirements
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Brand Logo Upload */}
                <div className="p-4 rounded-xl border border-dashed border-[#D8B6B2] bg-[#FAF2F1]/60 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#292426] flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-[#6E202A]" />
                      Brand Logo Upload (PNG / JPG / WebP)
                    </span>
                    {logoUpload && (
                      <button
                        type="button"
                        onClick={() => setLogoUpload(null)}
                        className="text-[11px] text-rose-700 hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  {logoUpload ? (
                    <div className="flex items-center gap-3">
                      <img
                        src={logoUpload.dataUrl}
                        alt="Uploaded brand logo preview"
                        className="w-16 h-16 object-contain rounded-lg bg-white border border-[#EAD9D6] p-1"
                      />
                      <div className="text-xs text-[#292426] truncate">{logoUpload.fileName}</div>
                    </div>
                  ) : (
                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-[#EAD9D6] text-xs font-medium text-[#6E202A] cursor-pointer hover:bg-[#FAF2F1]">
                      <Upload className="w-3.5 h-3.5" />
                      Upload Brand Logo
                      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogoFile} className="hidden" />
                    </label>
                  )}
                </div>

                {/* Label Artwork / Die-line Upload */}
                <div className="p-4 rounded-xl border border-dashed border-[#D8B6B2] bg-[#FAF2F1]/60 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#292426] flex items-center gap-1.5">
                      <FileCheck2 className="w-4 h-4 text-[#6E202A]" />
                      Packaging Artwork / Die-Line Preview (Image or PDF)
                    </span>
                    {artworkUpload && (
                      <button
                        type="button"
                        onClick={() => setArtworkUpload(null)}
                        className="text-[11px] text-rose-700 hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  {artworkUpload ? (
                    <div className="flex items-center gap-3">
                      {artworkUpload.dataUrl.startsWith('data:image/') ? (
                        <img
                          src={artworkUpload.dataUrl}
                          alt="Uploaded label artwork"
                          className="w-16 h-16 object-cover rounded-lg border border-[#EAD9D6]"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-lg bg-white border border-[#EAD9D6] flex items-center justify-center text-xs font-bold text-[#6E202A]">
                          PDF
                        </div>
                      )}
                      <div className="text-xs text-[#292426] truncate">{artworkUpload.fileName}</div>
                    </div>
                  ) : (
                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-[#EAD9D6] text-xs font-medium text-[#6E202A] cursor-pointer hover:bg-[#FAF2F1]">
                      <Upload className="w-3.5 h-3.5" />
                      Upload Artwork / PDF
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,application/pdf"
                        onChange={handleArtworkFile}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="pl-frontlabel" className="block text-xs font-semibold text-[#292426] mb-1">
                    Front Box / Label Design Notes
                  </label>
                  <textarea
                    id="pl-frontlabel"
                    rows={3}
                    value={form.frontLabelNotes}
                    onChange={(e) => setForm({ ...form, frontLabelNotes: e.target.value })}
                    placeholder="Product title typography, matte/foil finish, die-cut window, box insert styling..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="pl-backlabel" className="block text-xs font-semibold text-[#292426] mb-1">
                    Back Panel, Electrical / Care &amp; Barcode Copy
                  </label>
                  <textarea
                    id="pl-backlabel"
                    rows={3}
                    value={form.backLabelNotes}
                    onChange={(e) => setForm({ ...form, backLabelNotes: e.target.value })}
                    placeholder="Nutrition Facts or lamp UL/CE plug ratings, care instructions, EAN/UPC barcode space, importer address..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="pl-foodgrade" className="block text-xs font-semibold text-[#292426] mb-1">
                    {isEdibleContext
                      ? 'Food-Grade Packaging & Regulatory Compliance'
                      : 'Safety, Electrical Plug & Compliance Spec'}
                  </label>
                  <input
                    id="pl-foodgrade"
                    type="text"
                    value={form.foodGradeRequirements}
                    onChange={(e) => setForm({ ...form, foodGradeRequirements: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="pl-port" className="block text-xs font-semibold text-[#292426] mb-1">
                    Destination Port / City
                  </label>
                  <input
                    id="pl-port"
                    type="text"
                    value={form.destinationPortCity}
                    onChange={(e) => setForm({ ...form, destinationPortCity: e.target.value })}
                    placeholder="e.g. London Gateway / Los Angeles / Dubai Jebel Ali"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 p-4 rounded-xl bg-[#FAF2F1] border border-[#EAD9D6]">
                <input
                  id="pl-sample"
                  type="checkbox"
                  checked={form.sampleRequested}
                  onChange={(e) => setForm({ ...form, sampleRequested: e.target.checked })}
                  className="w-4 h-4 accent-[#6E202A]"
                />
                <label htmlFor="pl-sample" className="text-sm font-medium text-[#292426]">
                  Request Pre-Production Physical Sample Pack (salt grade/hardware sample + packaging mockup)
                </label>
              </div>

              <div>
                <label htmlFor="pl-notes" className="block text-xs font-semibold text-[#292426] mb-1">
                  Additional Project Notes
                </label>
                <textarea
                  id="pl-notes"
                  rows={3}
                  value={form.additionalNotes}
                  onChange={(e) => setForm({ ...form, additionalNotes: e.target.value })}
                  placeholder="Multi-SKU container consolidation, seasonal retail launch schedule, master carton printing..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-[#EFE3E1]">
              <div className="flex items-center gap-2 text-xs text-[#777174]">
                <ShieldCheck className="w-4 h-4 text-[#6E202A]" />
                <span>Saved securely to THE RAYA Private Label Desk with NDA confidentiality.</span>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-lg bg-[#6E202A] hover:bg-[#581820] text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {!user?.emailVerified && <Cloud className="w-4 h-4" />}
                {submitting ? 'Saving Brief...' : 'Submit Private Label Inquiry'}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
};
