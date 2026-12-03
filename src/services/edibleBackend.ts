import {
  collection,
  deleteDoc,
  doc,
  type DocumentReference,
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
  auth,
  BLUEPRINT_LIMITS,
  clampStr,
  db,
  handleFirestoreError,
  OperationType,
  ROOT_ADMIN_EMAIL,
  sanitizeId,
} from '../firebase';
import {
  createPackagingForEdibleProduct,
  DEFAULT_SHIPPING_METHODS,
  DEFAULT_SHIPPING_RATES,
} from '../seed/ediblePinkSaltData';
import {
  buildAnimalLickPackagings,
  buildBathSpaPackagings,
  buildBowlServewarePackagings,
  buildCandleHolderPackagings,
  buildCookingSlabPackagings,
  buildDecorPackagings,
  buildIndustrialPackagings,
  buildLampPackagings,
  buildTileBrickPackagings,
} from '../seed/catalog/catalogHelpers';
import {
  ALL_CATALOG_PRODUCTS,
  ALL_PRODUCT_PACKAGING,
  LEGACY_SUPERSEDED_PRODUCT_SLUGS,
} from '../seed/catalog/index';
import { DEFAULT_CATEGORIES } from '../seed/defaultSiteData';
import { isSafeArtworkUrl, isSafeCategoryImageUrl } from '../utils/imageUpload';
import type {
  CustomizationInquiryRecord,
  PackagingImageItem,
  PackagingImageView,
  PackagingSizeRule,
  ProductPackagingItem,
  ShippingMethodRecord,
  ShippingRateRecord,
} from '../types/raya';

export const LEGACY_SHARED_PACKAGING_IMAGES = new Set<string>([
  '/src/assets/images/pkg_standup_pouch_1796272075648.jpg',
  '/src/assets/images/pkg_glass_jar_shaker_1796272077128.jpg',
  '/src/assets/images/pkg_bulk_25kg_sack_1796272076548.jpg',
  '/src/assets/images/pkg_fibc_jumbo_bag_1796293448879.jpg',
  '/src/assets/images/pkg_lamp_foam_box_1796293448478.jpg',
  '/src/assets/images/pkg_tile_crate_pallet_1796293448903.jpg',
  '/src/assets/images/pkg_bath_spa_set_1796293447702.jpg',
  '/src/assets/images/pkg_animal_lick_block_1796293449460.jpg',
]);

export function mapDocToProductPackaging(
  slug: string,
  raw: Record<string, unknown>,
  idx: number
): ProductPackagingItem {
  const weightsRaw = Array.isArray(raw.weightsAvailable) ? raw.weightsAvailable.map(String) : [];
  const imagesRaw = Array.isArray(raw.images) ? raw.images : [];
  const images: PackagingImageItem[] = imagesRaw
    .map((img) => {
      const o = (img && typeof img === 'object' ? img : {}) as Record<string, unknown>;
      const viewVal = String(o.view || 'front');
      const view: PackagingImageView =
        viewVal === 'back' || viewVal === 'side' || viewVal === 'detail' ? viewVal : 'front';
      return {
        view,
        url: String(o.url || ''),
        alt: String(o.alt || ''),
      };
    })
    .filter((i) => Boolean(i.url) && !LEGACY_SHARED_PACKAGING_IMAGES.has(i.url));

  const moqBySizeRaw = Array.isArray(raw.moqBySize) ? raw.moqBySize : [];
  const moqBySize: PackagingSizeRule[] = moqBySizeRaw.map((item) => {
    const o = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    return {
      sizeLabel: String(o.sizeLabel || ''),
      moq: Math.max(1, Math.trunc(Number(o.moq ?? 500))),
      weightKg: Math.max(0, Number(o.weightKg ?? 0.5)),
      unitPriceUsd: o.unitPriceUsd !== undefined ? Number(o.unitPriceUsd) : undefined,
    };
  });

  const specsRaw = Array.isArray(raw.specifications) ? raw.specifications : [];
  const specifications = specsRaw.map((s) => {
    const o = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
    return {
      spec_key: String(o.spec_key || o.key || ''),
      spec_value: String(o.spec_value || o.value || ''),
      unit: String(o.unit || ''),
    };
  });

  const pkgTypeRaw = String(raw.packagingType || 'retail');
  const packagingType: ProductPackagingItem['packagingType'] =
    pkgTypeRaw === 'bulk' || pkgTypeRaw === 'custom' ? pkgTypeRaw : 'retail';

  return {
    slug: String(raw.slug || slug),
    productSlug: String(raw.productSlug || ''),
    name: String(raw.name || slug),
    packagingType,
    material: String(raw.material || ''),
    weightsAvailable: weightsRaw,
    defaultWeight: String(raw.defaultWeight || weightsRaw[0] || ''),
    weightKg: Math.max(0, Number(raw.weightKg ?? (packagingType === 'bulk' ? 25 : 0.5))),
    dimensions: String(raw.dimensions || ''),
    description: String(raw.description || ''),
    images,
    moq: Math.max(1, Math.trunc(Number(raw.moq ?? (packagingType === 'bulk' ? 10 : 500)))),
    moqUnit: String(raw.moqUnit || (packagingType === 'bulk' ? 'bags' : 'packets')),
    moqBySize,
    pricingMode: raw.pricingMode === 'fixed' ? 'fixed' : 'quote',
    unitPriceUsd: raw.unitPriceUsd !== undefined ? Number(raw.unitPriceUsd) : undefined,
    customBrandingAvailable: raw.customBrandingAvailable !== false,
    privateLabelAvailable: raw.privateLabelAvailable !== false,
    specifications,
    sortOrder: Number(raw.sortOrder ?? idx + 1),
    isActive: raw.isActive !== false,
  };
}

export function mapDocToShippingMethod(
  slug: string,
  raw: Record<string, unknown>,
  idx: number
): ShippingMethodRecord {
  const cRaw = String(raw.carrierType || 'custom');
  const carrierType: ShippingMethodRecord['carrierType'] =
    cRaw === 'sea' || cRaw === 'air' || cRaw === 'courier' ? cRaw : 'custom';
  return {
    slug: String(raw.slug || slug),
    name: String(raw.name || slug),
    carrierType,
    description: String(raw.description || ''),
    defaultLeadTime: String(raw.defaultLeadTime || ''),
    supportsRetail: raw.supportsRetail !== false,
    supportsBulk: raw.supportsBulk !== false,
    sortOrder: Number(raw.sortOrder ?? idx + 1),
    isActive: raw.isActive !== false,
  };
}

export function mapDocToShippingRate(
  slug: string,
  raw: Record<string, unknown>
): ShippingRateRecord {
  const pkgTypeRaw = String(raw.packagingType || 'all');
  const packagingType: ShippingRateRecord['packagingType'] =
    pkgTypeRaw === 'retail' || pkgTypeRaw === 'bulk' ? pkgTypeRaw : 'all';
  return {
    slug: String(raw.slug || slug),
    destinationCode: String(raw.destinationCode || 'ALL').toUpperCase(),
    destinationName: String(raw.destinationName || ''),
    methodSlug: String(raw.methodSlug || ''),
    methodName: String(raw.methodName || ''),
    categorySlug: raw.categorySlug ? String(raw.categorySlug) : undefined,
    packagingType,
    chargeBasis: raw.chargeBasis === 'order' ? 'order' : 'weight',
    ratePerKgUsd: Math.max(0, Number(raw.ratePerKgUsd ?? 0)),
    flatFeeUsd: Math.max(0, Number(raw.flatFeeUsd ?? 0)),
    handlingFeeUsd: Math.max(0, Number(raw.handlingFeeUsd ?? 0)),
    minChargeUsd: Math.max(0, Number(raw.minChargeUsd ?? 0)),
    minWeightKg: Math.max(0, Number(raw.minWeightKg ?? 0)),
    maxWeightKg: Math.max(0, Number(raw.maxWeightKg ?? 0)),
    transitDays: String(raw.transitDays || ''),
    quoteOnly: Boolean(raw.quoteOnly),
    notes: String(raw.notes || ''),
    isActive: raw.isActive !== false,
  };
}

export function mapDocToCustomizationInquiry(
  id: string,
  raw: Record<string, unknown>
): CustomizationInquiryRecord {
  const createdTs = raw.createdAt as { toDate?: () => Date } | undefined;
  return {
    id,
    referenceCode: String(raw.referenceCode || id),
    ownerUid: String(raw.ownerUid || ''),
    fullName: String(raw.fullName || ''),
    companyName: raw.companyName ? String(raw.companyName) : undefined,
    businessEmail: String(raw.businessEmail || ''),
    phoneWhatsapp: raw.phoneWhatsapp ? String(raw.phoneWhatsapp) : undefined,
    country: String(raw.country || ''),
    brandName: String(raw.brandName || ''),
    categorySlug: raw.categorySlug ? String(raw.categorySlug) : undefined,
    categoryName: raw.categoryName ? String(raw.categoryName) : undefined,
    productSlug: raw.productSlug ? String(raw.productSlug) : undefined,
    productName: raw.productName ? String(raw.productName) : undefined,
    selectedProducts: Array.isArray(raw.selectedProducts)
      ? raw.selectedProducts.map(String).filter(Boolean)
      : undefined,
    packagingType: String(raw.packagingType || ''),
    packagingMaterial: raw.packagingMaterial ? String(raw.packagingMaterial) : undefined,
    weightSize: raw.weightSize ? String(raw.weightSize) : undefined,
    quantityRequired: String(raw.quantityRequired || ''),
    frontLabelNotes: raw.frontLabelNotes ? String(raw.frontLabelNotes) : undefined,
    backLabelNotes: raw.backLabelNotes ? String(raw.backLabelNotes) : undefined,
    artworkFileName: raw.artworkFileName ? String(raw.artworkFileName) : undefined,
    artworkDataUrl: raw.artworkDataUrl ? String(raw.artworkDataUrl) : undefined,
    logoFileName: raw.logoFileName ? String(raw.logoFileName) : undefined,
    logoDataUrl: raw.logoDataUrl ? String(raw.logoDataUrl) : undefined,
    foodGradeRequirements: raw.foodGradeRequirements ? String(raw.foodGradeRequirements) : undefined,
    sampleRequested: Boolean(raw.sampleRequested),
    targetLeadTime: raw.targetLeadTime ? String(raw.targetLeadTime) : undefined,
    destinationPortCity: raw.destinationPortCity ? String(raw.destinationPortCity) : undefined,
    additionalNotes: raw.additionalNotes ? String(raw.additionalNotes) : undefined,
    status: (raw.status as CustomizationInquiryRecord['status']) || 'New',
    createdAt: createdTs?.toDate ? createdTs.toDate().toISOString() : undefined,
  };
}

export async function listProductPackagingFromFirestore(
  productSlug?: string,
  isAdmin = false
): Promise<ProductPackagingItem[]> {
  const normalizedSlug = productSlug ? sanitizeId(productSlug) : undefined;
  const defaults = normalizedSlug
    ? ALL_PRODUCT_PACKAGING.filter(
        (p) => p.productSlug === normalizedSlug || p.productSlug === productSlug
      )
    : ALL_PRODUCT_PACKAGING;
  try {
    const constraints = [];
    if (normalizedSlug) {
      constraints.push(where('productSlug', '==', normalizedSlug));
    }
    if (!isAdmin) {
      constraints.push(where('isActive', '==', true));
    }
    const qRef = constraints.length > 0
      ? query(collection(db, 'productPackaging'), ...constraints)
      : collection(db, 'productPackaging');
    const snap = await getDocs(qRef);
    if (snap.empty) {
      return defaults;
    }
    const fsPkgs = snap.docs.map((d, i) =>
      mapDocToProductPackaging(d.id, d.data() as Record<string, unknown>, i)
    );
    const existingSlugs = new Set(fsPkgs.map((p) => p.slug));
    const missingDefaults = defaults.filter(
      (p) => !existingSlugs.has(p.slug) && (isAdmin || p.isActive)
    );
    return [...fsPkgs, ...missingDefaults].sort((a, b) => a.sortOrder - b.sortOrder);
  } catch {
    return defaults;
  }
}

export async function saveProductPackagingToFirestore(
  input: Omit<ProductPackagingItem, 'slug'> & { slug?: string }
): Promise<ProductPackagingItem> {
  const safeProductSlug = sanitizeId(input.productSlug, BLUEPRINT_LIMITS.idMax);
  const slug = sanitizeId(
    input.slug || `${safeProductSlug}-${input.name}`.toLowerCase(),
    BLUEPRINT_LIMITS.idMax
  );
  const cleanImages = (input.images || [])
    .slice(0, 6)
    .filter((img) => img.url && isSafeCategoryImageUrl(img.url, 120000))
    .map((img) => ({
      view: img.view,
      url: clampStr(img.url, 120000),
      alt: clampStr(img.alt || `${input.name} ${img.view}`, 160),
    }));

  const payload: Record<string, unknown> = {
    slug,
    productSlug: safeProductSlug,
    name: clampStr(input.name, 140) || slug,
    packagingType: input.packagingType,
    material: clampStr(input.material, 200),
    weightsAvailable: (input.weightsAvailable || []).map((w) => clampStr(w, 60)).filter(Boolean).slice(0, 15),
    defaultWeight: clampStr(input.defaultWeight, 60),
    weightKg: Math.max(0, Number(input.weightKg ?? 0)),
    dimensions: clampStr(input.dimensions, 160),
    description: clampStr(input.description, 1000),
    images: cleanImages,
    moq: Math.max(1, Math.trunc(Number(input.moq ?? (input.packagingType === 'bulk' ? 10 : 500)))),
    moqUnit: clampStr(input.moqUnit || (input.packagingType === 'bulk' ? 'bags' : 'packets'), 40),
    moqBySize: (input.moqBySize || []).slice(0, 15).map((r) => ({
      sizeLabel: clampStr(r.sizeLabel, 60),
      moq: Math.max(1, Math.trunc(Number(r.moq ?? 500))),
      weightKg: Math.max(0, Number(r.weightKg ?? 0.5)),
      ...(r.unitPriceUsd !== undefined && Number.isFinite(Number(r.unitPriceUsd))
        ? { unitPriceUsd: Math.max(0, Number(r.unitPriceUsd)) }
        : {}),
    })),
    pricingMode: input.pricingMode === 'fixed' ? 'fixed' : 'quote',
    ...(input.unitPriceUsd !== undefined && Number.isFinite(Number(input.unitPriceUsd))
      ? { unitPriceUsd: Math.max(0, Number(input.unitPriceUsd)) }
      : {}),
    customBrandingAvailable: Boolean(input.customBrandingAvailable),
    privateLabelAvailable: Boolean(input.privateLabelAvailable),
    specifications: (input.specifications || [])
      .filter((s) => s.spec_key?.trim() && s.spec_value?.trim())
      .slice(0, 20)
      .map((s) => ({
        spec_key: clampStr(s.spec_key, 80),
        spec_value: clampStr(s.spec_value, 160),
        unit: clampStr(s.unit, 40),
      })),
    sortOrder: Math.trunc(input.sortOrder ?? 10),
    isActive: input.isActive !== false,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'productPackaging', slug), payload);
    return mapDocToProductPackaging(slug, payload, 0);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `productPackaging/${slug}`);
  }
}

export async function deleteProductPackagingFromFirestore(slug: string): Promise<void> {
  const safeSlug = sanitizeId(slug);
  try {
    await deleteDoc(doc(db, 'productPackaging', safeSlug));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `productPackaging/${safeSlug}`);
  }
}

export function buildStandardPackagingsForProduct(
  productSlug: string,
  categorySlug = 'edible-himalayan-pink-salt'
): ProductPackagingItem[] {
  const safeSlug = sanitizeId(productSlug, BLUEPRINT_LIMITS.idMax);
  switch (categorySlug) {
    case 'himalayan-salt-lamps':
      return buildLampPackagings(safeSlug);
    case 'salt-candle-holders':
      return buildCandleHolderPackagings(safeSlug);
    case 'salt-bowls-serveware':
      return buildBowlServewarePackagings(safeSlug);
    case 'salt-tiles-bricks-wall-panels':
      return buildTileBrickPackagings(safeSlug);
    case 'salt-cooking-collection':
      return buildCookingSlabPackagings(safeSlug);
    case 'bath-spa-collection':
      return buildBathSpaPackagings(safeSlug);
    case 'decorative-salt-collection':
      return buildDecorPackagings(safeSlug);
    case 'animal-salt-licks':
      return buildAnimalLickPackagings(safeSlug);
    case 'industrial-bulk-salt':
      return buildIndustrialPackagings(safeSlug);
    default:
      return createPackagingForEdibleProduct(safeSlug);
  }
}

export async function createStandardPackagingsForProductInFirestore(
  productSlug: string,
  categorySlug = 'edible-himalayan-pink-salt'
): Promise<ProductPackagingItem[]> {
  const safeSlug = sanitizeId(productSlug, BLUEPRINT_LIMITS.idMax);
  const existing = await listProductPackagingFromFirestore(safeSlug, true).catch(() => []);
  const existingSlugs = new Set(existing.map((p) => p.slug));
  const defaults = buildStandardPackagingsForProduct(safeSlug, categorySlug);
  const toWrite = defaults.filter((d) => !existingSlugs.has(d.slug));
  const ops = toWrite.map((pk) => ({
    ref: doc(db, 'productPackaging', sanitizeId(pk.slug)),
    data: {
      slug: sanitizeId(pk.slug),
      productSlug: safeSlug,
      name: clampStr(pk.name, 140),
      packagingType: pk.packagingType,
      material: clampStr(pk.material, 200),
      weightsAvailable: pk.weightsAvailable,
      defaultWeight: clampStr(pk.defaultWeight, 60),
      weightKg: Number(pk.weightKg),
      dimensions: clampStr(pk.dimensions, 160),
      description: clampStr(pk.description, 1000),
      images: [],
      moq: Math.trunc(pk.moq),
      moqUnit: clampStr(pk.moqUnit, 40),
      moqBySize: pk.moqBySize,
      pricingMode: pk.pricingMode,
      customBrandingAvailable: pk.customBrandingAvailable,
      privateLabelAvailable: pk.privateLabelAvailable,
      specifications: pk.specifications,
      sortOrder: Math.trunc(pk.sortOrder),
      isActive: pk.isActive,
      updatedAt: serverTimestamp(),
    },
  }));
  if (ops.length > 0) {
    try {
      await commitChunkedBatchWrites(ops, 350);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `productPackaging/batch/${safeSlug}`);
    }
  }
  return listProductPackagingFromFirestore(safeSlug, true);
}

export async function listShippingMethodsFromFirestore(
  isAdmin = false
): Promise<ShippingMethodRecord[]> {
  try {
    const qRef = isAdmin
      ? collection(db, 'shippingMethods')
      : query(collection(db, 'shippingMethods'), where('isActive', '==', true));
    const snap = await getDocs(qRef);
    if (snap.empty) return DEFAULT_SHIPPING_METHODS;
    return snap.docs
      .map((d, i) => mapDocToShippingMethod(d.id, d.data() as Record<string, unknown>, i))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch {
    return DEFAULT_SHIPPING_METHODS;
  }
}

export async function saveShippingMethodToFirestore(
  input: Omit<ShippingMethodRecord, 'slug'> & { slug?: string }
): Promise<ShippingMethodRecord> {
  const slug = sanitizeId(input.slug || input.name.toLowerCase(), BLUEPRINT_LIMITS.idMax);
  const payload: Record<string, unknown> = {
    slug,
    name: clampStr(input.name, 120) || slug,
    carrierType: input.carrierType,
    description: clampStr(input.description, 400),
    defaultLeadTime: clampStr(input.defaultLeadTime, 80),
    supportsRetail: Boolean(input.supportsRetail),
    supportsBulk: Boolean(input.supportsBulk),
    sortOrder: Math.trunc(input.sortOrder ?? 10),
    isActive: input.isActive !== false,
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'shippingMethods', slug), payload);
    return mapDocToShippingMethod(slug, payload, 0);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `shippingMethods/${slug}`);
  }
}

export async function deleteShippingMethodFromFirestore(slug: string): Promise<void> {
  const safeSlug = sanitizeId(slug);
  try {
    await deleteDoc(doc(db, 'shippingMethods', safeSlug));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `shippingMethods/${safeSlug}`);
  }
}

export async function listShippingRatesFromFirestore(
  isAdmin = false
): Promise<ShippingRateRecord[]> {
  try {
    const qRef = isAdmin
      ? collection(db, 'shippingRates')
      : query(collection(db, 'shippingRates'), where('isActive', '==', true));
    const snap = await getDocs(qRef);
    if (snap.empty) return DEFAULT_SHIPPING_RATES;
    return snap.docs.map((d) => mapDocToShippingRate(d.id, d.data() as Record<string, unknown>));
  } catch {
    return DEFAULT_SHIPPING_RATES;
  }
}

export async function saveShippingRateToFirestore(
  input: Omit<ShippingRateRecord, 'slug'> & { slug?: string }
): Promise<ShippingRateRecord> {
  const slug = sanitizeId(
    input.slug ||
      `${input.destinationCode}-${input.methodSlug}-${input.categorySlug || 'all'}-${input.packagingType}`.toLowerCase(),
    BLUEPRINT_LIMITS.idMax
  );
  const payload: Record<string, unknown> = {
    slug,
    destinationCode: clampStr(input.destinationCode.toUpperCase(), 16) || 'XX',
    destinationName: clampStr(input.destinationName, 120),
    methodSlug: sanitizeId(input.methodSlug, 128),
    methodName: clampStr(input.methodName, 120),
    categorySlug: clampStr(input.categorySlug || 'all', 80),
    packagingType: input.packagingType,
    chargeBasis: input.chargeBasis,
    ratePerKgUsd: Math.max(0, Number(input.ratePerKgUsd ?? 0)),
    flatFeeUsd: Math.max(0, Number(input.flatFeeUsd ?? 0)),
    handlingFeeUsd: Math.max(0, Number(input.handlingFeeUsd ?? 0)),
    minChargeUsd: Math.max(0, Number(input.minChargeUsd ?? 0)),
    minWeightKg: Math.max(0, Number(input.minWeightKg ?? 0)),
    maxWeightKg: Math.max(0, Number(input.maxWeightKg ?? 0)),
    transitDays: clampStr(input.transitDays, 60),
    quoteOnly: Boolean(input.quoteOnly),
    notes: clampStr(input.notes, 400),
    isActive: input.isActive !== false,
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'shippingRates', slug), payload);
    return mapDocToShippingRate(slug, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `shippingRates/${slug}`);
  }
}

export async function deleteShippingRateFromFirestore(slug: string): Promise<void> {
  const safeSlug = sanitizeId(slug);
  try {
    await deleteDoc(doc(db, 'shippingRates', safeSlug));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `shippingRates/${safeSlug}`);
  }
}

export async function createCustomizationInquiryInFirestore(input: {
  fullName: string;
  companyName?: string;
  businessEmail: string;
  phoneWhatsapp?: string;
  country: string;
  brandName: string;
  categorySlug?: string;
  categoryName?: string;
  productSlug?: string;
  productName?: string;
  selectedProducts?: string[];
  packagingType: string;
  packagingMaterial?: string;
  weightSize?: string;
  quantityRequired: string;
  frontLabelNotes?: string;
  backLabelNotes?: string;
  artworkFileName?: string;
  artworkDataUrl?: string;
  logoFileName?: string;
  logoDataUrl?: string;
  foodGradeRequirements?: string;
  sampleRequested: boolean;
  targetLeadTime?: string;
  destinationPortCity?: string;
  additionalNotes?: string;
}): Promise<{ id: string; referenceCode: string }> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) {
    throw new Error('Please sign in with your verified Google account to submit your customization brief.');
  }

  if (input.logoDataUrl && !isSafeCategoryImageUrl(input.logoDataUrl, 250000)) {
    throw new Error('Logo image must be under 250 KB.');
  }
  if (input.artworkDataUrl && !isSafeArtworkUrl(input.artworkDataUrl, 250000)) {
    throw new Error('Artwork preview/PDF must be under 250 KB.');
  }

  const refCode = `RAYA-PL-${Date.now().toString(36).toUpperCase()}`;
  const docId = sanitizeId(refCode);

  const selectedProducts = (input.selectedProducts || [])
    .map((s) => clampStr(s, 140))
    .filter(Boolean)
    .slice(0, 25);

  const payload: Record<string, unknown> = {
    referenceCode: refCode,
    ownerUid: currentUser.uid,
    fullName: clampStr(input.fullName, BLUEPRINT_LIMITS.fullNameMax),
    companyName: clampStr(input.companyName, BLUEPRINT_LIMITS.companyNameMax),
    businessEmail: clampStr(input.businessEmail, BLUEPRINT_LIMITS.emailMax),
    phoneWhatsapp: clampStr(input.phoneWhatsapp, BLUEPRINT_LIMITS.phoneMax),
    country: clampStr(input.country, BLUEPRINT_LIMITS.countryMax),
    brandName: clampStr(input.brandName, 140),
    categorySlug: clampStr(input.categorySlug, 80),
    categoryName: clampStr(input.categoryName, 120),
    productSlug: clampStr(input.productSlug, 128),
    productName: clampStr(input.productName, 160),
    selectedProducts,
    packagingType: clampStr(input.packagingType, 120),
    packagingMaterial: clampStr(input.packagingMaterial, 160),
    weightSize: clampStr(input.weightSize, 80),
    quantityRequired: clampStr(input.quantityRequired, BLUEPRINT_LIMITS.quantityMax),
    frontLabelNotes: clampStr(input.frontLabelNotes, 1000),
    backLabelNotes: clampStr(input.backLabelNotes, 1000),
    artworkFileName: clampStr(input.artworkFileName, 200),
    artworkDataUrl: clampStr(input.artworkDataUrl, 250000),
    logoFileName: clampStr(input.logoFileName, 200),
    logoDataUrl: clampStr(input.logoDataUrl, 250000),
    foodGradeRequirements: clampStr(input.foodGradeRequirements, 600),
    sampleRequested: Boolean(input.sampleRequested),
    targetLeadTime: clampStr(input.targetLeadTime, 80),
    destinationPortCity: clampStr(input.destinationPortCity, 160),
    additionalNotes: clampStr(input.additionalNotes, BLUEPRINT_LIMITS.messageMax),
    status: 'New',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'customizationInquiries', docId), payload);
    return { id: docId, referenceCode: refCode };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `customizationInquiries/${docId}`);
  }
}

export async function listCustomizationInquiriesFromFirestore(): Promise<CustomizationInquiryRecord[]> {
  const currentUser = auth.currentUser;
  if (!currentUser) return [];
  const isRoot = currentUser.emailVerified && currentUser.email === ROOT_ADMIN_EMAIL;
  try {
    const qRef = isRoot
      ? collection(db, 'customizationInquiries')
      : query(collection(db, 'customizationInquiries'), where('ownerUid', '==', currentUser.uid));
    const snap = await getDocs(qRef);
    return snap.docs
      .map((d) => mapDocToCustomizationInquiry(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'customizationInquiries');
  }
}

export async function updateCustomizationInquiryStatusInFirestore(
  id: string,
  status: CustomizationInquiryRecord['status'],
  additionalNotes?: string
): Promise<void> {
  const safeId = sanitizeId(id);
  const updatePayload: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (additionalNotes !== undefined) {
    updatePayload.additionalNotes = clampStr(additionalNotes, BLUEPRINT_LIMITS.messageMax);
  }
  try {
    await updateDoc(doc(db, 'customizationInquiries', safeId), updatePayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `customizationInquiries/${safeId}`);
  }
}

export async function deleteCustomizationInquiryFromFirestore(id: string): Promise<void> {
  const safeId = sanitizeId(id);
  try {
    await deleteDoc(doc(db, 'customizationInquiries', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `customizationInquiries/${safeId}`);
  }
}

export async function commitChunkedBatchWrites(
  ops: Array<{ ref: DocumentReference; data: Record<string, unknown>; merge?: boolean }>,
  chunkSize = 350
): Promise<void> {
  for (let i = 0; i < ops.length; i += chunkSize) {
    const chunk = ops.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const op of chunk) {
      if (op.merge) {
        batch.set(op.ref, op.data, { merge: true });
      } else {
        batch.set(op.ref, op.data);
      }
    }
    await batch.commit();
  }
}

/**
 * Safely syncs all 10 categories, 109 catalog SKUs, per-product packagings,
 * shipping methods, and destination shipping rates into Cloud Firestore using
 * chunked batches (<= 350 writes/commit) without disturbing custom admin edits
 * unless `overwriteExisting` is explicitly set to true.
 */
export async function syncFullCatalogAndShippingToFirestore(
  overwriteExisting = false
): Promise<{
  categoriesSynced: number;
  productsSynced: number;
  packagingSynced: number;
  shippingRatesSynced: number;
}> {
  let categoriesSynced = 0;
  let productsSynced = 0;
  let packagingSynced = 0;
  let shippingRatesSynced = 0;

  const [existingCatsSnap, existingProdsSnap, existingPkgSnap, existingMethodsSnap, existingRatesSnap] =
    await Promise.all([
      getDocs(collection(db, 'categories')).catch(() => null),
      getDocs(collection(db, 'products')).catch(() => null),
      getDocs(collection(db, 'productPackaging')).catch(() => null),
      getDocs(collection(db, 'shippingMethods')).catch(() => null),
      getDocs(collection(db, 'shippingRates')).catch(() => null),
    ]);

  const existingCatIds = new Set(existingCatsSnap ? existingCatsSnap.docs.map((d) => d.id) : []);
  const existingProdIds = new Set(existingProdsSnap ? existingProdsSnap.docs.map((d) => d.id) : []);
  const existingPkgIds = new Set(existingPkgSnap ? existingPkgSnap.docs.map((d) => d.id) : []);
  const existingPkgDocsById = new Map<string, Record<string, unknown>>(
    existingPkgSnap ? existingPkgSnap.docs.map((d) => [d.id, d.data() as Record<string, unknown>]) : []
  );
  const existingMethodIds = new Set(existingMethodsSnap ? existingMethodsSnap.docs.map((d) => d.id) : []);
  const existingRateIds = new Set(existingRatesSnap ? existingRatesSnap.docs.map((d) => d.id) : []);

  const ops: Array<{ ref: DocumentReference; data: Record<string, unknown>; merge?: boolean }> = [];

  for (const c of DEFAULT_CATEGORIES) {
    const slug = sanitizeId(c.slug);
    if (!overwriteExisting && existingCatIds.has(slug)) continue;
    ops.push({
      ref: doc(db, 'categories', slug),
      data: {
        slug,
        name: clampStr(c.name, BLUEPRINT_LIMITS.categoryNameMax),
        description: clampStr(c.description, 500),
        imageUrl: clampStr(c.image_url, BLUEPRINT_LIMITS.categoryImageUrlMax),
        sortOrder: Math.trunc(c.sort_order),
        isActive: true,
        updatedAt: serverTimestamp(),
      },
    });
    categoriesSynced += 1;
  }

  for (const item of ALL_CATALOG_PRODUCTS) {
    const p = item.product;
    const slug = sanitizeId(p.slug);
    if (!overwriteExisting && existingProdIds.has(slug)) continue;
    const grades = JSON.parse(p.grades_json || '[]') as string[];
    const packaging = JSON.parse(p.packaging_options_json || '[]') as string[];
    const applications = JSON.parse(p.applications_json || '[]') as string[];
    ops.push({
      ref: doc(db, 'products', slug),
      data: {
        slug,
        sku: clampStr(p.sku, BLUEPRINT_LIMITS.skuMax),
        name: clampStr(p.name, BLUEPRINT_LIMITS.productNameMax),
        categorySlug: clampStr(p.category_slug, BLUEPRINT_LIMITS.categorySlugMax),
        categoryName: clampStr(p.category_name, BLUEPRINT_LIMITS.categoryNameMax),
        subcategory: clampStr(p.subcategory, BLUEPRINT_LIMITS.subcategoryMax),
        shortDescription: clampStr(p.short_description, BLUEPRINT_LIMITS.shortDescriptionMax),
        fullDescription: clampStr(p.full_description, BLUEPRINT_LIMITS.fullDescriptionMax),
        textureGrainSize: clampStr(p.texture_grain_size, BLUEPRINT_LIMITS.textureMax),
        naturalColorAppearance: clampStr(p.natural_color_appearance, BLUEPRINT_LIMITS.textureMax),
        ingredientsComposition: clampStr(p.ingredients_composition, BLUEPRINT_LIMITS.ingredientsMax),
        wholesaleInfo: clampStr(p.wholesale_info, BLUEPRINT_LIMITS.wholesaleMax),
        storageInstructions: clampStr(p.storage_instructions, BLUEPRINT_LIMITS.storageMax),
        shelfLife: clampStr(p.shelf_life, BLUEPRINT_LIMITS.shelfLifeMax),
        qaDocumentation: clampStr(p.qa_documentation, BLUEPRINT_LIMITS.qaDocMax),
        moq: clampStr(p.moq, BLUEPRINT_LIMITS.moqMax),
        origin: clampStr(p.origin, BLUEPRINT_LIMITS.originMax),
        primaryImage: clampStr(p.primary_image, BLUEPRINT_LIMITS.primaryImageMax),
        gallery: item.gallery.slice(0, 8),
        grades: grades.slice(0, 25),
        packagingOptions: packaging.slice(0, 25),
        applications: applications.slice(0, 25),
        specifications: item.specifications.slice(0, 30),
        exportSpecs: p.export_specs || {},
        faqs: (p.faqs || []).slice(0, 12),
        privateLabelEnabled: p.private_label_enabled !== false,
        seoTitle: clampStr(p.seo_title, BLUEPRINT_LIMITS.seoTitleMax),
        seoDescription: clampStr(p.seo_description, BLUEPRINT_LIMITS.seoDescMax),
        seoKeywords: clampStr(p.seo_keywords, BLUEPRINT_LIMITS.seoKeywordsMax),
        isPublished: true,
        featured: true,
        sortOrder: Math.trunc(p.sort_order),
        updatedAt: serverTimestamp(),
      },
    });
    productsSynced += 1;
  }

  for (const pk of ALL_PRODUCT_PACKAGING) {
    const slug = sanitizeId(pk.slug);
    if (!overwriteExisting && existingPkgIds.has(slug)) {
      const existingData = existingPkgDocsById.get(slug);
      const rawImgs = Array.isArray(existingData?.images) ? existingData.images : [];
      const hasLegacyStockOnly =
        rawImgs.length > 0 &&
        rawImgs.every((entry) => {
          const obj = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
          return LEGACY_SHARED_PACKAGING_IMAGES.has(String(obj.url || ''));
        });
      if (hasLegacyStockOnly) {
        ops.push({
          ref: doc(db, 'productPackaging', slug),
          data: { images: [], updatedAt: serverTimestamp() },
          merge: true,
        });
        packagingSynced += 1;
      }
      continue;
    }
    ops.push({
      ref: doc(db, 'productPackaging', slug),
      data: {
        slug,
        productSlug: sanitizeId(pk.productSlug),
        name: clampStr(pk.name, 140),
        packagingType: pk.packagingType,
        material: clampStr(pk.material, 200),
        weightsAvailable: pk.weightsAvailable,
        defaultWeight: clampStr(pk.defaultWeight, 60),
        weightKg: Number(pk.weightKg),
        dimensions: clampStr(pk.dimensions, 160),
        description: clampStr(pk.description, 1000),
        images: pk.images,
        moq: Math.trunc(pk.moq),
        moqUnit: clampStr(pk.moqUnit, 40),
        moqBySize: pk.moqBySize,
        pricingMode: pk.pricingMode,
        customBrandingAvailable: pk.customBrandingAvailable,
        privateLabelAvailable: pk.privateLabelAvailable,
        specifications: pk.specifications,
        sortOrder: Math.trunc(pk.sortOrder),
        isActive: pk.isActive,
        updatedAt: serverTimestamp(),
      },
    });
    packagingSynced += 1;
  }

  for (const m of DEFAULT_SHIPPING_METHODS) {
    const slug = sanitizeId(m.slug);
    if (!overwriteExisting && existingMethodIds.has(slug)) continue;
    ops.push({
      ref: doc(db, 'shippingMethods', slug),
      data: {
        ...m,
        slug,
        updatedAt: serverTimestamp(),
      },
    });
  }

  for (const r of DEFAULT_SHIPPING_RATES) {
    const slug = sanitizeId(r.slug);
    if (!overwriteExisting && existingRateIds.has(slug)) continue;
    ops.push({
      ref: doc(db, 'shippingRates', slug),
      data: {
        ...r,
        categorySlug: clampStr(r.categorySlug || 'all', 80),
        handlingFeeUsd: Math.max(0, Number(r.handlingFeeUsd ?? 0)),
        slug,
        updatedAt: serverTimestamp(),
      },
    });
    shippingRatesSynced += 1;
  }

  try {
    await commitChunkedBatchWrites(ops, 350);
    for (const legacySlug of LEGACY_SUPERSEDED_PRODUCT_SLUGS) {
      await deleteDoc(doc(db, 'products', legacySlug)).catch(() => undefined);
    }
    return { categoriesSynced, productsSynced, packagingSynced, shippingRatesSynced };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'sync-full-catalog');
  }
}

export const syncEdibleCatalogAndShippingToFirestore = syncFullCatalogAndShippingToFirestore;
