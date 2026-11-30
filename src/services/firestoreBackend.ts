import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BLUEPRINT_LIMITS,
  clampStr,
  db,
  handleFirestoreError,
  OperationType,
  sanitizeId,
} from '../firebase';
import {
  DEFAULT_BLOG_POSTS,
  DEFAULT_CATEGORIES,
  DEFAULT_CMS_PAGES,
  DEFAULT_DESIGN_TOKENS,
  DEFAULT_DESTINATIONS,
  DEFAULT_HOME_SECTIONS,
  DEFAULT_NAVIGATION,
  DEFAULT_PACKAGING,
  DEFAULT_PRODUCT_DETAILS,
  DEFAULT_SITE_SETTINGS,
  DEFAULT_TESTIMONIALS,
} from '../data/defaultSiteData';
import type {
  BlogPost,
  Certification,
  DesignTokens,
  ExportDestination,
  PackagingOption,
  PageSection,
  Product,
  ProductCategory,
  SiteBootstrap,
  Testimonial,
} from '../types/raya';

export interface ProductSpecItem {
  spec_key: string;
  spec_value: string;
  unit: string;
}

export interface AdminProductRecord extends Product {
  gallery: string[];
  specifications: ProductSpecItem[];
}

export interface CmsPageRecord {
  slug: string;
  page_title: string;
  seo_title: string;
  seo_description: string;
  content: Record<string, unknown>;
  isPublic: boolean;
}

export interface MediaItemRecord {
  id: string;
  slug: string;
  title: string;
  fileUrl: string;
  folder: string;
  mimeType: string;
}

export interface AdminMemberRecord {
  uid: string;
  email: string;
  fullName?: string;
  role: 'super_admin' | 'sales_manager' | 'content_editor';
}

function stableNumericId(slug: string, fallbackIndex: number): number {
  let hash = 0;
  for (let i = 0; i < slug.length; i += 1) {
    hash = (hash * 31 + slug.charCodeAt(i)) | 0;
  }
  const abs = Math.abs(hash);
  return abs > 0 ? abs : fallbackIndex + 1;
}

function mapDocToCategory(slug: string, raw: Record<string, unknown>, idx: number): ProductCategory {
  return {
    id: stableNumericId(slug, idx),
    name: String(raw.name || slug),
    slug: String(raw.slug || slug),
    description: String(raw.description || ''),
    image_url: String(raw.imageUrl || ''),
    sort_order: Number(raw.sortOrder ?? idx + 1),
    is_active: raw.isActive === false ? 0 : 1,
  };
}

function mapDocToProduct(slug: string, raw: Record<string, unknown>, idx: number): AdminProductRecord {
  const grades = Array.isArray(raw.grades) ? raw.grades.map(String) : [];
  const packaging = Array.isArray(raw.packagingOptions) ? raw.packagingOptions.map(String) : [];
  const applications = Array.isArray(raw.applications) ? raw.applications.map(String) : [];
  const gallery = Array.isArray(raw.gallery) ? raw.gallery.map(String) : [];
  const specsRaw = Array.isArray(raw.specifications) ? raw.specifications : [];
  const specifications: ProductSpecItem[] = specsRaw.map((s) => {
    const obj = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
    return {
      spec_key: String(obj.spec_key || obj.key || ''),
      spec_value: String(obj.spec_value || obj.value || ''),
      unit: String(obj.unit || ''),
    };
  });
  const catSlug = String(raw.categorySlug || '');

  return {
    id: stableNumericId(slug, idx),
    category_id: catSlug ? stableNumericId(catSlug, 0) : null,
    category_name: String(raw.categoryName || catSlug || ''),
    category_slug: catSlug,
    name: String(raw.name || slug),
    slug: String(raw.slug || slug),
    short_description: String(raw.shortDescription || ''),
    full_description: String(raw.fullDescription || ''),
    grades_json: JSON.stringify(grades),
    variations_json: JSON.stringify(specifications.map((s) => `${s.spec_key}: ${s.spec_value}${s.unit ? ` ${s.unit}` : ''}`)),
    packaging_options_json: JSON.stringify(packaging),
    applications_json: JSON.stringify(applications),
    moq: String(raw.moq || ''),
    origin: String(raw.origin || 'Khewra Salt Range, Punjab, Pakistan'),
    primary_image: String(raw.primaryImage || gallery[0] || ''),
    seo_title: String(raw.seoTitle || ''),
    seo_description: String(raw.seoDescription || ''),
    is_published: raw.isPublished === false ? 0 : 1,
    featured: raw.featured ? 1 : 0,
    view_count: 0,
    quote_count: 0,
    sort_order: Number(raw.sortOrder ?? idx + 1),
    gallery: gallery.length > 0 ? gallery : raw.primaryImage ? [String(raw.primaryImage)] : [],
    specifications,
  };
}

function mapDocToBlogPost(slug: string, raw: Record<string, unknown>, idx: number): BlogPost {
  const catSlug = String(raw.categorySlug || 'export-logistics');
  return {
    id: stableNumericId(slug, idx),
    category_id: stableNumericId(catSlug, 0),
    category_name: String(raw.categoryName || 'Export & Logistics'),
    category_slug: catSlug,
    title: String(raw.title || slug),
    slug: String(raw.slug || slug),
    excerpt: String(raw.excerpt || ''),
    content: String(raw.content || ''),
    featured_image: String(raw.featuredImage || ''),
    author_name: String(raw.authorName || 'THE RAYA Export Desk'),
    seo_title: String(raw.seoTitle || ''),
    seo_description: String(raw.seoDescription || ''),
    status: String(raw.status || 'published'),
    published_at: String(raw.publishedAt || new Date().toISOString().slice(0, 10)),
  };
}

function mapDocToCertification(slug: string, raw: Record<string, unknown>, idx: number): Certification {
  return {
    id: stableNumericId(slug, idx),
    slug: String(raw.slug || slug),
    title: String(raw.title || slug),
    issuing_organization: String(raw.issuingOrganization || ''),
    certificate_number: String(raw.certificateNumber || ''),
    issue_date: String(raw.issueDate || ''),
    expiry_date: String(raw.expiryDate || ''),
    file_url: String(raw.fileUrl || ''),
    doc_type: String(raw.docType || 'certificate'),
    is_verified: raw.isVerified === false ? 0 : 1,
    is_published: raw.isPublished === false ? 0 : 1,
  };
}

function mapDocToTestimonial(slug: string, raw: Record<string, unknown>, idx: number): Testimonial {
  return {
    id: stableNumericId(slug, idx),
    slug: String(raw.slug || slug),
    customer_name: String(raw.customerName || ''),
    company_name: String(raw.companyName || ''),
    country: String(raw.country || ''),
    quote_text: String(raw.quoteText || ''),
    rating: Number(raw.rating ?? 5),
    is_sample: raw.isSample ? 1 : 0,
    is_published: raw.isPublished === false ? 0 : 1,
  };
}

function mapDocToDestination(slug: string, raw: Record<string, unknown>, idx: number): ExportDestination {
  return {
    id: stableNumericId(slug, idx),
    slug: String(raw.slug || slug),
    country_name: String(raw.countryName || ''),
    country_code: String(raw.countryCode || 'PK'),
    region: String(raw.region || ''),
    shipping_methods: String(raw.shippingMethods || ''),
    transit_time_days: String(raw.transitTimeDays || ''),
    min_order_volume: String(raw.minOrderVolume || ''),
    notes: String(raw.notes || ''),
    map_x: Number(raw.mapX ?? 50),
    map_y: Number(raw.mapY ?? 50),
    is_active: raw.isActive === false ? 0 : 1,
  };
}

function mapDocToPackaging(slug: string, raw: Record<string, unknown>, idx: number): PackagingOption {
  return {
    id: stableNumericId(slug, idx),
    slug: String(raw.slug || slug),
    name: String(raw.name || ''),
    category_type: String(raw.categoryType || ''),
    sizes_available: String(raw.sizesAvailable || ''),
    material: String(raw.material || ''),
    private_label_supported: raw.privateLabelSupported === false ? 0 : 1,
    moq: String(raw.moq || ''),
    description: String(raw.description || ''),
    image_url: String(raw.imageUrl || ''),
  };
}

function mapDocToPageSection(sectionKey: string, raw: Record<string, unknown>, idx: number): PageSection {
  const contentObj = raw.content && typeof raw.content === 'object' ? raw.content : {};
  return {
    id: stableNumericId(sectionKey, idx),
    section_key: String(raw.sectionKey || sectionKey),
    section_type: String(raw.sectionType || 'custom'),
    title: String(raw.title || ''),
    subtitle: String(raw.subtitle || ''),
    content_json: JSON.stringify(contentObj),
    layout_variant: String(raw.layoutVariant || 'default'),
    sort_order: Number(raw.sortOrder ?? idx + 1),
    is_enabled: raw.isEnabled === false ? 0 : 1,
  };
}

export function mapSiteConfigDocToSettings(raw: Record<string, unknown> | undefined): Record<string, string> {
  if (!raw) return { ...DEFAULT_SITE_SETTINGS };
  return {
    ...DEFAULT_SITE_SETTINGS,
    site_name: String(raw.siteName ?? DEFAULT_SITE_SETTINGS.site_name),
    announcement_text: String(raw.announcementText ?? DEFAULT_SITE_SETTINGS.announcement_text),
    contact_email: String(raw.contactEmail ?? DEFAULT_SITE_SETTINGS.contact_email),
    contact_phone: String(raw.contactPhone ?? DEFAULT_SITE_SETTINGS.contact_phone),
    whatsapp_number: String(raw.whatsappNumber ?? DEFAULT_SITE_SETTINGS.whatsapp_number),
    business_address: String(raw.businessAddress ?? DEFAULT_SITE_SETTINGS.business_address),
    seo_default_title: String(raw.seoDefaultTitle ?? DEFAULT_SITE_SETTINGS.seo_default_title),
    seo_default_description: String(raw.seoDefaultDescription ?? DEFAULT_SITE_SETTINGS.seo_default_description),
    analytics_id: String(raw.analyticsId ?? ''),
    export_countries_stat: String(raw.exportCountriesStat ?? DEFAULT_SITE_SETTINGS.export_countries_stat),
    satisfaction_stat: String(raw.satisfactionStat ?? DEFAULT_SITE_SETTINGS.satisfaction_stat),
    experience_stat: String(raw.experienceYearsStat ?? DEFAULT_SITE_SETTINGS.experience_stat),
    maintenance_mode: raw.maintenanceMode ? '1' : '0',
  };
}

export async function fetchPublicBootstrapFromFirestore(isRootAdmin = false): Promise<SiteBootstrap> {
  const [
    configSnap,
    designSnap,
    catSnap,
    prodSnap,
    certSnap,
    testSnap,
    destSnap,
    pkgSnap,
    blogSnap,
    secSnap,
  ] = await Promise.all([
    getDoc(doc(db, 'siteConfig', 'public')).catch(() => null),
    getDoc(doc(db, 'designSettings', 'published')).catch(() => null),
    getDocs(
      isRootAdmin
        ? collection(db, 'categories')
        : query(collection(db, 'categories'), where('isActive', '==', true))
    ).catch(() => null),
    getDocs(
      isRootAdmin
        ? collection(db, 'products')
        : query(collection(db, 'products'), where('isPublished', '==', true))
    ).catch(() => null),
    getDocs(
      isRootAdmin
        ? collection(db, 'certifications')
        : query(collection(db, 'certifications'), where('isPublished', '==', true))
    ).catch(() => null),
    getDocs(
      isRootAdmin
        ? collection(db, 'testimonials')
        : query(collection(db, 'testimonials'), where('isPublished', '==', true))
    ).catch(() => null),
    getDocs(
      isRootAdmin
        ? collection(db, 'exportDestinations')
        : query(collection(db, 'exportDestinations'), where('isActive', '==', true))
    ).catch(() => null),
    getDocs(
      isRootAdmin
        ? collection(db, 'packagingOptions')
        : query(collection(db, 'packagingOptions'), where('isActive', '==', true))
    ).catch(() => null),
    getDocs(
      isRootAdmin
        ? collection(db, 'blogPosts')
        : query(collection(db, 'blogPosts'), where('status', '==', 'published'))
    ).catch(() => null),
    getDocs(
      isRootAdmin
        ? collection(db, 'pageSections')
        : query(collection(db, 'pageSections'), where('isEnabled', '==', true))
    ).catch(() => null),
  ]);

  const cloudInitialized = Boolean(configSnap?.exists());
  const settings = mapSiteConfigDocToSettings(
    configSnap?.exists() ? (configSnap.data() as Record<string, unknown>) : undefined
  );

  const designTokens: Partial<DesignTokens> = designSnap?.exists()
    ? { ...DEFAULT_DESIGN_TOKENS, ...(designSnap.data() as Partial<DesignTokens>) }
    : { ...DEFAULT_DESIGN_TOKENS };

  const fsCats = catSnap
    ? catSnap.docs
        .map((d, i) => mapDocToCategory(d.id, d.data() as Record<string, unknown>, i))
        .filter((c) => c.is_active === 1)
        .sort((a, b) => a.sort_order - b.sort_order)
    : [];

  const fsProds = prodSnap
    ? prodSnap.docs
        .map((d, i) => mapDocToProduct(d.id, d.data() as Record<string, unknown>, i))
        .filter((p) => p.is_published === 1)
        .sort((a, b) => a.sort_order - b.sort_order)
    : [];

  const fsCerts = certSnap
    ? certSnap.docs
        .map((d, i) => mapDocToCertification(d.id, d.data() as Record<string, unknown>, i))
        .filter((c) => c.is_published === 1)
    : [];

  const fsTestimonials = testSnap
    ? testSnap.docs
        .map((d, i) => mapDocToTestimonial(d.id, d.data() as Record<string, unknown>, i))
        .filter((t) => t.is_published === 1)
    : [];

  const fsDestinations = destSnap
    ? destSnap.docs
        .map((d, i) => mapDocToDestination(d.id, d.data() as Record<string, unknown>, i))
        .filter((d) => d.is_active === 1)
    : [];

  const fsPackaging = pkgSnap
    ? pkgSnap.docs.map((d, i) => mapDocToPackaging(d.id, d.data() as Record<string, unknown>, i))
    : [];

  const fsPosts = blogSnap
    ? blogSnap.docs
        .map((d, i) => mapDocToBlogPost(d.id, d.data() as Record<string, unknown>, i))
        .filter((b) => b.status === 'published')
        .sort((a, b) => b.published_at.localeCompare(a.published_at))
    : [];

  const fsSections = secSnap
    ? secSnap.docs
        .map((d, i) => mapDocToPageSection(d.id, d.data() as Record<string, unknown>, i))
        .sort((a, b) => a.sort_order - b.sort_order)
    : [];

  // Use Firestore records once cloud database is initialized; fall back to defaults only before initial seed
  const categories = cloudInitialized || fsCats.length > 0 ? fsCats : DEFAULT_CATEGORIES;
  const products =
    cloudInitialized || fsProds.length > 0
      ? fsProds
      : DEFAULT_PRODUCT_DETAILS.map((d) => d.product);
  const destinations =
    cloudInitialized || fsDestinations.length > 0 ? fsDestinations : DEFAULT_DESTINATIONS;
  const packagingOptions =
    cloudInitialized || fsPackaging.length > 0 ? fsPackaging : DEFAULT_PACKAGING;
  const blogPosts = cloudInitialized || fsPosts.length > 0 ? fsPosts : DEFAULT_BLOG_POSTS;
  const testimonials =
    cloudInitialized || fsTestimonials.length > 0 ? fsTestimonials : DEFAULT_TESTIMONIALS;
  const homeSections =
    fsSections.length > 0 ? fsSections : DEFAULT_HOME_SECTIONS;

  return {
    installed: true,
    maintenanceMode: settings.maintenance_mode === '1',
    settings,
    navigation: DEFAULT_NAVIGATION,
    categories,
    products,
    certifications: fsCerts,
    testimonials,
    destinations,
    packagingOptions,
    blogPosts,
    homeSections,
    designTokens,
  };
}

export async function fetchProductDetailFromFirestore(
  slug: string,
  isRootAdmin = false
): Promise<{
  product: AdminProductRecord | null;
  related: Product[];
}> {
  const safeSlug = sanitizeId(slug);
  try {
    const snap = await getDoc(doc(db, 'products', safeSlug));
    if (snap.exists()) {
      const prod = mapDocToProduct(snap.id, snap.data() as Record<string, unknown>, 0);
      const listSnap = await getDocs(
        isRootAdmin
          ? collection(db, 'products')
          : query(collection(db, 'products'), where('isPublished', '==', true))
      ).catch(() => null);
      const related = listSnap
        ? listSnap.docs
            .map((d, i) => mapDocToProduct(d.id, d.data() as Record<string, unknown>, i))
            .filter((p) => p.slug !== prod.slug && p.is_published === 1)
            .slice(0, 3)
        : [];
      return { product: prod, related };
    }
  } catch {
    // Fall back gracefully to seeded defaults if not yet seeded in Firestore
  }

  const fallback = DEFAULT_PRODUCT_DETAILS.find((d) => d.product.slug === slug);
  if (!fallback) return { product: null, related: [] };
  const related = DEFAULT_PRODUCT_DETAILS.filter((d) => d.product.slug !== slug)
    .slice(0, 3)
    .map((d) => d.product);
  return {
    product: {
      ...fallback.product,
      gallery: fallback.gallery,
      specifications: fallback.specifications,
    },
    related,
  };
}

export async function fetchBlogPostFromFirestore(
  slug: string,
  isRootAdmin = false
): Promise<{ post: BlogPost | null; related: BlogPost[] }> {
  const safeSlug = sanitizeId(slug);
  try {
    const snap = await getDoc(doc(db, 'blogPosts', safeSlug));
    if (snap.exists()) {
      const post = mapDocToBlogPost(snap.id, snap.data() as Record<string, unknown>, 0);
      const listSnap = await getDocs(
        isRootAdmin
          ? collection(db, 'blogPosts')
          : query(collection(db, 'blogPosts'), where('status', '==', 'published'))
      ).catch(() => null);
      const related = listSnap
        ? listSnap.docs
            .map((d, i) => mapDocToBlogPost(d.id, d.data() as Record<string, unknown>, i))
            .filter((p) => p.slug !== post.slug && p.status === 'published')
            .slice(0, 3)
        : [];
      return { post, related };
    }
  } catch {
    // Fallback to default article
  }
  const fallback = DEFAULT_BLOG_POSTS.find((p) => p.slug === slug) || null;
  const related = DEFAULT_BLOG_POSTS.filter((p) => p.slug !== slug).slice(0, 3);
  return { post: fallback, related };
}

export async function fetchCmsPageFromFirestore(slug: string): Promise<CmsPageRecord | null> {
  const safeSlug = sanitizeId(slug);
  try {
    const snap = await getDoc(doc(db, 'cmsPages', safeSlug));
    if (snap.exists()) {
      const d = snap.data() as Record<string, unknown>;
      return {
        slug: String(d.slug || safeSlug),
        page_title: String(d.pageTitle || safeSlug),
        seo_title: String(d.seoTitle || ''),
        seo_description: String(d.seoDescription || ''),
        content: (d.content && typeof d.content === 'object' ? d.content : {}) as Record<string, unknown>,
        isPublic: d.isPublic !== false,
      };
    }
  } catch {
    // Fallback to static CMS defaults before initial admin seed
  }
  const def = DEFAULT_CMS_PAGES.find((p) => p.slug === slug);
  if (!def) return null;
  return {
    slug: def.slug,
    page_title: def.pageTitle,
    seo_title: def.seoTitle,
    seo_description: def.seoDescription,
    content: def.content,
    isPublic: true,
  };
}

// ==============================================================
// Admin Firestore Writes & Seeding
// ==============================================================

export function buildSiteConfigPayload(settings: Record<string, string>): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    siteName: clampStr(settings.site_name, BLUEPRINT_LIMITS.siteNameMax) || 'THE RAYA',
    maintenanceMode: settings.maintenance_mode === '1',
    updatedAt: serverTimestamp(),
  };
  if (settings.announcement_text !== undefined) {
    payload.announcementText = clampStr(settings.announcement_text, BLUEPRINT_LIMITS.announcementMax);
  }
  if (settings.contact_email !== undefined) {
    payload.contactEmail = clampStr(settings.contact_email, BLUEPRINT_LIMITS.emailMax);
  }
  if (settings.contact_phone !== undefined) {
    payload.contactPhone = clampStr(settings.contact_phone, BLUEPRINT_LIMITS.contactPhoneMax);
  }
  if (settings.whatsapp_number !== undefined) {
    payload.whatsappNumber = clampStr(settings.whatsapp_number, BLUEPRINT_LIMITS.phoneMax);
  }
  if (settings.business_address !== undefined) {
    payload.businessAddress = clampStr(settings.business_address, BLUEPRINT_LIMITS.addressMax);
  }
  if (settings.seo_default_title !== undefined) {
    payload.seoDefaultTitle = clampStr(settings.seo_default_title, BLUEPRINT_LIMITS.seoTitleMax);
  }
  if (settings.seo_default_description !== undefined) {
    payload.seoDefaultDescription = clampStr(settings.seo_default_description, BLUEPRINT_LIMITS.seoDescMax);
  }
  if (settings.analytics_id !== undefined) {
    payload.analyticsId = clampStr(settings.analytics_id, BLUEPRINT_LIMITS.analyticsMax);
  }
  if (settings.export_countries_stat !== undefined) {
    payload.exportCountriesStat = clampStr(settings.export_countries_stat, BLUEPRINT_LIMITS.statMax);
  }
  if (settings.satisfaction_stat !== undefined) {
    payload.satisfactionStat = clampStr(settings.satisfaction_stat, BLUEPRINT_LIMITS.statMax);
  }
  if (settings.experience_stat !== undefined) {
    payload.experienceYearsStat = clampStr(settings.experience_stat, BLUEPRINT_LIMITS.statMax);
  }
  return payload;
}

export async function saveSiteConfigToFirestore(settings: Record<string, string>): Promise<void> {
  const payload = buildSiteConfigPayload(settings);
  try {
    await setDoc(doc(db, 'siteConfig', 'public'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'siteConfig/public');
  }
}

export async function saveCategoryToFirestore(input: {
  slug?: string;
  name: string;
  description?: string;
  imageUrl?: string;
  sortOrder?: number;
  isActive?: boolean;
}): Promise<ProductCategory> {
  const slug = sanitizeId(input.slug || input.name.toLowerCase(), BLUEPRINT_LIMITS.idMax);
  const name = clampStr(input.name, BLUEPRINT_LIMITS.categoryNameMax);
  const payload: Record<string, unknown> = {
    slug,
    name,
    sortOrder: Math.trunc(input.sortOrder ?? 10),
    isActive: input.isActive !== false,
    updatedAt: serverTimestamp(),
  };
  if (input.description !== undefined) {
    payload.description = clampStr(input.description, 500);
  }
  if (input.imageUrl !== undefined) {
    payload.imageUrl = clampStr(input.imageUrl, BLUEPRINT_LIMITS.imageUrlMax);
  }
  try {
    await setDoc(doc(db, 'categories', slug), payload);
    return mapDocToCategory(slug, payload, 0);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `categories/${slug}`);
  }
}

export async function deleteCategoryFromFirestore(slug: string): Promise<void> {
  const safeSlug = sanitizeId(slug);
  try {
    await deleteDoc(doc(db, 'categories', safeSlug));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `categories/${safeSlug}`);
  }
}

export async function saveProductToFirestore(input: {
  slug?: string;
  name: string;
  categorySlug?: string;
  categoryName?: string;
  shortDescription?: string;
  fullDescription?: string;
  moq?: string;
  origin?: string;
  primaryImage?: string;
  gallery?: string[];
  grades?: string[];
  packagingOptions?: string[];
  applications?: string[];
  specifications?: ProductSpecItem[];
  seoTitle?: string;
  seoDescription?: string;
  isPublished?: boolean;
  featured?: boolean;
  sortOrder?: number;
}): Promise<AdminProductRecord> {
  const slug = sanitizeId(input.slug || input.name.toLowerCase(), BLUEPRINT_LIMITS.idMax);
  const gallery = (input.gallery || [])
    .map((g) => clampStr(g, BLUEPRINT_LIMITS.imageUrlMax))
    .filter(Boolean)
    .slice(0, 15);
  const grades = (input.grades || [])
    .map((g) => clampStr(g, 160))
    .filter(Boolean)
    .slice(0, 25);
  const packagingOptions = (input.packagingOptions || [])
    .map((p) => clampStr(p, 200))
    .filter(Boolean)
    .slice(0, 25);
  const applications = (input.applications || [])
    .map((a) => clampStr(a, 160))
    .filter(Boolean)
    .slice(0, 25);
  const specifications = (input.specifications || [])
    .filter((s) => s.spec_key.trim() && s.spec_value.trim())
    .slice(0, 30)
    .map((s) => ({
      spec_key: clampStr(s.spec_key, 100),
      spec_value: clampStr(s.spec_value, 200),
      unit: clampStr(s.unit, 40),
    }));

  const payload: Record<string, unknown> = {
    slug,
    name: clampStr(input.name, BLUEPRINT_LIMITS.productNameMax) || slug,
    isPublished: input.isPublished !== false,
    featured: input.featured !== false,
    sortOrder: Math.trunc(input.sortOrder ?? 10),
    gallery,
    grades,
    packagingOptions,
    applications,
    specifications,
    updatedAt: serverTimestamp(),
  };

  if (input.categorySlug) payload.categorySlug = clampStr(input.categorySlug, BLUEPRINT_LIMITS.categorySlugMax);
  if (input.categoryName) payload.categoryName = clampStr(input.categoryName, BLUEPRINT_LIMITS.categoryNameMax);
  if (input.shortDescription !== undefined) {
    payload.shortDescription = clampStr(input.shortDescription, BLUEPRINT_LIMITS.shortDescriptionMax);
  }
  if (input.fullDescription !== undefined) {
    payload.fullDescription = clampStr(input.fullDescription, BLUEPRINT_LIMITS.fullDescriptionMax);
  }
  if (input.moq !== undefined) payload.moq = clampStr(input.moq, BLUEPRINT_LIMITS.moqMax);
  if (input.origin !== undefined) payload.origin = clampStr(input.origin, BLUEPRINT_LIMITS.originMax);
  if (input.primaryImage !== undefined) {
    payload.primaryImage = clampStr(input.primaryImage, BLUEPRINT_LIMITS.primaryImageMax);
  }
  if (input.seoTitle !== undefined) payload.seoTitle = clampStr(input.seoTitle, BLUEPRINT_LIMITS.seoTitleMax);
  if (input.seoDescription !== undefined) {
    payload.seoDescription = clampStr(input.seoDescription, BLUEPRINT_LIMITS.seoDescMax);
  }

  try {
    await setDoc(doc(db, 'products', slug), payload);
    return mapDocToProduct(slug, payload, 0);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `products/${slug}`);
  }
}

export async function deleteProductFromFirestore(slug: string): Promise<void> {
  const safeSlug = sanitizeId(slug);
  try {
    await deleteDoc(doc(db, 'products', safeSlug));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `products/${safeSlug}`);
  }
}

export async function saveBlogPostToFirestore(input: {
  slug?: string;
  title: string;
  excerpt?: string;
  content?: string;
  featuredImage?: string;
  authorName?: string;
  categoryName?: string;
  categorySlug?: string;
  seoTitle?: string;
  seoDescription?: string;
  status?: 'draft' | 'published' | 'scheduled';
  publishedAt?: string;
}): Promise<BlogPost> {
  const slug = sanitizeId(input.slug || input.title.toLowerCase(), BLUEPRINT_LIMITS.idMax);
  const payload: Record<string, unknown> = {
    slug,
    title: clampStr(input.title, BLUEPRINT_LIMITS.titleMax) || slug,
    status: input.status === 'draft' || input.status === 'scheduled' ? input.status : 'published',
    publishedAt: clampStr(input.publishedAt || new Date().toISOString().slice(0, 10), 40),
    updatedAt: serverTimestamp(),
  };
  if (input.excerpt !== undefined) payload.excerpt = clampStr(input.excerpt, BLUEPRINT_LIMITS.excerptMax);
  if (input.content !== undefined) payload.content = clampStr(input.content, BLUEPRINT_LIMITS.blogContentMax);
  if (input.featuredImage !== undefined) {
    payload.featuredImage = clampStr(input.featuredImage, BLUEPRINT_LIMITS.imageUrlMax);
  }
  if (input.authorName !== undefined) {
    payload.authorName = clampStr(input.authorName, BLUEPRINT_LIMITS.authorNameMax);
  }
  if (input.categoryName !== undefined) payload.categoryName = clampStr(input.categoryName, 100);
  if (input.categorySlug !== undefined) payload.categorySlug = clampStr(input.categorySlug, 80);
  if (input.seoTitle !== undefined) payload.seoTitle = clampStr(input.seoTitle, BLUEPRINT_LIMITS.seoTitleMax);
  if (input.seoDescription !== undefined) {
    payload.seoDescription = clampStr(input.seoDescription, BLUEPRINT_LIMITS.seoDescMax);
  }

  try {
    await setDoc(doc(db, 'blogPosts', slug), payload);
    return mapDocToBlogPost(slug, payload, 0);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `blogPosts/${slug}`);
  }
}

export async function deleteBlogPostFromFirestore(slug: string): Promise<void> {
  const safeSlug = sanitizeId(slug);
  try {
    await deleteDoc(doc(db, 'blogPosts', safeSlug));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `blogPosts/${safeSlug}`);
  }
}

export async function saveExportDestinationToFirestore(input: {
  slug?: string;
  countryName: string;
  countryCode: string;
  region?: string;
  shippingMethods?: string;
  transitTimeDays?: string;
  minOrderVolume?: string;
  notes?: string;
  mapX?: number;
  mapY?: number;
  isActive?: boolean;
}): Promise<void> {
  const slug = sanitizeId(
    input.slug || `${input.countryCode}-${input.countryName}`.toLowerCase(),
    BLUEPRINT_LIMITS.idMax
  );
  const payload: Record<string, unknown> = {
    slug,
    countryName: clampStr(input.countryName, 120),
    countryCode: clampStr(input.countryCode.toUpperCase(), 10) || 'XX',
    region: clampStr(input.region, 80),
    shippingMethods: clampStr(input.shippingMethods, 160),
    transitTimeDays: clampStr(input.transitTimeDays, 60),
    minOrderVolume: clampStr(input.minOrderVolume, 100),
    notes: clampStr(input.notes, 400),
    mapX: Number(input.mapX ?? 50),
    mapY: Number(input.mapY ?? 50),
    isActive: input.isActive !== false,
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'exportDestinations', slug), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `exportDestinations/${slug}`);
  }
}

export async function deleteExportDestinationFromFirestore(slug: string): Promise<void> {
  const safeSlug = sanitizeId(slug);
  try {
    await deleteDoc(doc(db, 'exportDestinations', safeSlug));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `exportDestinations/${safeSlug}`);
  }
}

export async function savePackagingOptionToFirestore(input: {
  slug?: string;
  name: string;
  categoryType?: string;
  sizesAvailable?: string;
  material?: string;
  privateLabelSupported?: boolean;
  moq?: string;
  description?: string;
  imageUrl?: string;
  isActive?: boolean;
}): Promise<void> {
  const slug = sanitizeId(input.slug || input.name.toLowerCase(), BLUEPRINT_LIMITS.idMax);
  const payload: Record<string, unknown> = {
    slug,
    name: clampStr(input.name, 140),
    categoryType: clampStr(input.categoryType, 80),
    sizesAvailable: clampStr(input.sizesAvailable, 200),
    material: clampStr(input.material, 160),
    privateLabelSupported: input.privateLabelSupported !== false,
    moq: clampStr(input.moq, BLUEPRINT_LIMITS.moqMax),
    description: clampStr(input.description, 500),
    imageUrl: clampStr(input.imageUrl, BLUEPRINT_LIMITS.imageUrlMax),
    isActive: input.isActive !== false,
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'packagingOptions', slug), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `packagingOptions/${slug}`);
  }
}

export async function deletePackagingOptionFromFirestore(slug: string): Promise<void> {
  const safeSlug = sanitizeId(slug);
  try {
    await deleteDoc(doc(db, 'packagingOptions', safeSlug));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `packagingOptions/${safeSlug}`);
  }
}

export async function saveCertificationToFirestore(input: {
  slug?: string;
  title: string;
  issuingOrganization?: string;
  certificateNumber?: string;
  issueDate?: string;
  expiryDate?: string;
  fileUrl?: string;
  docType?: string;
  isVerified?: boolean;
  isPublished?: boolean;
}): Promise<void> {
  const slug = sanitizeId(input.slug || `${input.title}-${Date.now()}`.toLowerCase(), BLUEPRINT_LIMITS.idMax);
  const payload: Record<string, unknown> = {
    slug,
    title: clampStr(input.title, 160),
    issuingOrganization: clampStr(input.issuingOrganization, 160),
    certificateNumber: clampStr(input.certificateNumber, 100),
    issueDate: clampStr(input.issueDate, 40),
    expiryDate: clampStr(input.expiryDate, 40),
    fileUrl: clampStr(input.fileUrl, BLUEPRINT_LIMITS.imageUrlMax),
    docType: clampStr(input.docType || 'certificate', 60),
    isVerified: input.isVerified !== false,
    isPublished: input.isPublished !== false,
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'certifications', slug), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `certifications/${slug}`);
  }
}

export async function deleteCertificationFromFirestore(slug: string): Promise<void> {
  const safeSlug = sanitizeId(slug);
  try {
    await deleteDoc(doc(db, 'certifications', safeSlug));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `certifications/${safeSlug}`);
  }
}

export async function saveCmsPageToFirestore(input: {
  slug: string;
  pageTitle: string;
  seoTitle?: string;
  seoDescription?: string;
  content: Record<string, unknown>;
}): Promise<void> {
  const slug = sanitizeId(input.slug, BLUEPRINT_LIMITS.idMax);
  const payload: Record<string, unknown> = {
    slug,
    pageTitle: clampStr(input.pageTitle, 200) || slug,
    seoTitle: clampStr(input.seoTitle, BLUEPRINT_LIMITS.seoTitleMax),
    seoDescription: clampStr(input.seoDescription, BLUEPRINT_LIMITS.seoDescMax),
    content: input.content && typeof input.content === 'object' ? input.content : {},
    isPublic: true,
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'cmsPages', slug), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `cmsPages/${slug}`);
  }
}

export async function savePageSectionToFirestore(input: {
  sectionKey: string;
  pageSlug?: string;
  sectionType?: string;
  title?: string;
  subtitle?: string;
  content?: Record<string, unknown>;
  layoutVariant?: string;
  sortOrder: number;
  isEnabled: boolean;
}): Promise<void> {
  const sectionKey = sanitizeId(input.sectionKey, 80);
  const payload: Record<string, unknown> = {
    sectionKey,
    pageSlug: clampStr(input.pageSlug || 'home', 80),
    sectionType: clampStr(input.sectionType || 'custom', 80),
    title: clampStr(input.title, 200),
    subtitle: clampStr(input.subtitle, 500),
    content: input.content && typeof input.content === 'object' ? input.content : {},
    layoutVariant: clampStr(input.layoutVariant || 'default', 60),
    sortOrder: Math.trunc(input.sortOrder),
    isEnabled: Boolean(input.isEnabled),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'pageSections', sectionKey), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `pageSections/${sectionKey}`);
  }
}

export async function saveDesignSettingsToFirestore(
  tokens: Partial<DesignTokens>,
  mode: 'published' | 'draft' = 'published'
): Promise<void> {
  const payload: Record<string, unknown> = {
    primaryColor: clampStr(tokens.primaryColor || DEFAULT_DESIGN_TOKENS.primaryColor, 30),
    secondaryColor: clampStr(tokens.secondaryColor || DEFAULT_DESIGN_TOKENS.secondaryColor, 30),
    accentPink: clampStr(tokens.accentPink || DEFAULT_DESIGN_TOKENS.accentPink, 30),
    blushSurface: clampStr(tokens.blushSurface || DEFAULT_DESIGN_TOKENS.blushSurface, 30),
    canvasBg: clampStr(tokens.canvasBg || DEFAULT_DESIGN_TOKENS.canvasBg, 30),
    textCharcoal: clampStr(tokens.textCharcoal || DEFAULT_DESIGN_TOKENS.textCharcoal, 30),
    mutedText: clampStr(tokens.mutedText || DEFAULT_DESIGN_TOKENS.mutedText, 30),
    headingFont: clampStr(tokens.headingFont || DEFAULT_DESIGN_TOKENS.headingFont, 80),
    bodyFont: clampStr(tokens.bodyFont || DEFAULT_DESIGN_TOKENS.bodyFont, 80),
    headingScale: tokens.headingScale || 'standard',
    sectionSpacing: tokens.sectionSpacing || 'comfortable',
    containerWidth: clampStr(tokens.containerWidth || DEFAULT_DESIGN_TOKENS.containerWidth, 30),
    buttonRadius: clampStr(tokens.buttonRadius || DEFAULT_DESIGN_TOKENS.buttonRadius, 30),
    cardBorderStyle: tokens.cardBorderStyle || 'hairline',
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'designSettings', mode), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `designSettings/${mode}`);
  }
}

export async function saveMediaItemToFirestore(input: {
  slug?: string;
  title: string;
  fileUrl: string;
  folder?: string;
  mimeType?: string;
}): Promise<MediaItemRecord> {
  const slug = sanitizeId(input.slug || `${input.title}-${Date.now()}`.toLowerCase(), BLUEPRINT_LIMITS.idMax);
  const payload: Record<string, unknown> = {
    slug,
    title: clampStr(input.title, 160),
    fileUrl: clampStr(input.fileUrl, BLUEPRINT_LIMITS.fileUrlMax),
    folder: clampStr(input.folder || 'general', 40),
    mimeType: clampStr(input.mimeType || 'image/jpeg', 80),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'mediaItems', slug), payload);
    return {
      id: slug,
      slug,
      title: String(payload.title),
      fileUrl: String(payload.fileUrl),
      folder: String(payload.folder),
      mimeType: String(payload.mimeType),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `mediaItems/${slug}`);
  }
}

export async function listMediaItemsFromFirestore(): Promise<MediaItemRecord[]> {
  try {
    const snap = await getDocs(collection(db, 'mediaItems'));
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        slug: String(data.slug || d.id),
        title: String(data.title || d.id),
        fileUrl: String(data.fileUrl || ''),
        folder: String(data.folder || 'general'),
        mimeType: String(data.mimeType || 'image/jpeg'),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'mediaItems');
  }
}

export async function deleteMediaItemFromFirestore(slug: string): Promise<void> {
  const safeSlug = sanitizeId(slug);
  try {
    await deleteDoc(doc(db, 'mediaItems', safeSlug));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `mediaItems/${safeSlug}`);
  }
}

export async function listAllCmsPagesFromFirestore(): Promise<CmsPageRecord[]> {
  try {
    const snap = await getDocs(collection(db, 'cmsPages'));
    if (snap.empty) {
      return DEFAULT_CMS_PAGES.map((p) => ({
        slug: p.slug,
        page_title: p.pageTitle,
        seo_title: p.seoTitle,
        seo_description: p.seoDescription,
        content: p.content,
        isPublic: true,
      }));
    }
    return snap.docs.map((d) => {
      const raw = d.data() as Record<string, unknown>;
      return {
        slug: String(raw.slug || d.id),
        page_title: String(raw.pageTitle || d.id),
        seo_title: String(raw.seoTitle || ''),
        seo_description: String(raw.seoDescription || ''),
        content: (raw.content && typeof raw.content === 'object' ? raw.content : {}) as Record<string, unknown>,
        isPublic: raw.isPublic !== false,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'cmsPages');
  }
}

export async function listAllAdminMembersFromFirestore(): Promise<AdminMemberRecord[]> {
  try {
    const snap = await getDocs(collection(db, 'admins'));
    return snap.docs.map((d) => {
      const raw = d.data() as Record<string, unknown>;
      return {
        uid: String(raw.uid || d.id),
        email: String(raw.email || ''),
        fullName: raw.fullName ? String(raw.fullName) : undefined,
        role: (raw.role as AdminMemberRecord['role']) || 'content_editor',
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admins');
  }
}

export async function saveAdminMemberToFirestore(input: AdminMemberRecord): Promise<void> {
  const uid = sanitizeId(input.uid, BLUEPRINT_LIMITS.idMax);
  try {
    const ref = doc(db, 'admins', uid);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        email: clampStr(input.email, BLUEPRINT_LIMITS.emailMax),
        fullName: clampStr(input.fullName || input.email, 120),
        role: input.role,
      });
    } else {
      await setDoc(ref, {
        uid,
        email: clampStr(input.email, BLUEPRINT_LIMITS.emailMax),
        fullName: clampStr(input.fullName || input.email, 120),
        role: input.role,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `admins/${uid}`);
  }
}

export async function deleteAdminMemberFromFirestore(uid: string): Promise<void> {
  const safeUid = sanitizeId(uid);
  try {
    await deleteDoc(doc(db, 'admins', safeUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `admins/${safeUid}`);
  }
}

export async function deleteInquiryFromFirestore(inquiryId: string): Promise<void> {
  const safeId = sanitizeId(inquiryId);
  try {
    await deleteDoc(doc(db, 'inquiries', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `inquiries/${safeId}`);
  }
}

export async function listAllCategoriesForAdmin(isRootAdmin = false): Promise<ProductCategory[]> {
  try {
    const snap = await getDocs(
      isRootAdmin
        ? collection(db, 'categories')
        : query(collection(db, 'categories'), where('isActive', '==', true))
    );
    if (snap.empty) return DEFAULT_CATEGORIES;
    return snap.docs
      .map((d, i) => mapDocToCategory(d.id, d.data() as Record<string, unknown>, i))
      .sort((a, b) => a.sort_order - b.sort_order);
  } catch {
    return DEFAULT_CATEGORIES;
  }
}

export async function listAllProductsForAdmin(isRootAdmin = false): Promise<AdminProductRecord[]> {
  try {
    const snap = await getDocs(
      isRootAdmin
        ? collection(db, 'products')
        : query(collection(db, 'products'), where('isPublished', '==', true))
    );
    if (snap.empty) {
      return DEFAULT_PRODUCT_DETAILS.map((d) => ({
        ...d.product,
        gallery: d.gallery,
        specifications: d.specifications,
      }));
    }
    return snap.docs
      .map((d, i) => mapDocToProduct(d.id, d.data() as Record<string, unknown>, i))
      .sort((a, b) => a.sort_order - b.sort_order);
  } catch {
    return DEFAULT_PRODUCT_DETAILS.map((d) => ({
      ...d.product,
      gallery: d.gallery,
      specifications: d.specifications,
    }));
  }
}

export async function listAllBlogPostsForAdmin(isRootAdmin = false): Promise<BlogPost[]> {
  try {
    const snap = await getDocs(
      isRootAdmin
        ? collection(db, 'blogPosts')
        : query(collection(db, 'blogPosts'), where('status', '==', 'published'))
    );
    if (snap.empty) return DEFAULT_BLOG_POSTS;
    return snap.docs
      .map((d, i) => mapDocToBlogPost(d.id, d.data() as Record<string, unknown>, i))
      .sort((a, b) => b.published_at.localeCompare(a.published_at));
  } catch {
    return DEFAULT_BLOG_POSTS;
  }
}

export async function listAllExportDestinationsForAdmin(isRootAdmin = false): Promise<ExportDestination[]> {
  try {
    const snap = await getDocs(
      isRootAdmin
        ? collection(db, 'exportDestinations')
        : query(collection(db, 'exportDestinations'), where('isActive', '==', true))
    );
    if (snap.empty) return DEFAULT_DESTINATIONS;
    return snap.docs.map((d, i) => mapDocToDestination(d.id, d.data() as Record<string, unknown>, i));
  } catch {
    return DEFAULT_DESTINATIONS;
  }
}

export async function listAllPackagingOptionsForAdmin(isRootAdmin = false): Promise<PackagingOption[]> {
  try {
    const snap = await getDocs(
      isRootAdmin
        ? collection(db, 'packagingOptions')
        : query(collection(db, 'packagingOptions'), where('isActive', '==', true))
    );
    if (snap.empty) return DEFAULT_PACKAGING;
    return snap.docs.map((d, i) => mapDocToPackaging(d.id, d.data() as Record<string, unknown>, i));
  } catch {
    return DEFAULT_PACKAGING;
  }
}

export async function listAllCertificationsForAdmin(isRootAdmin = false): Promise<Certification[]> {
  try {
    const snap = await getDocs(
      isRootAdmin
        ? collection(db, 'certifications')
        : query(collection(db, 'certifications'), where('isPublished', '==', true))
    );
    return snap.docs.map((d, i) => mapDocToCertification(d.id, d.data() as Record<string, unknown>, i));
  } catch {
    return [];
  }
}

export async function listAllTestimonialsForAdmin(isRootAdmin = false): Promise<Testimonial[]> {
  try {
    const snap = await getDocs(
      isRootAdmin
        ? collection(db, 'testimonials')
        : query(collection(db, 'testimonials'), where('isPublished', '==', true))
    );
    if (snap.empty) return DEFAULT_TESTIMONIALS;
    return snap.docs.map((d, i) => mapDocToTestimonial(d.id, d.data() as Record<string, unknown>, i));
  } catch {
    return DEFAULT_TESTIMONIALS;
  }
}

export async function saveTestimonialToFirestore(input: {
  slug?: string;
  customerName: string;
  companyName?: string;
  country?: string;
  quoteText: string;
  rating?: number;
  isSample?: boolean;
  isPublished?: boolean;
  sortOrder?: number;
}): Promise<void> {
  const slug = sanitizeId(
    input.slug || `${input.customerName}-${Date.now().toString().slice(-4)}`.toLowerCase(),
    BLUEPRINT_LIMITS.idMax
  );
  const payload: Record<string, unknown> = {
    slug,
    customerName: clampStr(input.customerName, 120) || 'Buyer',
    companyName: clampStr(input.companyName, 140),
    country: clampStr(input.country, 100),
    quoteText: clampStr(input.quoteText, 1000) || 'Reliable Himalayan salt export partner.',
    rating: Math.min(5, Math.max(1, Math.trunc(input.rating ?? 5))),
    isSample: Boolean(input.isSample),
    isPublished: input.isPublished !== false,
    sortOrder: Math.trunc(input.sortOrder ?? 10),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'testimonials', slug), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `testimonials/${slug}`);
  }
}

export async function deleteTestimonialFromFirestore(slug: string): Promise<void> {
  const safeSlug = sanitizeId(slug);
  try {
    await deleteDoc(doc(db, 'testimonials', safeSlug));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `testimonials/${safeSlug}`);
  }
}

export async function listAllPageSectionsForAdmin(isRootAdmin = false): Promise<PageSection[]> {
  try {
    const snap = await getDocs(
      isRootAdmin
        ? collection(db, 'pageSections')
        : query(collection(db, 'pageSections'), where('isEnabled', '==', true))
    );
    if (snap.empty) return DEFAULT_HOME_SECTIONS;
    return snap.docs
      .map((d, i) => mapDocToPageSection(d.id, d.data() as Record<string, unknown>, i))
      .sort((a, b) => a.sort_order - b.sort_order);
  } catch {
    return DEFAULT_HOME_SECTIONS;
  }
}

export async function fetchDesignSettingsForAdmin(): Promise<{
  published: DesignTokens;
  draft: DesignTokens;
}> {
  const [pubSnap, draftSnap] = await Promise.all([
    getDoc(doc(db, 'designSettings', 'published')).catch(() => null),
    getDoc(doc(db, 'designSettings', 'draft')).catch(() => null),
  ]);
  const published: DesignTokens = pubSnap?.exists()
    ? { ...DEFAULT_DESIGN_TOKENS, ...(pubSnap.data() as Partial<DesignTokens>) }
    : { ...DEFAULT_DESIGN_TOKENS };
  const draft: DesignTokens = draftSnap?.exists()
    ? { ...DEFAULT_DESIGN_TOKENS, ...(draftSnap.data() as Partial<DesignTokens>) }
    : published;
  return { published, draft };
}

export async function exportFullFirestoreBackup(isRootAdmin = false): Promise<Record<string, unknown>> {
  const [
    cfgSnap,
    design,
    categories,
    products,
    blogPosts,
    destinations,
    packagingOptions,
    certifications,
    testimonials,
    pageSections,
    cmsPages,
  ] = await Promise.all([
    getDoc(doc(db, 'siteConfig', 'public')).catch(() => null),
    fetchDesignSettingsForAdmin(),
    listAllCategoriesForAdmin(isRootAdmin),
    listAllProductsForAdmin(isRootAdmin),
    listAllBlogPostsForAdmin(isRootAdmin),
    listAllExportDestinationsForAdmin(isRootAdmin),
    listAllPackagingOptionsForAdmin(isRootAdmin),
    listAllCertificationsForAdmin(isRootAdmin),
    listAllTestimonialsForAdmin(isRootAdmin),
    listAllPageSectionsForAdmin(isRootAdmin),
    listAllCmsPagesFromFirestore().catch(() => []),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    backend: 'Firebase Cloud Firestore',
    siteConfig: cfgSnap?.exists() ? cfgSnap.data() : DEFAULT_SITE_SETTINGS,
    designSettings: design,
    categories,
    products,
    blogPosts,
    destinations,
    packagingOptions,
    certifications,
    testimonials,
    pageSections,
    cmsPages,
  };
}

/**
 * Seeds Cloud Firestore once with THE RAYA's authentic initial catalog, settings,
 * destinations, packaging, blogs, testimonials, home sections, and CMS pages
 * if `siteConfig/public` does not yet exist in Firestore (or when explicitly triggered).
 */
export async function seedAllDefaultsToFirestore(forceOverwrite = false): Promise<{
  seeded: boolean;
  counts: { categories: number; products: number; blogPosts: number; cmsPages: number };
}> {
  const cfgRef = doc(db, 'siteConfig', 'public');
  const cfgSnap = await getDoc(cfgRef);
  if (cfgSnap.exists() && !forceOverwrite) {
    return {
      seeded: false,
      counts: { categories: 0, products: 0, blogPosts: 0, cmsPages: 0 },
    };
  }

  const batch = writeBatch(db);

  if (!cfgSnap.exists() || forceOverwrite) {
    batch.set(cfgRef, buildSiteConfigPayload(DEFAULT_SITE_SETTINGS));
    batch.set(doc(db, 'designSettings', 'published'), {
      ...DEFAULT_DESIGN_TOKENS,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'designSettings', 'draft'), {
      ...DEFAULT_DESIGN_TOKENS,
      updatedAt: serverTimestamp(),
    });
  }

  for (const c of DEFAULT_CATEGORIES) {
    const slug = sanitizeId(c.slug);
    batch.set(doc(db, 'categories', slug), {
      slug,
      name: clampStr(c.name, 120),
      description: clampStr(c.description, 500),
      imageUrl: clampStr(c.image_url, 400),
      sortOrder: Math.trunc(c.sort_order),
      isActive: true,
      updatedAt: serverTimestamp(),
    });
  }

  for (const item of DEFAULT_PRODUCT_DETAILS) {
    const p = item.product;
    const slug = sanitizeId(p.slug);
    const grades = JSON.parse(p.grades_json || '[]') as string[];
    const packaging = JSON.parse(p.packaging_options_json || '[]') as string[];
    const applications = JSON.parse(p.applications_json || '[]') as string[];
    batch.set(doc(db, 'products', slug), {
      slug,
      name: clampStr(p.name, 160),
      categorySlug: clampStr(p.category_slug, 80),
      categoryName: clampStr(p.category_name, 120),
      shortDescription: clampStr(p.short_description, 600),
      fullDescription: clampStr(p.full_description, 5000),
      moq: clampStr(p.moq, 120),
      origin: clampStr(p.origin, 160),
      primaryImage: clampStr(p.primary_image, 400),
      gallery: item.gallery.slice(0, 15),
      grades: grades.slice(0, 25),
      packagingOptions: packaging.slice(0, 25),
      applications: applications.slice(0, 25),
      specifications: item.specifications.slice(0, 30),
      seoTitle: clampStr(p.seo_title, 160),
      seoDescription: clampStr(p.seo_description, 400),
      isPublished: true,
      featured: true,
      sortOrder: Math.trunc(p.sort_order),
      updatedAt: serverTimestamp(),
    });
  }

  for (const d of DEFAULT_DESTINATIONS) {
    const slug = sanitizeId(`${d.country_code}-${d.country_name}`.toLowerCase());
    batch.set(doc(db, 'exportDestinations', slug), {
      slug,
      countryName: clampStr(d.country_name, 120),
      countryCode: clampStr(d.country_code, 10),
      region: clampStr(d.region, 80),
      shippingMethods: clampStr(d.shipping_methods, 160),
      transitTimeDays: clampStr(d.transit_time_days, 60),
      minOrderVolume: clampStr(d.min_order_volume, 100),
      notes: clampStr(d.notes, 400),
      mapX: Number(d.map_x),
      mapY: Number(d.map_y),
      isActive: true,
      updatedAt: serverTimestamp(),
    });
  }

  for (const pk of DEFAULT_PACKAGING) {
    const slug = sanitizeId(pk.name.toLowerCase());
    batch.set(doc(db, 'packagingOptions', slug), {
      slug,
      name: clampStr(pk.name, 140),
      categoryType: clampStr(pk.category_type, 80),
      sizesAvailable: clampStr(pk.sizes_available, 200),
      material: clampStr(pk.material, 160),
      privateLabelSupported: pk.private_label_supported !== 0,
      moq: clampStr(pk.moq, 120),
      description: clampStr(pk.description, 500),
      imageUrl: clampStr(pk.image_url, 400),
      isActive: true,
      updatedAt: serverTimestamp(),
    });
  }

  for (const post of DEFAULT_BLOG_POSTS) {
    const slug = sanitizeId(post.slug);
    batch.set(doc(db, 'blogPosts', slug), {
      slug,
      title: clampStr(post.title, 200),
      excerpt: clampStr(post.excerpt, 600),
      content: clampStr(post.content, 20000),
      featuredImage: clampStr(post.featured_image, 400),
      authorName: clampStr(post.author_name, 100),
      categoryName: clampStr(post.category_name, 100),
      categorySlug: clampStr(post.category_slug, 80),
      seoTitle: clampStr(post.seo_title, 160),
      seoDescription: clampStr(post.seo_description, 400),
      status: 'published',
      publishedAt: clampStr(post.published_at, 40),
      updatedAt: serverTimestamp(),
    });
  }

  for (const t of DEFAULT_TESTIMONIALS) {
    const slug = sanitizeId(t.customer_name.toLowerCase());
    batch.set(doc(db, 'testimonials', slug), {
      slug,
      customerName: clampStr(t.customer_name, 120),
      companyName: clampStr(t.company_name, 140),
      country: clampStr(t.country, 100),
      quoteText: clampStr(t.quote_text, 1000),
      rating: Math.trunc(t.rating),
      isSample: t.is_sample === 1,
      isPublished: true,
      sortOrder: t.id,
      updatedAt: serverTimestamp(),
    });
  }

  for (const s of DEFAULT_HOME_SECTIONS) {
    const key = sanitizeId(s.section_key, 80);
    batch.set(doc(db, 'pageSections', key), {
      sectionKey: key,
      pageSlug: 'home',
      sectionType: clampStr(s.section_type, 80),
      title: clampStr(s.title, 200),
      subtitle: clampStr(s.subtitle, 500),
      content: JSON.parse(s.content_json || '{}'),
      layoutVariant: clampStr(s.layout_variant || 'default', 60),
      sortOrder: Math.trunc(s.sort_order),
      isEnabled: s.is_enabled === 1,
      updatedAt: serverTimestamp(),
    });
  }

  for (const pg of DEFAULT_CMS_PAGES) {
    const slug = sanitizeId(pg.slug);
    batch.set(doc(db, 'cmsPages', slug), {
      slug,
      pageTitle: clampStr(pg.pageTitle, 200),
      seoTitle: clampStr(pg.seoTitle, 160),
      seoDescription: clampStr(pg.seoDescription, 400),
      content: pg.content,
      isPublic: true,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'batch-seed');
  }

  return {
    seeded: true,
    counts: {
      categories: DEFAULT_CATEGORIES.length,
      products: DEFAULT_PRODUCT_DETAILS.length,
      blogPosts: DEFAULT_BLOG_POSTS.length,
      cmsPages: DEFAULT_CMS_PAGES.length,
    },
  };
}
