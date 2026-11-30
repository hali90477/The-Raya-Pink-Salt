import React, { useCallback, useEffect, useState } from 'react';
import {
  Download,
  Edit3,
  Eye,
  FilePlus2,
  Mail,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useFirebase, type CloudInquiry, type CloudQuotation } from '../../context/FirebaseContext';
import { useSite } from '../../context/SiteContext';
import {
  deleteCategoryFromFirestore,
  deleteExportDestinationFromFirestore,
  deleteInquiryFromFirestore,
  deletePackagingOptionFromFirestore,
  deleteProductFromFirestore,
  listAllBlogPostsForAdmin,
  listAllCategoriesForAdmin,
  listAllExportDestinationsForAdmin,
  listAllPackagingOptionsForAdmin,
  listAllProductsForAdmin,
  saveCategoryToFirestore,
  saveExportDestinationToFirestore,
  savePackagingOptionToFirestore,
  saveProductToFirestore,
  type AdminProductRecord,
  type ProductSpecItem,
} from '../../services/firestoreBackend';
import {
  buildCsv,
  computeLineTotal,
  computeQuotationTotals,
  formatMoney,
  slugifyText,
} from '../../utils/exportCalculations';
import { downloadQuotationPdf, type QuotationPdfPayload } from '../../utils/pdfGenerator';

// =======================================
// 1. DASHBOARD OVERVIEW
// =======================================
export const AdminOverviewPanel: React.FC<{ onNavigate: (tab: string) => void }> = ({ onNavigate }) => {
  const { isRootAdmin, listAllFirestoreInquiries, listAllFirestoreQuotations } = useFirebase();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalProducts: 0,
    totalCategories: 0,
    totalInquiries: 0,
    newInquiries: 0,
    pendingQuotes: 0,
    publishedArticles: 0,
  });
  const [recentInquiries, setRecentInquiries] = useState<CloudInquiry[]>([]);
  const [products, setProducts] = useState<AdminProductRecord[]>([]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const [prods, cats, inqs, quotes, posts] = await Promise.all([
          listAllProductsForAdmin(isRootAdmin),
          listAllCategoriesForAdmin(isRootAdmin),
          listAllFirestoreInquiries().catch(() => []),
          listAllFirestoreQuotations().catch(() => []),
          listAllBlogPostsForAdmin(isRootAdmin),
        ]);
        if (!active) return;
        setProducts(prods);
        setRecentInquiries(inqs.slice(0, 6));
        setStats({
          totalProducts: prods.length,
          totalCategories: cats.length,
          totalInquiries: inqs.length,
          newInquiries: inqs.filter((i) => i.status === 'New').length,
          pendingQuotes: quotes.filter((q) => q.status === 'Draft' || q.status === 'Sent').length,
          publishedArticles: posts.filter((p) => p.status === 'published').length,
        });
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [isRootAdmin, listAllFirestoreInquiries, listAllFirestoreQuotations]);

  if (loading) return <div className="p-6 text-sm text-[#777174]">Loading Cloud Firestore metrics...</div>;

  const kpis = [
    { label: 'Total Products', value: stats.totalProducts, tab: 'products' },
    { label: 'Product Categories', value: stats.totalCategories, tab: 'products' },
    { label: 'Total Inquiries', value: stats.totalInquiries, tab: 'inquiries' },
    { label: 'New Inquiries', value: stats.newInquiries, tab: 'inquiries' },
    { label: 'Active Quotes', value: stats.pendingQuotes, tab: 'quotations' },
    { label: 'Published Articles', value: stats.publishedArticles, tab: 'blog' },
  ];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {kpis.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => onNavigate(k.tab)}
            className="text-left bg-white border border-[#EAD9D6] rounded-xl p-4 hover:border-[#BD7770] transition-colors"
          >
            <div className="text-xs text-[#777174]">{k.label}</div>
            <div className="text-2xl font-serif-display font-bold text-[#6E202A] tabular-nums mt-1">{k.value}</div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif-display text-xl font-semibold text-[#292426]">Recent B2B Inquiries</h2>
            <button type="button" onClick={() => onNavigate('inquiries')} className="text-xs text-[#6E202A] font-medium">
              Open CRM →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-[#777174] border-b border-[#EFE3E1]">
                <tr>
                  <th className="py-2 text-left">Ref</th>
                  <th className="py-2 text-left">Company / Buyer</th>
                  <th className="py-2 text-left">Product</th>
                  <th className="py-2 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4EAE8]">
                {recentInquiries.map((inq) => (
                  <tr key={inq.id}>
                    <td className="py-2.5 font-mono text-[#6E202A]">{inq.referenceCode}</td>
                    <td className="py-2.5">
                      <div className="font-medium text-[#292426]">{inq.companyName || inq.fullName}</div>
                      <div className="text-[11px] text-[#777174]">{inq.country}</div>
                    </td>
                    <td className="py-2.5 text-[#292426]">{inq.productName || 'General'}</td>
                    <td className="py-2.5 font-medium text-[#6E202A]">{inq.status}</td>
                  </tr>
                ))}
                {recentInquiries.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-[#777174]">
                      No inquiries submitted yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-4">
          <h2 className="font-serif-display text-xl font-semibold text-[#292426]">Published Catalog Overview</h2>
          <div className="space-y-2.5">
            {products.slice(0, 6).map((p) => (
              <div
                key={p.slug}
                className="flex items-center justify-between text-xs py-2 border-b border-[#F4EAE8] last:border-0"
              >
                <span className="font-medium text-[#292426] truncate pr-3">{p.name}</span>
                <span className="text-[#777174] shrink-0">{p.moq || '1 FCL'}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// =======================================
// 2. PRODUCTS & CATEGORIES MANAGER
// =======================================
interface ProductEditorState {
  isNew: boolean;
  slug: string;
  name: string;
  category_slug: string;
  short_description: string;
  full_description: string;
  gradesText: string;
  packagingText: string;
  applicationsText: string;
  galleryText: string;
  moq: string;
  origin: string;
  primary_image: string;
  seo_title: string;
  seo_description: string;
  is_published: boolean;
  featured: boolean;
  sort_order: number;
  specifications: ProductSpecItem[];
}

export const AdminProductsPanel: React.FC = () => {
  const { refreshBootstrap } = useSite();
  const { isRootAdmin } = useFirebase();
  const [products, setProducts] = useState<AdminProductRecord[]>([]);
  const [categories, setCategories] = useState<Array<{ id: number; name: string; slug: string }>>([]);
  const [editing, setEditing] = useState<ProductEditorState | null>(null);
  const [newCatName, setNewCatName] = useState('');
  const [confirmDeleteCatSlug, setConfirmDeleteCatSlug] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);

  const load = useCallback(async () => {
    try {
      const [prods, cats] = await Promise.all([
        listAllProductsForAdmin(isRootAdmin),
        listAllCategoriesForAdmin(isRootAdmin),
      ]);
      setProducts(prods);
      setCategories(cats);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to load products from Firestore.');
    }
  }, [isRootAdmin]);

  useEffect(() => {
    void load();
  }, [load]);

  const openEditor = (p?: AdminProductRecord) => {
    setErrMsg(null);
    if (!p) {
      setEditing({
        isNew: true,
        slug: '',
        name: '',
        category_slug: categories[0]?.slug || 'culinary-edible-salt',
        short_description: '',
        full_description: '',
        gradesText: 'Fine (20-50 Mesh), Granules (2-4 mm)',
        packagingText: '25 kg PP Woven Bag, 1,000 kg FIBC Jumbo Bag',
        applicationsText: 'Food processing, Retail grinders',
        galleryText: '/src/assets/images/salt_chunks_blocks_1795883456518.jpg',
        moq: '1 x 20ft FCL (24 MT)',
        origin: 'Khewra Salt Range, Pakistan',
        primary_image: '/src/assets/images/salt_chunks_blocks_1795883456518.jpg',
        seo_title: '',
        seo_description: '',
        is_published: true,
        featured: true,
        sort_order: products.length + 1,
        specifications: [{ spec_key: 'NaCl Purity', spec_value: '97.5 - 98.5', unit: '%' }],
      });
      return;
    }

    const parseArr = (s: string) => {
      try {
        return (JSON.parse(s) as string[]).join(', ');
      } catch {
        return '';
      }
    };

    setEditing({
      isNew: false,
      slug: p.slug,
      name: p.name,
      category_slug: p.category_slug || categories[0]?.slug || '',
      short_description: p.short_description,
      full_description: p.full_description,
      gradesText: parseArr(p.grades_json),
      packagingText: parseArr(p.packaging_options_json),
      applicationsText: parseArr(p.applications_json),
      galleryText: (p.gallery && p.gallery.length > 0 ? p.gallery : [p.primary_image]).filter(Boolean).join(', '),
      moq: p.moq,
      origin: p.origin,
      primary_image: p.primary_image,
      seo_title: p.seo_title || '',
      seo_description: p.seo_description || '',
      is_published: p.is_published === 1,
      featured: p.featured === 1,
      sort_order: p.sort_order || 10,
      specifications: p.specifications || [],
    });
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSavingProduct(true);
    setMsg(null);
    setErrMsg(null);

    const splitCsv = (s: string) =>
      String(s || '')
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);

    const selectedCat = categories.find((c) => c.slug === editing.category_slug);
    const resolvedSlug = editing.slug.trim() || slugifyText(editing.name);
    const gallery = splitCsv(editing.galleryText);
    const primaryImage = editing.primary_image.trim() || gallery[0] || '';

    try {
      await saveProductToFirestore({
        slug: resolvedSlug,
        name: editing.name,
        categorySlug: selectedCat?.slug || editing.category_slug,
        categoryName: selectedCat?.name || editing.category_slug,
        shortDescription: editing.short_description,
        fullDescription: editing.full_description,
        moq: editing.moq,
        origin: editing.origin,
        primaryImage,
        gallery: gallery.length > 0 ? gallery : primaryImage ? [primaryImage] : [],
        grades: splitCsv(editing.gradesText),
        packagingOptions: splitCsv(editing.packagingText),
        applications: splitCsv(editing.applicationsText),
        specifications: editing.specifications.filter(
          (s) => String(s.spec_key || '').trim() && String(s.spec_value || '').trim()
        ),
        seoTitle: editing.seo_title,
        seoDescription: editing.seo_description,
        isPublished: editing.is_published,
        featured: editing.featured,
        sortOrder: editing.sort_order,
      });

      setMsg(
        editing.isNew
          ? `Product "${editing.name}" permanently created in Firebase Firestore.`
          : `Product "${editing.name}" permanently updated in Firebase Firestore.`
      );
      setEditing(null);
      await load();
      await refreshBootstrap();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to save product to Firebase Firestore.');
    } finally {
      setSavingProduct(false);
    }
  };

  const deleteProduct = async (p: AdminProductRecord) => {
    setMsg(null);
    setErrMsg(null);
    try {
      await deleteProductFromFirestore(p.slug);
      setMsg(`Product "${p.name}" deleted from Firebase Firestore.`);
      await load();
      await refreshBootstrap();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to delete product.');
    }
  };

  const addCategory = async () => {
    if (!newCatName.trim()) return;
    setMsg(null);
    setErrMsg(null);
    try {
      await saveCategoryToFirestore({
        name: newCatName.trim(),
        sortOrder: categories.length + 1,
        isActive: true,
      });
      setNewCatName('');
      setMsg('Category saved permanently to Firebase Firestore.');
      await load();
      await refreshBootstrap();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to add category.');
    }
  };

  const deleteCategory = async (slug: string, name: string) => {
    setMsg(null);
    setErrMsg(null);
    try {
      await deleteCategoryFromFirestore(slug);
      setConfirmDeleteCatSlug(null);
      setMsg(`Category "${name}" removed from Firebase Firestore.`);
      await load();
      await refreshBootstrap();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to delete category.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Products &amp; Categories</h2>
          <p className="text-xs text-[#777174]">Manage catalog specifications, grades, MOQ, and SEO metadata live on Firestore.</p>
        </div>
        <button
          type="button"
          onClick={() => openEditor()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6E202A] text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" /> Add Product
        </button>
      </div>

      {errMsg && (
        <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
          {errMsg}
        </div>
      )}
      {msg && <div className="p-3 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs text-[#6E202A]">{msg}</div>}

      {/* Categories Strip */}
      <div className="bg-white border border-[#EAD9D6] rounded-xl p-4 space-y-3">
        <div className="text-xs font-semibold uppercase tracking-wider text-[#777174]">
          Product Categories (Saved in Firebase Firestore)
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          {categories.map((c) => (
            <span
              key={c.slug}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs font-medium text-[#292426]"
            >
              {c.name}
              {confirmDeleteCatSlug === c.slug ? (
                <span className="inline-flex items-center gap-1 ml-1">
                  <button
                    type="button"
                    onClick={() => void deleteCategory(c.slug, c.name)}
                    className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-semibold"
                  >
                    Remove
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteCatSlug(null)}
                    className="px-1.5 py-0.5 rounded border border-[#EAD9D6] bg-white text-[10px]"
                  >
                    Cancel
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteCatSlug(c.slug)}
                  className="text-rose-600 hover:text-rose-800 p-0.5 rounded transition-colors"
                  title={`Delete category ${c.name}`}
                  aria-label={`Delete category ${c.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </span>
          ))}
          <div className="flex items-center gap-2 ml-auto">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="New category name"
              className="px-3 py-1.5 rounded-lg border border-[#EAD9D6] text-xs"
            />
            <button
              type="button"
              onClick={() => void addCategory()}
              className="px-3 py-1.5 rounded-lg bg-[#292426] text-white text-xs"
            >
              Add Category
            </button>
          </div>
        </div>
      </div>

      {/* Product Table */}
      <div className="bg-white border border-[#EAD9D6] rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#FAF2F1] text-left text-[#6E202A] uppercase">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">MOQ</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE3E1]">
            {products.map((p) => (
              <tr key={p.slug}>
                <td className="px-4 py-3 font-medium text-[#292426]">{p.name}</td>
                <td className="px-4 py-3 text-[#777174]">{p.category_name || p.category_slug || '-'}</td>
                <td className="px-4 py-3 text-[#777174]">{p.moq}</td>
                <td className="px-4 py-3">{p.is_published ? 'Published' : 'Draft'}</td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button
                    type="button"
                    onClick={() => openEditor(p)}
                    aria-label={`Edit ${p.name}`}
                    className="text-[#6E202A] hover:underline"
                  >
                    <Edit3 className="w-4 h-4 inline" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteProduct(p)}
                    aria-label={`Delete ${p.name}`}
                    className="text-rose-600 hover:underline"
                  >
                    <Trash2 className="w-4 h-4 inline" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Editor Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={saveProduct}
            className="bg-white border border-[#EAD9D6] rounded-2xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[#EFE3E1] pb-3">
              <h3 className="font-serif-display text-2xl font-semibold">
                {editing.isNew ? 'New Product' : 'Edit Product'}
              </h3>
              <button type="button" onClick={() => setEditing(null)} aria-label="Close product editor">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Product Name *</label>
                <input
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Category</label>
                <select
                  value={editing.category_slug}
                  onChange={(e) => setEditing({ ...editing, category_slug: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white"
                >
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">MOQ</label>
                <input
                  value={editing.moq}
                  onChange={(e) => setEditing({ ...editing, moq: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Primary Image URL</label>
                <input
                  value={editing.primary_image}
                  onChange={(e) => setEditing({ ...editing, primary_image: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
            </div>
            <div className="text-xs">
              <label className="block font-semibold mb-1">Short Description</label>
              <input
                value={editing.short_description}
                onChange={(e) => setEditing({ ...editing, short_description: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
              />
            </div>
            <div className="text-xs">
              <label className="block font-semibold mb-1">Full Description</label>
              <textarea
                rows={3}
                value={editing.full_description}
                onChange={(e) => setEditing({ ...editing, full_description: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Grades (comma-separated)</label>
                <input
                  value={editing.gradesText}
                  onChange={(e) => setEditing({ ...editing, gradesText: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Packaging Options (comma-separated)</label>
                <input
                  value={editing.packagingText}
                  onChange={(e) => setEditing({ ...editing, packagingText: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Origin</label>
                <input
                  value={editing.origin}
                  onChange={(e) => setEditing({ ...editing, origin: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Applications (comma-separated)</label>
                <input
                  value={editing.applicationsText}
                  onChange={(e) => setEditing({ ...editing, applicationsText: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">SEO Title</label>
                <input
                  value={editing.seo_title}
                  onChange={(e) => setEditing({ ...editing, seo_title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">SEO Meta Description</label>
                <input
                  value={editing.seo_description}
                  onChange={(e) => setEditing({ ...editing, seo_description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                />
              </div>
            </div>

            <div className="text-xs space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <label className="font-semibold">Technical Specifications</label>
                <button
                  type="button"
                  onClick={() =>
                    setEditing({
                      ...editing,
                      specifications: [...editing.specifications, { spec_key: '', spec_value: '', unit: '' }],
                    })
                  }
                  className="text-[#6E202A] font-medium hover:underline"
                >
                  + Add Specification
                </button>
              </div>
              {editing.specifications.map((spec, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    placeholder="Key (e.g. NaCl Purity)"
                    value={spec.spec_key}
                    onChange={(e) => {
                      const next = [...editing.specifications];
                      next[idx] = { ...spec, spec_key: e.target.value };
                      setEditing({ ...editing, specifications: next });
                    }}
                    className="col-span-5 px-2.5 py-1.5 rounded border border-[#EAD9D6]"
                  />
                  <input
                    placeholder="Value (e.g. 98.2)"
                    value={spec.spec_value}
                    onChange={(e) => {
                      const next = [...editing.specifications];
                      next[idx] = { ...spec, spec_value: e.target.value };
                      setEditing({ ...editing, specifications: next });
                    }}
                    className="col-span-4 px-2.5 py-1.5 rounded border border-[#EAD9D6]"
                  />
                  <input
                    placeholder="Unit"
                    value={spec.unit}
                    onChange={(e) => {
                      const next = [...editing.specifications];
                      next[idx] = { ...spec, unit: e.target.value };
                      setEditing({ ...editing, specifications: next });
                    }}
                    className="col-span-2 px-2.5 py-1.5 rounded border border-[#EAD9D6]"
                  />
                  <button
                    type="button"
                    aria-label="Remove specification"
                    onClick={() => {
                      const next = editing.specifications.filter((_, i) => i !== idx);
                      setEditing({ ...editing, specifications: next });
                    }}
                    className="col-span-1 text-rose-600 flex justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={editing.is_published}
                onChange={(e) => setEditing({ ...editing, is_published: e.target.checked })}
              />
              Publish on public website
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-lg border border-[#EAD9D6] text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProduct}
                className="px-5 py-2 rounded-lg bg-[#6E202A] text-white text-xs font-semibold disabled:opacity-60"
              >
                {savingProduct ? 'Saving...' : 'Save Product'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

// =======================================
// 3. INQUIRY & B2B CRM
// =======================================
export const AdminInquiriesPanel: React.FC<{
  onCreateQuoteFromInquiry: (inq: CloudInquiry) => void;
}> = ({ onCreateQuoteFromInquiry }) => {
  const { listAllFirestoreInquiries, updateInquiryStatusInFirestore } = useFirebase();
  const [inquiries, setInquiries] = useState<CloudInquiry[]>([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<CloudInquiry | null>(null);
  const [newNote, setNewNote] = useState('');
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setErrMsg(null);
    try {
      const list = await listAllFirestoreInquiries();
      setInquiries(list);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to load inquiries from Firestore.');
    }
  }, [listAllFirestoreInquiries]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = inquiries.filter((inq) => {
    if (statusFilter !== 'All' && inq.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${inq.referenceCode} ${inq.fullName} ${inq.companyName || ''} ${inq.country} ${inq.productName}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const updateStatus = async (id: string, status: string) => {
    await updateInquiryStatusInFirestore(id, status);
    await load();
    if (selected?.id === id) {
      setSelected((prev) => (prev ? { ...prev, status } : null));
    }
  };

  const addNote = async () => {
    if (!selected || !newNote.trim()) return;
    const prefix = selected.additionalMessage ? `${selected.additionalMessage}\n` : '';
    const updated = `${prefix}[Admin Note ${new Date().toISOString().slice(0, 10)}]: ${newNote.trim()}`;
    await updateInquiryStatusInFirestore(selected.id, selected.status, updated);
    setNewNote('');
    setSelected({ ...selected, additionalMessage: updated });
    await load();
  };

  const handleDelete = async (id: string) => {
    await deleteInquiryFromFirestore(id);
    if (selected?.id === id) setSelected(null);
    await load();
  };

  const exportCsv = () => {
    const csv = buildCsv(
      ['Reference', 'Buyer Name', 'Company', 'Email', 'Phone', 'Country', 'Product', 'Quantity', 'Status'],
      filtered.map((i) => [
        i.referenceCode,
        i.fullName,
        i.companyName || '',
        i.businessEmail,
        i.phoneWhatsapp || '',
        i.country,
        i.productName,
        i.quantityRequired,
        i.status,
      ])
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'theraya-inquiries.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const STATUSES = ['New', 'Contacted', 'Qualified', 'Quotation Sent', 'Negotiation', 'Won', 'Lost'];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">B2B Inquiries &amp; CRM</h2>
          <p className="text-xs text-[#777174]">Track buyer quotes, CRM notes, pipeline stages, and export CSV from Cloud Firestore.</p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#EAD9D6] bg-white text-xs font-medium text-[#292426] hover:bg-[#FAF2F1]"
        >
          <Download className="w-4 h-4 text-[#6E202A]" /> Export CSV
        </button>
      </div>

      {errMsg && (
        <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
          {errMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#777174] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference, buyer, company..."
            className="pl-9 pr-3 py-2 rounded-lg border border-[#EAD9D6] text-xs w-64 bg-white"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-[#EAD9D6] text-xs bg-white"
        >
          <option value="All">All Pipeline Stages</option>
          {STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-[#EAD9D6] rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#FAF2F1] text-left text-[#6E202A] uppercase">
            <tr>
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Buyer / Company</th>
              <th className="px-4 py-3">Product &amp; Qty</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE3E1]">
            {filtered.map((inq) => (
              <tr key={inq.id}>
                <td className="px-4 py-3 font-mono text-[#6E202A]">{inq.referenceCode}</td>
                <td className="px-4 py-3">
                  <div className="font-medium text-[#292426]">{inq.fullName}</div>
                  <div className="text-[11px] text-[#777174]">
                    {inq.companyName || inq.businessEmail} · {inq.country}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div>{inq.productName || '-'}</div>
                  <div className="text-[11px] text-[#777174]">{inq.quantityRequired}</div>
                </td>
                <td className="px-4 py-3">
                  <select
                    aria-label={`Status for ${inq.referenceCode}`}
                    value={inq.status}
                    onChange={(e) => void updateStatus(inq.id, e.target.value)}
                    className="px-2 py-1 rounded border border-[#EAD9D6] bg-white text-xs"
                  >
                    {STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => setSelected(inq)}
                    className="text-[#6E202A] hover:underline font-medium"
                  >
                    <Eye className="w-3.5 h-3.5 inline mr-1" /> Inspect
                  </button>
                  <button
                    type="button"
                    onClick={() => onCreateQuoteFromInquiry(inq)}
                    className="text-[#292426] hover:text-[#6E202A] font-medium"
                  >
                    <FilePlus2 className="w-3.5 h-3.5 inline mr-1" /> Quote
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(inq.id)}
                    aria-label={`Delete inquiry ${inq.referenceCode}`}
                    className="text-rose-600 hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5 inline" />
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#777174]">
                  No matching inquiries found in Cloud Firestore.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-end">
          <div className="bg-white w-full max-w-lg h-full p-6 overflow-y-auto space-y-5 border-l border-[#EAD9D6]">
            <div className="flex items-center justify-between border-b border-[#EFE3E1] pb-3">
              <div>
                <div className="font-mono text-xs text-[#6E202A]">{selected.referenceCode}</div>
                <h3 className="font-serif-display text-2xl font-semibold">
                  {selected.companyName || selected.fullName}
                </h3>
              </div>
              <button type="button" onClick={() => setSelected(null)} aria-label="Close inquiry drawer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs bg-[#FAF2F1] p-4 rounded-xl">
              <div>
                <strong>Buyer:</strong> {selected.fullName}
              </div>
              <div>
                <strong>Email:</strong> {selected.businessEmail}
              </div>
              <div>
                <strong>Phone:</strong> {selected.phoneWhatsapp || '-'}
              </div>
              <div>
                <strong>Country:</strong> {selected.country || '-'}
              </div>
              <div>
                <strong>Product:</strong> {selected.productName || '-'}
              </div>
              <div>
                <strong>Grade:</strong> {selected.productGrade || '-'}
              </div>
              <div>
                <strong>Quantity:</strong> {selected.quantityRequired || '-'}
              </div>
              <div>
                <strong>Destination:</strong> {selected.shippingDestination || '-'}
              </div>
              <div className="col-span-2">
                <strong>Packaging:</strong> {selected.packagingRequirements || '-'}
              </div>
              <div className="col-span-2">
                <strong>Private Label:</strong> {selected.privateLabelRequired ? 'Yes' : 'No'}
              </div>
              <div className="col-span-2 whitespace-pre-line">
                <strong>Message &amp; Notes:</strong> {selected.additionalMessage || '-'}
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-[#EFE3E1]">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#292426]">Append CRM Note</div>
              <div className="flex gap-2">
                <input
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Add internal follow-up note..."
                  className="flex-1 px-3 py-2 rounded-lg border border-[#EAD9D6] text-xs"
                />
                <button
                  type="button"
                  onClick={() => void addNote()}
                  className="px-4 py-2 rounded-lg bg-[#6E202A] text-white text-xs font-medium"
                >
                  Add Note
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// =======================================
// 4. QUOTATION MANAGEMENT + PDF
// =======================================
export const AdminQuotationsPanel: React.FC<{
  prefillInquiry?: CloudInquiry | null;
  onClearPrefill?: () => void;
}> = ({ prefillInquiry, onClearPrefill }) => {
  const { listAllFirestoreQuotations, issueQuotationInFirestore, updateQuotationStatusInFirestore } = useFirebase();
  const [quotations, setQuotations] = useState<CloudQuotation[]>([]);
  const [showBuilder, setShowBuilder] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState({
    buyer_uid: 'guest',
    buyer_name: '',
    buyer_company: '',
    buyer_email: '',
    buyer_country: '',
    currency: 'USD',
    incoterms: 'FOB Karachi',
    packaging_charges: 0,
    shipping_charges: 0,
    discount_amount: 0,
    payment_terms: '50% Advance TT, 50% Against Copy of B/L',
    validity_date: new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10),
    notes: 'Moisture-barrier PE inner liners included. Batch COA furnished with shipping documents.',
    items: [{ product_name: 'Pink Salt Fine', grade: '20-50 Mesh', quantity: 24, unit: 'MT', unit_price: 290 }],
  });

  const load = useCallback(async () => {
    try {
      const list = await listAllFirestoreQuotations();
      setQuotations(list);
    } catch {
      setQuotations([]);
    }
  }, [listAllFirestoreQuotations]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (prefillInquiry) {
      setDraft((prev) => ({
        ...prev,
        buyer_uid: prefillInquiry.ownerUid || 'guest',
        buyer_name: prefillInquiry.fullName || '',
        buyer_company: prefillInquiry.companyName || '',
        buyer_email: prefillInquiry.businessEmail || '',
        buyer_country: prefillInquiry.country || '',
        items: [
          {
            product_name: prefillInquiry.productName || 'Pink Salt Fine',
            grade: prefillInquiry.productGrade || 'Standard Export Grade',
            quantity: 24,
            unit: 'MT',
            unit_price: 295,
          },
        ],
      }));
      setShowBuilder(true);
      onClearPrefill?.();
    }
  }, [prefillInquiry, onClearPrefill]);

  const totals = computeQuotationTotals(
    draft.items.map((it) => ({
      productName: it.product_name,
      grade: it.grade,
      quantity: it.quantity,
      unit: it.unit,
      unitPrice: it.unit_price,
    })),
    draft.packaging_charges,
    draft.shipping_charges,
    draft.discount_amount
  );

  const createQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    const quoteNumber = `QT-${Date.now().toString().slice(-6)}`;
    try {
      await issueQuotationInFirestore({
        quoteNumber,
        buyerUid: draft.buyer_uid || 'guest',
        buyerName: draft.buyer_name,
        buyerCompany: draft.buyer_company,
        buyerEmail: draft.buyer_email,
        currency: draft.currency,
        incoterms: draft.incoterms,
        totalAmount: totals.totalAmount,
        items: draft.items.map((it) => ({
          ...it,
          line_total: computeLineTotal(it.quantity, it.unit_price),
        })),
        notes: `${draft.notes}\nPayment Terms: ${draft.payment_terms}`,
        validUntil: draft.validity_date,
        status: 'Draft',
      });
      setNotice(`Quotation ${quoteNumber} saved in Firebase Firestore.`);
      setShowBuilder(false);
      await load();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to save quotation.');
    }
  };

  const markSent = async (q: CloudQuotation) => {
    await updateQuotationStatusInFirestore(q.id, 'Sent');
    setNotice(`Quotation ${q.quoteNumber} marked Sent to buyer.`);
    await load();
  };

  const toPdfPayload = (q: CloudQuotation): QuotationPdfPayload => {
    const items = (q.items || []).map((it) => ({
      product_name: String(it.product_name || 'Himalayan Pink Salt'),
      grade: String(it.grade || '-'),
      quantity: Number(it.quantity || 1),
      unit: String(it.unit || 'MT'),
      unit_price: Number(it.unit_price || q.totalAmount),
      line_total: Number(it.line_total || q.totalAmount),
    }));
    const subtotal = items.reduce((s, it) => s + it.line_total, 0) || q.totalAmount;
    return {
      quote_number: q.quoteNumber,
      validity_date: q.validUntil,
      buyer_name: q.buyerName,
      buyer_company: q.buyerCompany,
      buyer_email: q.buyerEmail,
      currency: q.currency,
      incoterms: q.incoterms || 'FOB Karachi',
      payment_terms: '50% Advance TT, 50% Against B/L',
      packaging_charges: 0,
      shipping_charges: Math.max(0, q.totalAmount - subtotal),
      discount_amount: 0,
      subtotal,
      total_amount: q.totalAmount,
      notes: q.notes,
      items: items.length > 0 ? items : [{ product_name: 'Himalayan Pink Salt', grade: 'Export Grade', quantity: 1, unit: 'Lot', unit_price: q.totalAmount, line_total: q.totalAmount }],
    };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Quotation Management</h2>
          <p className="text-xs text-[#777174]">Generate formal B2B PDF quotations stored directly in Cloud Firestore.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowBuilder(!showBuilder)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6E202A] text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" /> {showBuilder ? 'Close Builder' : 'New Quotation'}
        </button>
      </div>

      {notice && <div className="p-3 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs text-[#6E202A]">{notice}</div>}

      {showBuilder && (
        <form onSubmit={createQuote} className="bg-white border border-[#EAD9D6] rounded-xl p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Buyer Name *</label>
              <input required value={draft.buyer_name} onChange={(e) => setDraft({ ...draft, buyer_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Company</label>
              <input value={draft.buyer_company} onChange={(e) => setDraft({ ...draft, buyer_company: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Buyer Email *</label>
              <input required type="email" value={draft.buyer_email} onChange={(e) => setDraft({ ...draft, buyer_email: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Currency</label>
              <input value={draft.currency} onChange={(e) => setDraft({ ...draft, currency: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Incoterms</label>
              <input value={draft.incoterms} onChange={(e) => setDraft({ ...draft, incoterms: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Valid Until</label>
              <input type="date" value={draft.validity_date} onChange={(e) => setDraft({ ...draft, validity_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase">Line Items</span>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    items: [...draft.items, { product_name: 'Pink Salt Chunks', grade: '2-5 cm', quantity: 10, unit: 'MT', unit_price: 310 }],
                  })
                }
                className="text-xs text-[#6E202A] font-medium"
              >
                + Add Item
              </button>
            </div>
            {draft.items.map((it, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs items-center">
                <input
                  value={it.product_name}
                  onChange={(e) => {
                    const next = [...draft.items];
                    next[idx].product_name = e.target.value;
                    setDraft({ ...draft, items: next });
                  }}
                  placeholder="Product"
                  className="sm:col-span-2 px-2.5 py-2 rounded border border-[#EAD9D6]"
                />
                <input
                  value={it.grade}
                  onChange={(e) => {
                    const next = [...draft.items];
                    next[idx].grade = e.target.value;
                    setDraft({ ...draft, items: next });
                  }}
                  placeholder="Grade"
                  className="px-2.5 py-2 rounded border border-[#EAD9D6]"
                />
                <input
                  type="number"
                  step="0.01"
                  value={it.quantity}
                  onChange={(e) => {
                    const next = [...draft.items];
                    next[idx].quantity = Number(e.target.value);
                    setDraft({ ...draft, items: next });
                  }}
                  placeholder="Qty"
                  className="px-2.5 py-2 rounded border border-[#EAD9D6] tabular-nums"
                />
                <input
                  type="number"
                  step="0.01"
                  value={it.unit_price}
                  onChange={(e) => {
                    const next = [...draft.items];
                    next[idx].unit_price = Number(e.target.value);
                    setDraft({ ...draft, items: next });
                  }}
                  placeholder="Unit $"
                  className="px-2.5 py-2 rounded border border-[#EAD9D6] tabular-nums"
                />
                <div className="text-right font-mono tabular-nums font-medium">
                  {formatMoney(computeLineTotal(it.quantity, it.unit_price), draft.currency)}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2">
            <div>
              <label className="block font-semibold mb-1">Packaging Charges ({draft.currency})</label>
              <input type="number" step="0.01" value={draft.packaging_charges} onChange={(e) => setDraft({ ...draft, packaging_charges: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] tabular-nums" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Shipping / Freight ({draft.currency})</label>
              <input type="number" step="0.01" value={draft.shipping_charges} onChange={(e) => setDraft({ ...draft, shipping_charges: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] tabular-nums" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Discount ({draft.currency})</label>
              <input type="number" step="0.01" value={draft.discount_amount} onChange={(e) => setDraft({ ...draft, discount_amount: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] tabular-nums" />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#EFE3E1]">
            <div className="text-sm font-semibold text-[#6E202A] tabular-nums">
              Total Quote: {formatMoney(totals.totalAmount, draft.currency)}
            </div>
            <button type="submit" className="px-6 py-2.5 rounded-lg bg-[#6E202A] text-white text-xs font-semibold">
              Save Quotation
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#EAD9D6] rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#FAF2F1] text-left text-[#6E202A] uppercase">
            <tr>
              <th className="px-4 py-3">Quote #</th>
              <th className="px-4 py-3">Buyer</th>
              <th className="px-4 py-3">Incoterms</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE3E1]">
            {quotations.map((q) => (
              <tr key={q.id}>
                <td className="px-4 py-3 font-mono text-[#6E202A]">{q.quoteNumber}</td>
                <td className="px-4 py-3">
                  <div className="font-medium text-[#292426]">{q.buyerCompany || q.buyerName}</div>
                  <div className="text-[11px] text-[#777174]">{q.buyerEmail}</div>
                </td>
                <td className="px-4 py-3">{q.incoterms || 'FOB Karachi'}</td>
                <td className="px-4 py-3 font-mono tabular-nums font-semibold">
                  {formatMoney(q.totalAmount, q.currency)}
                </td>
                <td className="px-4 py-3">{q.status}</td>
                <td className="px-4 py-3 text-right space-x-3">
                  <button
                    type="button"
                    onClick={() => downloadQuotationPdf(toPdfPayload(q))}
                    className="inline-flex items-center gap-1 text-[#6E202A] font-medium hover:underline"
                  >
                    <Download className="w-3.5 h-3.5" /> PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => void markSent(q)}
                    className="inline-flex items-center gap-1 text-[#292426] font-medium hover:text-[#6E202A]"
                  >
                    <Mail className="w-3.5 h-3.5" /> Mark Sent
                  </button>
                </td>
              </tr>
            ))}
            {quotations.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[#777174]">
                  No quotations generated yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// =======================================
// 5. EXPORT & PACKAGING MANAGEMENT
// =======================================
export const AdminExportPanel: React.FC = () => {
  const { refreshBootstrap } = useSite();
  const { isRootAdmin } = useFirebase();
  const [destinations, setDestinations] = useState<any[]>([]);
  const [packaging, setPackaging] = useState<any[]>([]);
  const [newDest, setNewDest] = useState({
    country_name: '',
    country_code: '',
    region: 'Europe',
    shipping_methods: 'Sea Freight (FCL/LCL)',
    transit_time_days: '20-26 Days',
    min_order_volume: '1 x 20ft FCL',
  });
  const [newPkg, setNewPkg] = useState({
    name: '',
    category_type: 'Retail',
    sizes_available: '500g, 1kg',
    material: 'Kraft / PET Pouch',
    moq: '2,000 Units',
  });
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [dests, pkgs] = await Promise.all([
      listAllExportDestinationsForAdmin(isRootAdmin),
      listAllPackagingOptionsForAdmin(isRootAdmin),
    ]);
    setDestinations(dests);
    setPackaging(pkgs);
  }, [isRootAdmin]);

  useEffect(() => {
    void load();
  }, [load]);

  const addDest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    setMsg(null);
    try {
      await saveExportDestinationToFirestore({
        countryName: newDest.country_name,
        countryCode: newDest.country_code || newDest.country_name.slice(0, 2).toUpperCase(),
        region: newDest.region,
        shippingMethods: newDest.shipping_methods,
        transitTimeDays: newDest.transit_time_days,
        minOrderVolume: newDest.min_order_volume,
      });
      setNewDest({ ...newDest, country_name: '', country_code: '' });
      setMsg('Export destination saved to Firestore.');
      await load();
      await refreshBootstrap();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to add export destination.');
    }
  };

  const addPkg = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    setMsg(null);
    try {
      await savePackagingOptionToFirestore({
        name: newPkg.name,
        categoryType: newPkg.category_type,
        sizesAvailable: newPkg.sizes_available,
        material: newPkg.material,
        moq: newPkg.moq,
        privateLabelSupported: true,
      });
      setNewPkg({ ...newPkg, name: '' });
      setMsg('Packaging option saved to Firestore.');
      await load();
      await refreshBootstrap();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to add packaging format.');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Export Destinations &amp; Packaging</h2>
        <p className="text-xs text-[#777174]">Manage countries displayed on the Global Reach map and available packaging formats.</p>
      </div>

      {errMsg && (
        <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
          {errMsg}
        </div>
      )}
      {msg && <div className="p-3 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs text-[#6E202A]">{msg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-4">
          <h3 className="font-serif-display text-xl font-semibold">Export Destinations</h3>
          <form onSubmit={addDest} className="grid grid-cols-2 gap-2 text-xs">
            <input required placeholder="Country Name" value={newDest.country_name} onChange={(e) => setNewDest({ ...newDest, country_name: e.target.value })} className="px-3 py-2 rounded border border-[#EAD9D6]" />
            <input placeholder="ISO Code (e.g. NL)" value={newDest.country_code} onChange={(e) => setNewDest({ ...newDest, country_code: e.target.value })} className="px-3 py-2 rounded border border-[#EAD9D6]" />
            <input placeholder="Transit Days" value={newDest.transit_time_days} onChange={(e) => setNewDest({ ...newDest, transit_time_days: e.target.value })} className="px-3 py-2 rounded border border-[#EAD9D6]" />
            <button type="submit" className="px-3 py-2 rounded bg-[#6E202A] text-white font-semibold">Add Destination</button>
          </form>
          <div className="divide-y divide-[#EFE3E1] text-xs">
            {destinations.map((d) => (
              <div key={d.slug || d.id} className="py-2 flex items-center justify-between">
                <div>
                  <span className="font-semibold">{d.country_name}</span> <span className="text-[#777174]">({d.region}) · {d.transit_time_days}</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void deleteExportDestinationFromFirestore(d.slug || `${d.country_code}-${d.country_name}`.toLowerCase()).then(async () => {
                      await load();
                      await refreshBootstrap();
                    })
                  }
                  aria-label={`Delete ${d.country_name}`}
                  className="text-rose-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-4">
          <h3 className="font-serif-display text-xl font-semibold">Packaging Formats</h3>
          <form onSubmit={addPkg} className="grid grid-cols-2 gap-2 text-xs">
            <input required placeholder="Format Name" value={newPkg.name} onChange={(e) => setNewPkg({ ...newPkg, name: e.target.value })} className="px-3 py-2 rounded border border-[#EAD9D6]" />
            <input placeholder="Sizes (e.g. 25kg)" value={newPkg.sizes_available} onChange={(e) => setNewPkg({ ...newPkg, sizes_available: e.target.value })} className="px-3 py-2 rounded border border-[#EAD9D6]" />
            <input placeholder="MOQ" value={newPkg.moq} onChange={(e) => setNewPkg({ ...newPkg, moq: e.target.value })} className="px-3 py-2 rounded border border-[#EAD9D6]" />
            <button type="submit" className="px-3 py-2 rounded bg-[#6E202A] text-white font-semibold">Add Packaging</button>
          </form>
          <div className="divide-y divide-[#EFE3E1] text-xs">
            {packaging.map((pk) => (
              <div key={pk.slug || pk.id} className="py-2 flex items-center justify-between">
                <div>
                  <span className="font-semibold">{pk.name}</span> <span className="text-[#777174]">· {pk.sizes_available}</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void deletePackagingOptionFromFirestore(pk.slug || slugifyText(pk.name)).then(async () => {
                      await load();
                      await refreshBootstrap();
                    })
                  }
                  aria-label={`Delete ${pk.name}`}
                  className="text-rose-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
