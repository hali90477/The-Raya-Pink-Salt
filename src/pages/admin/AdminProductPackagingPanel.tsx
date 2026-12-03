import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  ImagePlus,
  Package,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { SafeImage } from '../../components/SafeImage';
import { useFirebase } from '../../context/FirebaseContext';
import { useSite } from '../../context/SiteContext';
import {
  deleteProductPackagingFromFirestore,
  listProductPackagingFromFirestore,
  saveProductPackagingToFirestore,
  syncFullCatalogAndShippingToFirestore,
} from '../../services/edibleBackend';
import { listAllProductsForAdmin, type AdminProductRecord } from '../../services/firestoreBackend';
import type {
  PackagingImageItem,
  PackagingImageView,
  PackagingSizeRule,
  ProductPackagingItem,
} from '../../types/raya';
import { compressImageFileToDataUrl, isSafeCategoryImageUrl } from '../../utils/imageUpload';
import {
  getDefaultMoqForPackagingType,
  getDefaultMoqUnitForPackagingType,
} from '../../utils/packagingHelpers';

const VIEW_LABELS: Array<{ view: PackagingImageView; label: string }> = [
  { view: 'front', label: 'Front View' },
  { view: 'back', label: 'Back View' },
  { view: 'side', label: 'Side View' },
  { view: 'detail', label: 'Close-Up / Seal' },
];

export const AdminProductPackagingPanel: React.FC = () => {
  const { isRootAdmin } = useFirebase();
  const { data: siteData, refreshBootstrap } = useSite();

  const [products, setProducts] = useState<AdminProductRecord[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [productSearch, setProductSearch] = useState<string>('');
  const [selectedProductSlug, setSelectedProductSlug] = useState<string>('himalayan-pink-salt-extra-fine');
  const [items, setItems] = useState<ProductPackagingItem[]>([]);
  const [editing, setEditing] = useState<ProductPackagingItem | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [uploadingView, setUploadingView] = useState<PackagingImageView | null>(null);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [prods, pkgs] = await Promise.all([
        listAllProductsForAdmin(isRootAdmin),
        listProductPackagingFromFirestore(undefined, true),
      ]);
      setProducts(prods);
      setItems(pkgs);
      if (prods.length > 0 && !prods.some((p) => p.slug === selectedProductSlug)) {
        const edible = prods.find((p) => p.category_slug === 'edible-himalayan-pink-salt') || prods[0];
        setSelectedProductSlug(edible.slug);
      }
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to load packaging records.');
    }
  }, [isRootAdmin, selectedProductSlug]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const categories = useMemo(() => {
    if (siteData?.categories && siteData.categories.length > 0) return siteData.categories;
    const seen = new Map<string, string>();
    for (const p of products) {
      if (p.category_slug && !seen.has(p.category_slug)) {
        seen.set(p.category_slug, p.category_name || p.category_slug);
      }
    }
    return Array.from(seen.entries()).map(([slug, name]) => ({ slug, name }));
  }, [siteData?.categories, products]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category_slug !== categoryFilter) return false;
      if (!q) return true;
      return `${p.sku || ''} ${p.name} ${p.slug} ${p.subcategory || ''}`.toLowerCase().includes(q);
    });
  }, [products, categoryFilter, productSearch]);

  useEffect(() => {
    if (filteredProducts.length > 0 && !filteredProducts.some((p) => p.slug === selectedProductSlug)) {
      setSelectedProductSlug(filteredProducts[0].slug);
    }
  }, [filteredProducts, selectedProductSlug]);

  const filteredItems = useMemo(
    () => items.filter((it) => it.productSlug === selectedProductSlug).sort((a, b) => a.sortOrder - b.sortOrder),
    [items, selectedProductSlug]
  );

  const openEditor = (pkg?: ProductPackagingItem) => {
    setErrMsg(null);
    setMsg(null);
    if (!pkg) {
      setIsNew(true);
      setEditing({
        slug: '',
        productSlug: selectedProductSlug,
        name: '',
        packagingType: 'retail',
        material: 'Food-Grade BOPP / PE Moisture Barrier',
        weightsAvailable: ['250 g', '500 g', '1 kg'],
        defaultWeight: '500 g',
        weightKg: 0.5,
        dimensions: '160 × 230 + 90 mm',
        description: '',
        images: [],
        moq: 500,
        moqUnit: 'packets',
        moqBySize: [
          { sizeLabel: '250 g', moq: 500, weightKg: 0.25 },
          { sizeLabel: '500 g', moq: 500, weightKg: 0.5 },
          { sizeLabel: '1 kg', moq: 500, weightKg: 1.0 },
        ],
        pricingMode: 'quote',
        customBrandingAvailable: true,
        privateLabelAvailable: true,
        specifications: [],
        sortOrder: filteredItems.length + 1,
        isActive: true,
      });
      return;
    }
    setIsNew(false);
    setEditing(JSON.parse(JSON.stringify(pkg)) as ProductPackagingItem);
  };

  const handlePackagingTypeChange = (nextType: 'retail' | 'bulk' | 'custom') => {
    if (!editing) return;
    const defaultMoq = getDefaultMoqForPackagingType(nextType);
    const defaultUnit = getDefaultMoqUnitForPackagingType(nextType, editing.name);
    setEditing({
      ...editing,
      packagingType: nextType,
      moq: defaultMoq,
      moqUnit: defaultUnit,
      weightKg: nextType === 'bulk' ? 25 : 0.5,
    });
  };

  const handleUploadViewImage = async (view: PackagingImageView, file: File | undefined) => {
    if (!file || !editing) return;
    setUploadingView(view);
    setErrMsg(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 90000);
      const nextImages: PackagingImageItem[] = [
        ...editing.images.filter((i) => i.view !== view),
        { view, url: dataUrl, alt: `${editing.name || editing.productSlug} ${view} view` },
      ];
      setEditing({ ...editing, images: nextImages });
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to compress packaging photo.');
    } finally {
      setUploadingView(null);
    }
  };

  const setViewImageUrl = (view: PackagingImageView, url: string) => {
    if (!editing) return;
    if (!url.trim()) {
      setEditing({
        ...editing,
        images: editing.images.filter((i) => i.view !== view),
      });
      return;
    }
    const existing = editing.images.filter((i) => i.view !== view);
    setEditing({
      ...editing,
      images: [
        ...existing,
        { view, url: url.trim(), alt: `${editing.name || editing.productSlug} ${view} view` },
      ],
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setErrMsg(null);
    setMsg(null);
    try {
      for (const img of editing.images) {
        if (img.url && !isSafeCategoryImageUrl(img.url, 120000)) {
          throw new Error(`Invalid image for ${img.view} view. Upload a compressed file (<120 KB) or HTTPS URL.`);
        }
      }
      const weights = editing.moqBySize.length > 0
        ? editing.moqBySize.map((r) => r.sizeLabel).filter(Boolean)
        : editing.weightsAvailable;
      await saveProductPackagingToFirestore({
        ...editing,
        slug: isNew ? undefined : editing.slug,
        weightsAvailable: weights,
        defaultWeight: editing.defaultWeight || weights[0] || 'Standard',
      });
      setMsg(`Saved "${editing.name}" packaging configuration to Firestore.`);
      setEditing(null);
      await loadData();
      await refreshBootstrap();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to save packaging option.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (slug: string, name: string) => {
    setErrMsg(null);
    setMsg(null);
    try {
      await deleteProductPackagingFromFirestore(slug);
      setMsg(`Removed "${name}" packaging configuration.`);
      await loadData();
      await refreshBootstrap();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to delete packaging configuration.');
    }
  };

  const handleSyncDefaults = async () => {
    setSyncing(true);
    setErrMsg(null);
    setMsg(null);
    try {
      const res = await syncFullCatalogAndShippingToFirestore(false);
      setMsg(
        `Synced Full Catalog to Firestore: ${res.categoriesSynced} categories, ${res.productsSynced} SKUs, ${res.packagingSynced} packaging configs, ${res.shippingRatesSynced} shipping lanes.`
      );
      await loadData();
      await refreshBootstrap();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to sync default packaging.');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">
            Product-Specific Packaging &amp; Multi-View Images
          </h2>
          <p className="text-xs text-[#777174]">
            Configure retail pouches/jars (MOQ 500) and bulk export sacks (MOQ 10) per product with Front, Back, Side, and Close-Up images.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSyncDefaults()}
            className="px-3.5 py-2 rounded-lg border border-[#EAD9D6] bg-white text-xs font-semibold text-[#6E202A] hover:bg-[#FAF2F1] disabled:opacity-60"
          >
            {syncing ? 'Syncing Firestore...' : 'Sync Full 109-Product Packagings'}
          </button>
          <button
            type="button"
            onClick={() => openEditor()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#6E202A] text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" /> Add Packaging Option
          </button>
        </div>
      </div>

      {errMsg && (
        <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
          {errMsg}
        </div>
      )}
      {msg && (
        <div className="p-3 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs text-[#6E202A]">{msg}</div>
      )}

      {/* Category Filter + SKU Search + Product Selector */}
      <div className="bg-white border border-[#EAD9D6] rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4">
            <label htmlFor="admin-pkg-cat" className="block text-[10px] font-semibold uppercase tracking-wider text-[#777174] mb-1">
              Filter by Category
            </label>
            <select
              id="admin-pkg-cat"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] text-xs bg-white"
            >
              <option value="all">All 10 Categories ({products.length} SKUs)</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name} ({products.filter((p) => p.category_slug === c.slug).length})
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-4">
            <label htmlFor="admin-pkg-search" className="block text-[10px] font-semibold uppercase tracking-wider text-[#777174] mb-1">
              Search SKU or Product
            </label>
            <input
              id="admin-pkg-search"
              type="search"
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              placeholder="e.g. RY-LM-03 or Pyramid"
              className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] text-xs bg-white"
            />
          </div>
          <div className="md:col-span-4">
            <label htmlFor="admin-pkg-prod" className="block text-[10px] font-semibold uppercase tracking-wider text-[#777174] mb-1">
              Selected Product ({filteredProducts.length} shown)
            </label>
            <select
              id="admin-pkg-prod"
              value={selectedProductSlug}
              onChange={(e) => setSelectedProductSlug(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] text-xs bg-white"
            >
              {filteredProducts.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.sku ? `[${p.sku}] ` : ''}{p.name}
                </option>
              ))}
              {filteredProducts.length === 0 && <option value="">No matching SKUs</option>}
            </select>
          </div>
        </div>
        <div className="flex items-center justify-between text-xs text-[#777174] pt-1 border-t border-[#F4EAE8]">
          <span className="inline-flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5 text-[#6E202A]" />
            Showing packaging variants for <strong className="text-[#292426]">{products.find((p) => p.slug === selectedProductSlug)?.name || selectedProductSlug}</strong>
          </span>
          <span className="tabular-nums font-medium text-[#6E202A]">{filteredItems.length} packaging options</span>
        </div>
      </div>

      {/* Packaging Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredItems.map((pk) => {
          const frontImg = pk.images.find((i) => i.view === 'front')?.url || pk.images[0]?.url || '';
          return (
            <div
              key={pk.slug}
              className="bg-white border border-[#EAD9D6] rounded-xl overflow-hidden flex flex-col"
            >
              <div className="aspect-[16/10] bg-[#FAF2F1] relative flex items-center justify-center">
                {frontImg ? (
                  <SafeImage src={frontImg} alt={pk.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="text-center p-4">
                    <ImagePlus className="w-7 h-7 text-[#BD7770] mx-auto mb-1" />
                    <div className="text-[11px] font-medium text-[#777174]">No front image uploaded yet</div>
                  </div>
                )}
                <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-white/95 border border-[#EAD9D6] text-[10px] font-semibold uppercase text-[#6E202A]">
                  {pk.packagingType}
                </span>
                <span
                  className={`absolute top-2.5 right-2.5 px-2 py-0.5 rounded text-[10px] font-semibold ${
                    pk.isActive ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-stone-100 text-stone-600'
                  }`}
                >
                  {pk.isActive ? 'Active' : 'Disabled'}
                </span>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-1">
                  <h3 className="font-serif-display text-lg font-semibold text-[#292426]">{pk.name}</h3>
                  <div className="text-[11px] text-[#777174]">
                    MOQ: <strong className="text-[#6E202A]">{pk.moq} {pk.moqUnit}</strong> · Views uploaded:{' '}
                    <strong>{pk.images.length}/4</strong>
                  </div>
                  <div className="text-[11px] text-[#777174] truncate">
                    Sizes: {pk.weightsAvailable.join(', ')}
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#EFE3E1]">
                  <button
                    type="button"
                    onClick={() => openEditor(pk)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#6E202A] hover:underline"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Configure &amp; Upload Views
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(pk.slug, pk.name)}
                    aria-label={`Delete ${pk.name}`}
                    className="text-rose-600 hover:text-rose-800 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Editor Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSave}
            className="bg-white border border-[#EAD9D6] rounded-2xl max-w-3xl w-full p-6 space-y-5 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[#EFE3E1] pb-3">
              <h3 className="font-serif-display text-2xl font-semibold text-[#292426]">
                {isNew ? 'Add Product Packaging Format' : `Edit ${editing.name}`}
              </h3>
              <button type="button" onClick={() => setEditing(null)} aria-label="Close packaging modal">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Packaging Name *</label>
                <input
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  placeholder="e.g. Stand-up Zipper Pouch"
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Packaging Type (Auto-Sets Default MOQ)</label>
                <select
                  value={editing.packagingType}
                  onChange={(e) => handlePackagingTypeChange(e.target.value as 'retail' | 'bulk' | 'custom')}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white"
                >
                  <option value="retail">Retail Packaging (Default MOQ 500)</option>
                  <option value="bulk">Bulk Packaging (Default MOQ 10)</option>
                  <option value="custom">Custom Private-Label Format (Default MOQ 500)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Default MOQ *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editing.moq}
                  onChange={(e) => setEditing({ ...editing, moq: Math.max(1, Number(e.target.value) || 1) })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">MOQ Unit Label</label>
                <input
                  value={editing.moqUnit}
                  onChange={(e) => setEditing({ ...editing, moqUnit: e.target.value })}
                  placeholder="packets / jars / bags / totes"
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Material</label>
                <input
                  value={editing.material}
                  onChange={(e) => setEditing({ ...editing, material: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Dimensions</label>
                <input
                  value={editing.dimensions}
                  onChange={(e) => setEditing({ ...editing, dimensions: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Pricing Mode</label>
                <select
                  value={editing.pricingMode}
                  onChange={(e) => setEditing({ ...editing, pricingMode: e.target.value as 'quote' | 'fixed' })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white"
                >
                  <option value="quote">Custom Export Quote Only</option>
                  <option value="fixed">Display Guide Unit Price (USD)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Unit Price (USD, optional)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editing.unitPriceUsd ?? ''}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      unitPriceUsd: e.target.value === '' ? undefined : Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="block font-semibold mb-1">Packaging Description</label>
              <textarea
                rows={2}
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
              />
            </div>

            {/* Per-Size Weights & MOQs */}
            <div className="space-y-2 text-xs border-t border-[#EFE3E1] pt-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#292426]">Available Net Weights &amp; Per-Size MOQ Rules</span>
                <button
                  type="button"
                  onClick={() =>
                    setEditing({
                      ...editing,
                      moqBySize: [
                        ...editing.moqBySize,
                        { sizeLabel: '500 g', moq: editing.moq, weightKg: 0.5 },
                      ],
                    })
                  }
                  className="text-[#6E202A] font-semibold hover:underline"
                >
                  + Add Size Row
                </button>
              </div>
              {editing.moqBySize.map((rule: PackagingSizeRule, idx: number) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    placeholder="Size (e.g. 500 g)"
                    value={rule.sizeLabel}
                    onChange={(e) => {
                      const next = [...editing.moqBySize];
                      next[idx] = { ...rule, sizeLabel: e.target.value };
                      setEditing({ ...editing, moqBySize: next });
                    }}
                    className="col-span-4 px-2.5 py-1.5 rounded border border-[#EAD9D6]"
                  />
                  <input
                    type="number"
                    min={1}
                    placeholder="MOQ"
                    value={rule.moq}
                    onChange={(e) => {
                      const next = [...editing.moqBySize];
                      next[idx] = { ...rule, moq: Math.max(1, Number(e.target.value) || 1) };
                      setEditing({ ...editing, moqBySize: next });
                    }}
                    className="col-span-3 px-2.5 py-1.5 rounded border border-[#EAD9D6]"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min={0.01}
                    placeholder="Weight (kg)"
                    value={rule.weightKg}
                    onChange={(e) => {
                      const next = [...editing.moqBySize];
                      next[idx] = { ...rule, weightKg: Math.max(0.01, Number(e.target.value) || 0.5) };
                      setEditing({ ...editing, moqBySize: next });
                    }}
                    className="col-span-4 px-2.5 py-1.5 rounded border border-[#EAD9D6]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        moqBySize: editing.moqBySize.filter((_, i) => i !== idx),
                      })
                    }
                    className="col-span-1 text-rose-600 flex justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Separate Packaging Multi-View Image Uploads */}
            <div className="space-y-3 border-t border-[#EFE3E1] pt-3">
              <div>
                <div className="text-xs font-semibold text-[#292426]">
                  Packaging View Images (Front / Back / Side / Close-Up)
                </div>
                <p className="text-[11px] text-[#777174]">
                  Each view uses its own image. Unconfigured views cleanly display an upload placeholder on product pages instead of mismatched images.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {VIEW_LABELS.map(({ view, label }) => {
                  const currentImg = editing.images.find((i) => i.view === view)?.url || '';
                  return (
                    <div key={view} className="border border-[#EAD9D6] rounded-xl p-3 space-y-2 bg-[#FAF2F1]/40">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#6E202A]">{label}</span>
                        {currentImg && (
                          <button
                            type="button"
                            onClick={() => setViewImageUrl(view, '')}
                            className="text-[11px] text-rose-700 hover:underline"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      <div className="aspect-[16/9] rounded-lg bg-white border border-[#EFE3E1] overflow-hidden flex items-center justify-center">
                        {currentImg ? (
                          <SafeImage src={currentImg} alt={label} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-[11px] text-[#777174]">Empty View Slot</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#6E202A] text-white text-[11px] font-semibold cursor-pointer shrink-0">
                          <Upload className="w-3 h-3" />
                          {uploadingView === view ? 'Compressing...' : 'Upload Photo'}
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              void handleUploadViewImage(view, f);
                            }}
                            className="sr-only"
                          />
                        </label>
                        <input
                          type="text"
                          value={currentImg.startsWith('data:') ? '[Compressed upload ready]' : currentImg}
                          onChange={(e) => setViewImageUrl(view, e.target.value)}
                          placeholder="Or paste URL..."
                          className="w-full px-2.5 py-1 rounded border border-[#EAD9D6] bg-white text-[11px]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-xs pt-1">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editing.customBrandingAvailable}
                  onChange={(e) => setEditing({ ...editing, customBrandingAvailable: e.target.checked })}
                />
                Custom Branding Available
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editing.privateLabelAvailable}
                  onChange={(e) => setEditing({ ...editing, privateLabelAvailable: e.target.checked })}
                />
                Private Label Ready
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editing.isActive}
                  onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })}
                />
                Active on Product Pages
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#EFE3E1]">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-lg border border-[#EAD9D6] text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#6E202A] text-white text-xs font-semibold disabled:opacity-60"
              >
                <Check className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save Packaging Option'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
