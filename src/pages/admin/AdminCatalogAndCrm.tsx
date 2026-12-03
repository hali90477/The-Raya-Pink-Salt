import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Download,
  Edit3,
  Eye,
  FilePlus2,
  ImagePlus,
  Mail,
  Package,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { SafeImage } from '../../components/SafeImage';
import { useFirebase, type CloudInquiry, type CloudQuotation } from '../../context/FirebaseContext';
import { useSite } from '../../context/SiteContext';
import {
  deleteCategoryFromFirestore,
  deleteExportDestinationFromFirestore,
  deleteInquiryFromFirestore,
  deletePackagingOptionFromFirestore,
  deleteProductFromFirestore,
  getDefaultCategoryBySlug,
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
  createStandardPackagingsForProductInFirestore,
  listProductPackagingFromFirestore,
  saveProductPackagingToFirestore,
  syncFullCatalogAndShippingToFirestore,
} from '../../services/edibleBackend';
import type {
  PackagingImageItem,
  PackagingImageView,
  ProductCategory,
  ProductExportSpecs,
  ProductFaqItem,
  ProductPackagingItem,
} from '../../types/raya';
import {
  buildCsv,
  computeLineTotal,
  computeQuotationTotals,
  formatMoney,
  slugifyText,
} from '../../utils/exportCalculations';
import { compressImageFileToDataUrl, isSafeCategoryImageUrl } from '../../utils/imageUpload';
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
  sku: string;
  name: string;
  category_slug: string;
  subcategory: string;
  short_description: string;
  full_description: string;
  texture_grain_size: string;
  natural_color_appearance: string;
  ingredients_composition: string;
  wholesale_info: string;
  storage_instructions: string;
  shelf_life: string;
  qa_documentation: string;
  gradesText: string;
  packagingText: string;
  applicationsText: string;
  galleryText: string;
  moq: string;
  origin: string;
  primary_image: string;
  seo_title: string;
  seo_description: string;
  seo_keywords: string;
  private_label_enabled: boolean;
  export_specs: ProductExportSpecs;
  faqs: ProductFaqItem[];
  is_published: boolean;
  featured: boolean;
  sort_order: number;
  specifications: ProductSpecItem[];
}

interface CategoryEditorState {
  slug: string;
  name: string;
  description: string;
  image_url: string;
  sort_order: number;
  is_active: boolean;
}

export const AdminProductsPanel: React.FC = () => {
  const { refreshBootstrap } = useSite();
  const { isRootAdmin } = useFirebase();
  const [products, setProducts] = useState<AdminProductRecord[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [editing, setEditing] = useState<ProductEditorState | null>(null);
  const [editorTab, setEditorTab] = useState<'basic' | 'edible' | 'export' | 'seo' | 'packaging'>('basic');
  const [modalPackagings, setModalPackagings] = useState<ProductPackagingItem[]>([]);
  const [loadingModalPkgs, setLoadingModalPkgs] = useState(false);
  const [pkgBusyKey, setPkgBusyKey] = useState<string | null>(null);
  const [generatingModalPkgs, setGeneratingModalPkgs] = useState(false);
  const [editingCat, setEditingCat] = useState<CategoryEditorState | null>(null);
  const [uploadingCatSlug, setUploadingCatSlug] = useState<string | null>(null);
  const [uploadingProdImg, setUploadingProdImg] = useState(false);
  const [savingCatSlug, setSavingCatSlug] = useState<string | null>(null);
  const [newCatName, setNewCatName] = useState('');
  const [newCatImageUrl, setNewCatImageUrl] = useState('');
  const [uploadingNewCat, setUploadingNewCat] = useState(false);
  const [confirmDeleteCatSlug, setConfirmDeleteCatSlug] = useState<string | null>(null);
  const [syncingCatalog, setSyncingCatalog] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);
  const [productCategoryFilter, setProductCategoryFilter] = useState<string>('all');
  const [productSearch, setProductSearch] = useState<string>('');
  const [productPage, setProductPage] = useState<number>(1);
  const ADMIN_PRODUCTS_PAGE_SIZE = 25;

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

  const loadModalPackagings = useCallback(async (productSlug: string) => {
    if (!productSlug) {
      setModalPackagings([]);
      return;
    }
    setLoadingModalPkgs(true);
    try {
      const pkgs = await listProductPackagingFromFirestore(productSlug, true);
      setModalPackagings(pkgs.sort((a, b) => a.sortOrder - b.sortOrder));
    } catch {
      setModalPackagings([]);
    } finally {
      setLoadingModalPkgs(false);
    }
  }, []);

  const openEditor = (
    p?: AdminProductRecord,
    duplicate = false,
    initialTab: 'basic' | 'edible' | 'export' | 'seo' | 'packaging' = 'basic'
  ) => {
    setErrMsg(null);
    setEditorTab(initialTab);
    if (!p) {
      setModalPackagings([]);
      setEditing({
        isNew: true,
        slug: '',
        sku: `RY-ED-${String(products.length + 1).padStart(2, '0')}`,
        name: '',
        category_slug: categories[0]?.slug || 'edible-himalayan-pink-salt',
        subcategory: 'Table & Cooking Granules',
        short_description: '',
        full_description: '',
        texture_grain_size: '',
        natural_color_appearance: '',
        ingredients_composition: '100% Pure Unrefined Himalayan Pink Salt',
        wholesale_info: '',
        storage_instructions: 'Keep sealed in dry moisture-protected storage.',
        shelf_life: 'Natural mineral stability when stored dry.',
        qa_documentation: '',
        gradesText: 'Fine (20-50 Mesh), Granules (2-4 mm)',
        packagingText: 'Stand-up Zipper Pouch, Glass Jar, 25 kg Bulk Export Bag',
        applicationsText: 'Culinary cooking, Retail grinders, Food processing',
        galleryText: '/src/assets/images/salt_chunks_blocks_1795883456518.jpg',
        moq: '500 Packets (Retail) / 10 Bags (Bulk)',
        origin: 'Khewra Salt Range, Pakistan',
        primary_image: '/src/assets/images/salt_chunks_blocks_1795883456518.jpg',
        seo_title: '',
        seo_description: '',
        seo_keywords: '',
        private_label_enabled: true,
        export_specs: {
          origin: 'Pakistan (Khewra Salt Range)',
          hsCode: '',
          isVerifiedHsCode: false,
          netWeightPerUnit: '',
          grossWeightPerUnit: '',
          dimensions: '',
          cartonSpecs: '',
          unitsPerCarton: '',
          palletization: '',
          leadTime: '14–21 days',
          bulkAvailable: true,
          shippingMethods: 'Sea Freight, Air Freight, Express Courier',
          tradeDocuments: 'Commercial Invoice, Packing List, Certificate of Origin',
          coaAvailable: true,
          foodSafetyDocs: '',
          certificationsVerified: '',
          countryCompliance: '',
          fragilityClass: 'standard',
          electricalSpecs: '',
          careInstructions: '',
        },
        faqs: [],
        is_published: true,
        featured: true,
        sort_order: products.length + 1,
        specifications: [{ spec_key: 'Mesh / Size', spec_value: '20 - 50 Mesh', unit: 'Sieve' }],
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
      isNew: duplicate,
      slug: duplicate ? '' : p.slug,
      sku: duplicate ? `${p.sku || 'RY-SKU'}-COPY` : p.sku || '',
      name: duplicate ? `${p.name} (Copy)` : p.name,
      category_slug: p.category_slug || categories[0]?.slug || '',
      subcategory: p.subcategory || '',
      short_description: p.short_description,
      full_description: p.full_description,
      texture_grain_size: p.texture_grain_size || '',
      natural_color_appearance: p.natural_color_appearance || '',
      ingredients_composition: p.ingredients_composition || '',
      wholesale_info: p.wholesale_info || '',
      storage_instructions: p.storage_instructions || '',
      shelf_life: p.shelf_life || '',
      qa_documentation: p.qa_documentation || '',
      gradesText: parseArr(p.grades_json),
      packagingText: parseArr(p.packaging_options_json),
      applicationsText: parseArr(p.applications_json),
      galleryText: (p.gallery && p.gallery.length > 0 ? p.gallery : [p.primary_image]).filter(Boolean).join(', '),
      moq: p.moq,
      origin: p.origin,
      primary_image: p.primary_image,
      seo_title: p.seo_title || '',
      seo_description: p.seo_description || '',
      seo_keywords: p.seo_keywords || '',
      private_label_enabled: p.private_label_enabled !== false,
      export_specs: p.export_specs || {
        origin: p.origin,
        hsCode: '',
        isVerifiedHsCode: false,
        bulkAvailable: true,
      },
      faqs: p.faqs || [],
      is_published: p.is_published === 1,
      featured: p.featured === 1,
      sort_order: duplicate ? products.length + 1 : p.sort_order || 10,
      specifications: p.specifications || [],
    });
    if (!duplicate && p.slug) {
      void loadModalPackagings(p.slug);
    } else {
      setModalPackagings([]);
    }
  };

  const handleModalPkgUpload = async (
    pk: ProductPackagingItem,
    view: PackagingImageView,
    file: File | undefined
  ) => {
    if (!file || !editing) return;
    const busyKey = `${pk.slug}:${view}`;
    setPkgBusyKey(busyKey);
    setErrMsg(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 90000);
      const nextImages: PackagingImageItem[] = [
        ...pk.images.filter((i) => i.view !== view),
        { view, url: dataUrl, alt: `${editing.name || pk.productSlug} — ${pk.name} (${view})` },
      ];
      const saved = await saveProductPackagingToFirestore({ ...pk, images: nextImages });
      setModalPackagings((prev) => prev.map((it) => (it.slug === saved.slug ? saved : it)));
      setMsg(`Uploaded separate ${view} photo for "${editing.name}" → ${pk.name}.`);
      await refreshBootstrap();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to upload packaging photo.');
    } finally {
      setPkgBusyKey(null);
    }
  };

  const handleModalPkgClear = async (pk: ProductPackagingItem, view: PackagingImageView) => {
    const busyKey = `${pk.slug}:${view}`;
    setPkgBusyKey(busyKey);
    setErrMsg(null);
    try {
      const nextImages = pk.images.filter((i) => i.view !== view);
      const saved = await saveProductPackagingToFirestore({ ...pk, images: nextImages });
      setModalPackagings((prev) => prev.map((it) => (it.slug === saved.slug ? saved : it)));
      setMsg(`Removed ${view} photo for "${editing?.name || pk.productSlug}" → ${pk.name}.`);
      await refreshBootstrap();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to clear packaging photo.');
    } finally {
      setPkgBusyKey(null);
    }
  };

  const handleGenerateModalPackagings = async () => {
    if (!editing) return;
    const targetSlug = editing.slug.trim() || slugifyText(editing.name);
    if (!targetSlug) return;
    setGeneratingModalPkgs(true);
    setErrMsg(null);
    try {
      const pkgs = await createStandardPackagingsForProductInFirestore(targetSlug, editing.category_slug);
      setModalPackagings(pkgs.sort((a, b) => a.sortOrder - b.sortOrder));
      setMsg(`Generated dedicated packaging formats for "${editing.name}".`);
      await refreshBootstrap();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to create packaging formats.');
    } finally {
      setGeneratingModalPkgs(false);
    }
  };

  const handleProductPrimaryImageUpload = async (file: File | undefined) => {
    if (!file || !editing) return;
    setUploadingProdImg(true);
    setErrMsg(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 220000);
      setEditing({ ...editing, primary_image: dataUrl });
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to upload product photo.');
    } finally {
      setUploadingProdImg(false);
    }
  };

  const handleSyncFullCatalog = async () => {
    setSyncingCatalog(true);
    setErrMsg(null);
    setMsg(null);
    try {
      const res = await syncFullCatalogAndShippingToFirestore(false);
      setMsg(
        `Synced Full Catalog & Shipping to Firestore: ${res.categoriesSynced} categories, ${res.productsSynced} SKUs, ${res.packagingSynced} packagings, ${res.shippingRatesSynced} shipping lanes.`
      );
      await load();
      await refreshBootstrap();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to sync full catalog.');
    } finally {
      setSyncingCatalog(false);
    }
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
        sku: editing.sku,
        name: editing.name,
        categorySlug: selectedCat?.slug || editing.category_slug,
        categoryName: selectedCat?.name || editing.category_slug,
        subcategory: editing.subcategory,
        shortDescription: editing.short_description,
        fullDescription: editing.full_description,
        textureGrainSize: editing.texture_grain_size,
        naturalColorAppearance: editing.natural_color_appearance,
        ingredientsComposition: editing.ingredients_composition,
        wholesaleInfo: editing.wholesale_info,
        storageInstructions: editing.storage_instructions,
        shelfLife: editing.shelf_life,
        qaDocumentation: editing.qa_documentation,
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
        exportSpecs: editing.export_specs,
        faqs: editing.faqs.filter((f) => f.question.trim() && f.answer.trim()),
        privateLabelEnabled: editing.private_label_enabled,
        seoTitle: editing.seo_title,
        seoDescription: editing.seo_description,
        seoKeywords: editing.seo_keywords,
        isPublished: editing.is_published,
        featured: editing.featured,
        sortOrder: editing.sort_order,
      });

      if (editing.isNew) {
        await createStandardPackagingsForProductInFirestore(
          resolvedSlug,
          selectedCat?.slug || editing.category_slug
        ).catch(() => undefined);
      }

      setMsg(
        editing.isNew
          ? `Product "${editing.name}" and its dedicated packaging slots permanently created in Firebase Firestore.`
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
    if (newCatImageUrl.trim() && !isSafeCategoryImageUrl(newCatImageUrl.trim())) {
      setErrMsg('Please provide a valid HTTPS/relative image URL or upload an image file.');
      return;
    }
    try {
      await saveCategoryToFirestore({
        name: newCatName.trim(),
        imageUrl: newCatImageUrl.trim(),
        sortOrder: categories.length + 1,
        isActive: true,
      });
      setNewCatName('');
      setNewCatImageUrl('');
      setMsg('Category saved permanently to Firebase Firestore and synced live.');
      await load();
      await refreshBootstrap();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to add category.');
    }
  };

  const handleCategoryFileUpload = async (cat: ProductCategory, file: File | undefined) => {
    if (!file) return;
    setUploadingCatSlug(cat.slug);
    setMsg(null);
    setErrMsg(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      await saveCategoryToFirestore({
        slug: cat.slug,
        name: cat.name,
        description: cat.description,
        imageUrl: dataUrl,
        sortOrder: cat.sort_order,
        isActive: cat.is_active === 1,
      });
      if (editingCat?.slug === cat.slug) {
        setEditingCat({ ...editingCat, image_url: dataUrl });
      }
      setMsg(`Image for "${cat.name}" saved to Firebase Firestore and updated on homepage.`);
      await load();
      await refreshBootstrap();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to upload category image.');
    } finally {
      setUploadingCatSlug(null);
    }
  };

  const handleNewCategoryFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingNewCat(true);
    setErrMsg(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setNewCatImageUrl(dataUrl);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to process image file.');
    } finally {
      setUploadingNewCat(false);
    }
  };

  const saveCategoryEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCat) return;
    setSavingCatSlug(editingCat.slug);
    setMsg(null);
    setErrMsg(null);
    if (!editingCat.name.trim()) {
      setErrMsg('Category name is required.');
      setSavingCatSlug(null);
      return;
    }
    if (editingCat.image_url.trim() && !isSafeCategoryImageUrl(editingCat.image_url.trim())) {
      setErrMsg('Please provide a valid HTTPS/relative image URL or upload an image.');
      setSavingCatSlug(null);
      return;
    }
    try {
      await saveCategoryToFirestore({
        slug: editingCat.slug,
        name: editingCat.name.trim(),
        description: editingCat.description.trim(),
        imageUrl: editingCat.image_url.trim(),
        sortOrder: editingCat.sort_order,
        isActive: editingCat.is_active,
      });
      setMsg(`Category "${editingCat.name.trim()}" saved permanently to Firebase Firestore.`);
      setEditingCat(null);
      await load();
      await refreshBootstrap();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to update category.');
    } finally {
      setSavingCatSlug(null);
    }
  };

  const deleteCategory = async (slug: string, name: string) => {
    setMsg(null);
    setErrMsg(null);
    try {
      await deleteCategoryFromFirestore(slug);
      setConfirmDeleteCatSlug(null);
      if (editingCat?.slug === slug) setEditingCat(null);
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
          <p className="text-xs text-[#777174]">Manage homepage category images, headings, specifications, grades, and catalog items live on Firestore.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncingCatalog}
            onClick={() => void handleSyncFullCatalog()}
            className="px-3.5 py-2 rounded-lg border border-[#EAD9D6] bg-white text-xs font-semibold text-[#6E202A] hover:bg-[#FAF2F1] disabled:opacity-60"
          >
            {syncingCatalog ? 'Syncing Firestore...' : 'Sync Full 109-Product Catalog & Shipping'}
          </button>
          <button
            type="button"
            onClick={() => openEditor()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6E202A] text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" /> Add Product
          </button>
        </div>
      </div>

      {errMsg && (
        <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
          {errMsg}
        </div>
      )}
      {msg && <div className="p-3 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs text-[#6E202A]">{msg}</div>}

      {/* Categories & Homepage Images Management */}
      <div className="bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[#6E202A]">
              Homepage Categories &amp; Images (Saved in Firebase Firestore)
            </div>
            <p className="text-[11px] text-[#777174] mt-0.5">
              Upload or update any category image below — changes sync automatically to the homepage Category Grid.
            </p>
          </div>
          <span className="text-[11px] font-medium text-[#777174]">{categories.length} Categories</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((c) => {
            const isUploading = uploadingCatSlug === c.slug;
            const isEditingThis = editingCat?.slug === c.slug;
            const defaultMatch = getDefaultCategoryBySlug(c.slug);

            return (
              <div
                key={c.slug}
                className="border border-[#EFE3E1] rounded-xl overflow-hidden bg-[#FAF2F1]/30 flex flex-col"
              >
                <div className="aspect-[4/3] bg-[#FAF2F1] relative overflow-hidden">
                  <SafeImage src={c.image_url} alt={c.name} className="w-full h-full object-cover" />
                  {isUploading && (
                    <div className="absolute inset-0 bg-[#292426]/60 text-white flex items-center justify-center text-xs font-semibold">
                      Uploading &amp; saving...
                    </div>
                  )}
                </div>

                <div className="p-3.5 flex-1 flex flex-col justify-between gap-3 bg-white">
                  {isEditingThis && editingCat ? (
                    <form onSubmit={saveCategoryEdit} className="space-y-2.5">
                      <div>
                        <label className="block text-[10px] font-semibold uppercase text-[#777174] mb-0.5">
                          Category Heading
                        </label>
                        <input
                          type="text"
                          required
                          value={editingCat.name}
                          onChange={(e) => setEditingCat({ ...editingCat, name: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#EAD9D6] text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold uppercase text-[#777174] mb-0.5">
                          Image URL or Uploaded Data
                        </label>
                        <input
                          type="text"
                          value={editingCat.image_url.startsWith('data:') ? '[Uploaded compressed image]' : editingCat.image_url}
                          onChange={(e) => setEditingCat({ ...editingCat, image_url: e.target.value })}
                          placeholder="https://... or upload image file"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#EAD9D6] text-xs"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <button
                          type="submit"
                          disabled={savingCatSlug === c.slug}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#6E202A] text-white text-[11px] font-semibold disabled:opacity-60"
                        >
                          <Check className="w-3 h-3" />
                          {savingCatSlug === c.slug ? 'Saving...' : 'Save'}
                        </button>
                        {defaultMatch && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditingCat({ ...editingCat, image_url: defaultMatch.image_url })
                            }
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#EAD9D6] text-[11px] text-[#777174] hover:text-[#292426]"
                            title="Reset to default studio photo"
                          >
                            <RotateCcw className="w-3 h-3" /> Default
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingCat(null)}
                          className="px-2 py-1.5 rounded-lg border border-[#EAD9D6] text-[11px] text-[#777174] ml-auto"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-serif-display text-lg font-semibold text-[#292426] leading-snug">
                            {c.name}
                          </h3>
                          <span className="text-[10px] font-mono text-[#777174] shrink-0 pt-1">#{c.sort_order}</span>
                        </div>
                        <p className="text-[11px] text-[#777174] font-mono truncate">{c.slug}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#F4EAE8]">
                        <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#6E202A] hover:bg-[#581820] text-white text-[11px] font-semibold cursor-pointer transition-colors">
                          <Upload className="w-3 h-3" />
                          <span>{isUploading ? 'Saving...' : 'Upload Image'}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            disabled={isUploading}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              void handleCategoryFileUpload(c, file);
                            }}
                            className="sr-only"
                            aria-label={`Upload image for ${c.name}`}
                          />
                        </label>

                        <button
                          type="button"
                          onClick={() =>
                            setEditingCat({
                              slug: c.slug,
                              name: c.name,
                              description: c.description,
                              image_url: c.image_url,
                              sort_order: c.sort_order,
                              is_active: c.is_active === 1,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#EAD9D6] text-[11px] font-medium text-[#292426] hover:bg-[#FAF2F1]"
                          title={`Edit ${c.name} details or URL`}
                        >
                          <Edit3 className="w-3 h-3" /> Edit
                        </button>

                        {confirmDeleteCatSlug === c.slug ? (
                          <span className="inline-flex items-center gap-1 ml-auto">
                            <button
                              type="button"
                              onClick={() => void deleteCategory(c.slug, c.name)}
                              className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-semibold"
                            >
                              Remove
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteCatSlug(null)}
                              className="px-2 py-1 rounded border border-[#EAD9D6] bg-white text-[10px]"
                            >
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCatSlug(c.slug)}
                            className="text-rose-600 hover:text-rose-800 p-1.5 rounded transition-colors ml-auto"
                            title={`Delete category ${c.name}`}
                            aria-label={`Delete category ${c.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Add New Category Row */}
        <div className="pt-3 border-t border-[#EFE3E1] flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder="New category heading (e.g. Salt Grinders)"
            className="px-3 py-2 rounded-lg border border-[#EAD9D6] text-xs flex-1 min-w-[200px]"
          />
          <input
            type="text"
            value={newCatImageUrl.startsWith('data:') ? '[Uploaded image ready]' : newCatImageUrl}
            onChange={(e) => setNewCatImageUrl(e.target.value)}
            placeholder="Optional image URL"
            className="px-3 py-2 rounded-lg border border-[#EAD9D6] text-xs flex-1 min-w-[180px]"
          />
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#EAD9D6] bg-[#FAF2F1] text-[#6E202A] text-xs font-medium cursor-pointer hover:bg-[#F3E2DF]">
            <ImagePlus className="w-3.5 h-3.5" />
            <span>{uploadingNewCat ? 'Processing...' : 'Choose Image'}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              disabled={uploadingNewCat}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                void handleNewCategoryFileUpload(file);
              }}
              className="sr-only"
            />
          </label>
          <button
            type="button"
            onClick={() => void addCategory()}
            disabled={!newCatName.trim() || uploadingNewCat}
            className="px-4 py-2 rounded-lg bg-[#292426] hover:bg-black text-white text-xs font-semibold disabled:opacity-50"
          >
            Add Category
          </button>
        </div>
      </div>

      {/* Product Filters & Table */}
      {(() => {
        const q = productSearch.trim().toLowerCase();
        const filteredProducts = products.filter((p) => {
          if (productCategoryFilter !== 'all' && p.category_slug !== productCategoryFilter) return false;
          if (!q) return true;
          const hay = `${p.name} ${p.sku || ''} ${p.slug} ${p.subcategory || ''} ${p.category_name || ''}`.toLowerCase();
          return hay.includes(q);
        });
        const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ADMIN_PRODUCTS_PAGE_SIZE));
        const safePage = Math.min(productPage, totalPages);
        const startIdx = (safePage - 1) * ADMIN_PRODUCTS_PAGE_SIZE;
        const pageItems = filteredProducts.slice(startIdx, startIdx + ADMIN_PRODUCTS_PAGE_SIZE);

        return (
          <div className="bg-white border border-[#EAD9D6] rounded-xl overflow-hidden">
            <div className="p-4 border-b border-[#EFE3E1] flex flex-wrap items-center justify-between gap-3 bg-[#FAF2F1]/40">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#777174] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={productSearch}
                    onChange={(e) => {
                      setProductSearch(e.target.value);
                      setProductPage(1);
                    }}
                    placeholder="Filter by SKU, name, or finish..."
                    className="pl-8 pr-3 py-1.5 rounded-lg border border-[#EAD9D6] bg-white text-xs w-60"
                  />
                </div>
                <select
                  aria-label="Filter products by category"
                  value={productCategoryFilter}
                  onChange={(e) => {
                    setProductCategoryFilter(e.target.value);
                    setProductPage(1);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[#EAD9D6] bg-white text-xs"
                >
                  <option value="all">All Categories ({products.length})</option>
                  {categories.map((c) => {
                    const count = products.filter((p) => p.category_slug === c.slug).length;
                    return (
                      <option key={c.slug} value={c.slug}>
                        {c.name} ({count})
                      </option>
                    );
                  })}
                </select>
              </div>
              <div className="text-xs text-[#777174] tabular-nums">
                Showing {filteredProducts.length === 0 ? 0 : startIdx + 1}–{Math.min(startIdx + pageItems.length, filteredProducts.length)} of {filteredProducts.length} SKUs
              </div>
            </div>

            <div className="overflow-x-auto">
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
                  {pageItems.map((p) => (
                    <tr key={p.slug}>
                      <td className="px-4 py-3 font-medium text-[#292426]">
                        <div>{p.name}</div>
                        {p.sku && <div className="text-[10px] font-mono text-[#BD7770]">{p.sku}</div>}
                      </td>
                      <td className="px-4 py-3 text-[#777174]">
                        <div>{p.category_name || p.category_slug || '-'}</div>
                        {p.subcategory && <div className="text-[10px] text-[#777174]">{p.subcategory}</div>}
                      </td>
                      <td className="px-4 py-3 text-[#777174]">{p.moq}</td>
                      <td className="px-4 py-3">{p.is_published ? 'Published' : 'Draft'}</td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditor(p, false, 'packaging')}
                          aria-label={`Upload packaging images for ${p.name}`}
                          className="text-[#6E202A] hover:text-[#581820]"
                          title="Upload packaging images for this product"
                        >
                          <Package className="w-4 h-4 inline" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditor(p)}
                          aria-label={`Edit ${p.name}`}
                          className="text-[#6E202A] hover:underline"
                          title="Edit product"
                        >
                          <Edit3 className="w-4 h-4 inline" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditor(p, true)}
                          aria-label={`Duplicate ${p.name}`}
                          className="text-[#292426] hover:text-[#6E202A]"
                          title="Duplicate product"
                        >
                          <FilePlus2 className="w-4 h-4 inline" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteProduct(p)}
                          aria-label={`Delete ${p.name}`}
                          className="text-rose-600 hover:underline"
                          title="Delete product"
                        >
                          <Trash2 className="w-4 h-4 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {pageItems.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-[#777174]">
                        No products match this category/search filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="px-4 py-3 border-t border-[#EFE3E1] flex items-center justify-between text-xs">
                <span className="text-[#777174]">
                  Page {safePage} of {totalPages}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setProductPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1 rounded border border-[#EAD9D6] disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setProductPage((p) => Math.min(totalPages, p + 1))}
                    className="px-3 py-1 rounded border border-[#EAD9D6] disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Comprehensive Product Editor Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={saveProduct}
            className="bg-white border border-[#EAD9D6] rounded-2xl max-w-3xl w-full p-6 space-y-4 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[#EFE3E1] pb-3">
              <h3 className="font-serif-display text-2xl font-semibold">
                {editing.isNew ? 'New / Duplicated Product' : `Edit ${editing.name}`}
              </h3>
              <button type="button" onClick={() => setEditing(null)} aria-label="Close product editor">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Editor Tabs */}
            <div className="flex flex-wrap gap-1.5 border-b border-[#EFE3E1] pb-2">
              {(
                [
                  ['basic', 'Basic & SKU'],
                  ['edible', 'Specs, Care & FAQs'],
                  ['export', 'Specs & Verified Export'],
                  ['seo', 'Images & SEO'],
                  ['packaging', `Packaging Images (${modalPackagings.length})`],
                ] as const
              ).map(([tabKey, tabLabel]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setEditorTab(tabKey)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    editorTab === tabKey
                      ? 'bg-[#6E202A] text-white'
                      : 'bg-[#FAF2F1] text-[#292426] hover:bg-[#F3E2DF]'
                  }`}
                >
                  {tabLabel}
                </button>
              ))}
            </div>

            {editorTab === 'basic' && (
              <div className="space-y-4">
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
                    <label className="block font-semibold mb-1">Unique SKU / Product Code</label>
                    <input
                      value={editing.sku}
                      onChange={(e) => setEditing({ ...editing, sku: e.target.value })}
                      placeholder="e.g. RY-ED-01"
                      className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] font-mono"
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
                    <label className="block font-semibold mb-1">Subcategory</label>
                    <input
                      value={editing.subcategory}
                      onChange={(e) => setEditing({ ...editing, subcategory: e.target.value })}
                      placeholder="e.g. Fine & Extra Fine"
                      className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">URL Slug</label>
                    <input
                      value={editing.slug}
                      onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                      placeholder="auto-generated if empty"
                      className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Summary MOQ Label</label>
                    <input
                      value={editing.moq}
                      onChange={(e) => setEditing({ ...editing, moq: e.target.value })}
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
                    <label className="block font-semibold mb-1">Applications (comma-separated)</label>
                    <input
                      value={editing.applicationsText}
                      onChange={(e) => setEditing({ ...editing, applicationsText: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                    />
                  </div>
                </div>
              </div>
            )}

            {editorTab === 'edible' && (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Salt Texture &amp; Grain Size</label>
                    <input
                      value={editing.texture_grain_size}
                      onChange={(e) => setEditing({ ...editing, texture_grain_size: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Natural Colour &amp; Appearance</label>
                    <input
                      value={editing.natural_color_appearance}
                      onChange={(e) => setEditing({ ...editing, natural_color_appearance: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Ingredients &amp; Composition</label>
                  <textarea
                    rows={2}
                    value={editing.ingredients_composition}
                    onChange={(e) => setEditing({ ...editing, ingredients_composition: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Storage Instructions</label>
                    <input
                      value={editing.storage_instructions}
                      onChange={(e) => setEditing({ ...editing, storage_instructions: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Shelf-Life / Stability Note</label>
                    <input
                      value={editing.shelf_life}
                      onChange={(e) => setEditing({ ...editing, shelf_life: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Wholesale &amp; Bulk Order Information</label>
                  <textarea
                    rows={2}
                    value={editing.wholesale_info}
                    onChange={(e) => setEditing({ ...editing, wholesale_info: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">QA &amp; Laboratory Documentation Note</label>
                  <input
                    value={editing.qa_documentation}
                    onChange={(e) => setEditing({ ...editing, qa_documentation: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                  />
                </div>
                <div className="space-y-2 pt-2 border-t border-[#EFE3E1]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Product-Specific FAQs</span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          faqs: [...editing.faqs, { question: '', answer: '' }],
                        })
                      }
                      className="text-[#6E202A] font-semibold hover:underline"
                    >
                      + Add FAQ
                    </button>
                  </div>
                  {editing.faqs.map((faq, i) => (
                    <div key={i} className="grid grid-cols-12 gap-2 items-start">
                      <input
                        placeholder="Question"
                        value={faq.question}
                        onChange={(e) => {
                          const next = [...editing.faqs];
                          next[i] = { ...faq, question: e.target.value };
                          setEditing({ ...editing, faqs: next });
                        }}
                        className="col-span-5 px-2.5 py-1.5 rounded border border-[#EAD9D6]"
                      />
                      <input
                        placeholder="Answer"
                        value={faq.answer}
                        onChange={(e) => {
                          const next = [...editing.faqs];
                          next[i] = { ...faq, answer: e.target.value };
                          setEditing({ ...editing, faqs: next });
                        }}
                        className="col-span-6 px-2.5 py-1.5 rounded border border-[#EAD9D6]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({ ...editing, faqs: editing.faqs.filter((_, idx) => idx !== i) })
                        }
                        className="col-span-1 text-rose-600 pt-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {editorTab === 'export' && (
              <div className="space-y-4 text-xs">
                <div className="space-y-2">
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
                        placeholder="Key"
                        value={spec.spec_key}
                        onChange={(e) => {
                          const next = [...editing.specifications];
                          next[idx] = { ...spec, spec_key: e.target.value };
                          setEditing({ ...editing, specifications: next });
                        }}
                        className="col-span-5 px-2.5 py-1.5 rounded border border-[#EAD9D6]"
                      />
                      <input
                        placeholder="Value"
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

                <div className="border-t border-[#EFE3E1] pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Origin</label>
                    <input
                      value={editing.origin}
                      onChange={(e) => setEditing({ ...editing, origin: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Verified HS Code (only if verified)</label>
                    <input
                      value={editing.export_specs.hsCode || ''}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          export_specs: { ...editing.export_specs, hsCode: e.target.value },
                        })
                      }
                      placeholder="Leave blank unless officially verified"
                      className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                    />
                  </div>
                  <label className="sm:col-span-2 flex items-center gap-2 font-medium text-[#6E202A]">
                    <input
                      type="checkbox"
                      checked={Boolean(editing.export_specs.isVerifiedHsCode)}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          export_specs: { ...editing.export_specs, isVerifiedHsCode: e.target.checked },
                        })
                      }
                    />
                    Display HS Code publicly on Product Detail page (Admin confirms verified)
                  </label>
                  <div>
                    <label className="block font-semibold mb-1">Net / Gross Weight Summary</label>
                    <input
                      value={editing.export_specs.netWeightPerUnit || ''}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          export_specs: { ...editing.export_specs, netWeightPerUnit: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Export Carton / Palletization</label>
                    <input
                      value={editing.export_specs.palletization || ''}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          export_specs: { ...editing.export_specs, palletization: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Lead Time</label>
                    <input
                      value={editing.export_specs.leadTime || ''}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          export_specs: { ...editing.export_specs, leadTime: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Verified Certifications Summary</label>
                    <input
                      value={editing.export_specs.certificationsVerified || ''}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          export_specs: { ...editing.export_specs, certificationsVerified: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Fragility / Freight Handling Class</label>
                    <select
                      value={editing.export_specs.fragilityClass || 'standard'}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          export_specs: {
                            ...editing.export_specs,
                            fragilityClass: e.target.value as ProductExportSpecs['fragilityClass'],
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white"
                    >
                      <option value="standard">Standard Dry Cargo</option>
                      <option value="fragile">Fragile Handcrafted / Lighting (Foam Crate)</option>
                      <option value="heavy-bulk">Heavy Bulk / Industrial / Licks</option>
                      <option value="oversized-crate">Oversized / Palletized Tiles &amp; Slabs (Custom Quote)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Electrical / Lighting Compliance (if applicable)</label>
                    <input
                      value={editing.export_specs.electricalSpecs || ''}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          export_specs: { ...editing.export_specs, electricalSpecs: e.target.value },
                        })
                      }
                      placeholder="e.g. UL / CE / BS-1363 Cord 110V-240V E14 15W"
                      className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold mb-1">Usage, Seasoning &amp; Care Instructions</label>
                    <textarea
                      rows={2}
                      value={editing.export_specs.careInstructions || ''}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          export_specs: { ...editing.export_specs, careInstructions: e.target.value },
                        })
                      }
                      placeholder="Thermal seasoning, dry storage, damp wipe care..."
                      className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                    />
                  </div>
                </div>
              </div>
            )}

            {editorTab === 'seo' && (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <div>
                    <label className="block font-semibold mb-1">Primary Image URL or Upload</label>
                    <input
                      value={editing.primary_image.startsWith('data:') ? '[Uploaded compressed image]' : editing.primary_image}
                      onChange={(e) => setEditing({ ...editing, primary_image: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                    />
                  </div>
                  <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#6E202A] text-white font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingProdImg ? 'Compressing...' : 'Upload Product Photo'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        void handleProductPrimaryImageUpload(f);
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Salt Gallery URLs (comma-separated)</label>
                  <input
                    value={editing.galleryText}
                    onChange={(e) => setEditing({ ...editing, galleryText: e.target.value })}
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
                  <textarea
                    rows={2}
                    value={editing.seo_description}
                    onChange={(e) => setEditing({ ...editing, seo_description: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">SEO Keywords</label>
                  <input
                    value={editing.seo_keywords}
                    onChange={(e) => setEditing({ ...editing, seo_keywords: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]"
                  />
                </div>
              </div>
            )}

            {editorTab === 'packaging' && (
              <div className="space-y-4 text-xs">
                {editing.isNew ? (
                  <div className="p-4 rounded-xl bg-[#FAF2F1] border border-[#EAD9D6] text-[#6E202A]">
                    Save this product first to generate its isolated packaging formats, then upload separate packaging photos for each format.
                  </div>
                ) : loadingModalPkgs ? (
                  <div className="p-4 text-[#777174]">Loading packaging formats for {editing.name}...</div>
                ) : modalPackagings.length === 0 ? (
                  <div className="p-5 rounded-xl border border-dashed border-[#BD7770] text-center space-y-3">
                    <div className="text-xs font-semibold text-[#292426]">
                      No packaging options generated yet for {editing.name}.
                    </div>
                    <button
                      type="button"
                      disabled={generatingModalPkgs}
                      onClick={() => void handleGenerateModalPackagings()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#6E202A] text-white text-xs font-semibold disabled:opacity-60"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {generatingModalPkgs ? 'Generating...' : 'Generate Standard Packaging Set'}
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="text-[11px] text-[#777174]">
                      Uploading below saves directly for <strong className="text-[#292426]">{editing.name}</strong> ({editing.sku || editing.slug}) only — never shared across other products.
                    </div>
                    <div className="space-y-3">
                      {modalPackagings.map((pk) => {
                        const views: Array<{ view: PackagingImageView; label: string }> = [
                          { view: 'front', label: 'Front' },
                          { view: 'back', label: 'Back' },
                          { view: 'side', label: 'Side' },
                          { view: 'detail', label: 'Close-Up' },
                        ];
                        return (
                          <div key={pk.slug} className="border border-[#EAD9D6] rounded-xl p-3 space-y-2.5 bg-[#FAF2F1]/30">
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <div className="font-semibold text-[#292426]">{pk.name}</div>
                                <div className="text-[10px] text-[#777174]">
                                  MOQ {pk.moq} {pk.moqUnit} · {pk.weightsAvailable.join(', ')}
                                </div>
                              </div>
                              <span className="px-2 py-0.5 rounded bg-white border border-[#EAD9D6] text-[10px] font-semibold uppercase text-[#6E202A]">
                                {pk.packagingType}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              {views.map(({ view, label }) => {
                                const current = pk.images.find((i) => i.view === view)?.url || '';
                                const busy = pkgBusyKey === `${pk.slug}:${view}`;
                                return (
                                  <div key={view} className="border border-[#EFE3E1] rounded-lg p-1.5 bg-white space-y-1">
                                    <div className="flex items-center justify-between text-[10px] font-semibold text-[#6E202A]">
                                      <span>{label}</span>
                                      {current && (
                                        <button
                                          type="button"
                                          disabled={busy}
                                          onClick={() => void handleModalPkgClear(pk, view)}
                                          className="text-rose-600 hover:underline"
                                        >
                                          Clear
                                        </button>
                                      )}
                                    </div>
                                    <div className="aspect-[4/3] rounded bg-[#FAF2F1] overflow-hidden flex items-center justify-center">
                                      {current ? (
                                        <SafeImage src={current} alt={`${pk.name} ${label}`} className="w-full h-full object-cover" />
                                      ) : (
                                        <ImagePlus className="w-4 h-4 text-[#BD7770]/70" />
                                      )}
                                    </div>
                                    <label className="w-full inline-flex items-center justify-center gap-1 px-1.5 py-1 rounded bg-[#6E202A] text-white text-[10px] font-semibold cursor-pointer">
                                      <Upload className="w-2.5 h-2.5" />
                                      <span>{busy ? 'Saving...' : current ? 'Replace' : 'Upload'}</span>
                                      <input
                                        type="file"
                                        accept="image/png,image/jpeg,image/webp"
                                        disabled={busy}
                                        onChange={(e) => {
                                          const f = e.target.files?.[0];
                                          e.target.value = '';
                                          void handleModalPkgUpload(pk, view, f);
                                        }}
                                        className="sr-only"
                                      />
                                    </label>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-5 pt-2 border-t border-[#EFE3E1] text-xs font-medium">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editing.is_published}
                  onChange={(e) => setEditing({ ...editing, is_published: e.target.checked })}
                />
                Publish on public website
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editing.private_label_enabled}
                  onChange={(e) => setEditing({ ...editing, private_label_enabled: e.target.checked })}
                />
                Enable Private Label CTA
              </label>
            </div>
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
