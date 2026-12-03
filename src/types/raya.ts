export interface ProductCategory {
  id: number;
  name: string;
  slug: string;
  description: string;
  image_url: string;
  sort_order: number;
  is_active: number;
}

export interface ProductExportSpecs {
  origin?: string;
  hsCode?: string;
  isVerifiedHsCode?: boolean;
  netWeightPerUnit?: string;
  grossWeightPerUnit?: string;
  dimensions?: string;
  cartonSpecs?: string;
  unitsPerCarton?: string;
  palletization?: string;
  leadTime?: string;
  bulkAvailable?: boolean;
  shippingMethods?: string;
  tradeDocuments?: string;
  coaAvailable?: boolean;
  foodSafetyDocs?: string;
  certificationsVerified?: string;
  countryCompliance?: string;
  fragilityClass?: 'standard' | 'fragile' | 'heavy-bulk' | 'oversized-crate';
  electricalSpecs?: string;
  careInstructions?: string;
}

export interface ProductFaqItem {
  question: string;
  answer: string;
}

export type PackagingImageView = 'front' | 'back' | 'side' | 'detail';

export interface PackagingImageItem {
  view: PackagingImageView;
  url: string;
  alt: string;
}

export interface PackagingSizeRule {
  sizeLabel: string;
  moq: number;
  weightKg: number;
  unitPriceUsd?: number;
}

export interface ProductPackagingItem {
  slug: string;
  productSlug: string;
  name: string;
  packagingType: 'retail' | 'bulk' | 'custom';
  material: string;
  weightsAvailable: string[];
  defaultWeight: string;
  weightKg: number;
  dimensions: string;
  description: string;
  images: PackagingImageItem[];
  moq: number;
  moqUnit: string;
  moqBySize: PackagingSizeRule[];
  pricingMode: 'quote' | 'fixed';
  unitPriceUsd?: number;
  customBrandingAvailable: boolean;
  privateLabelAvailable: boolean;
  specifications: { spec_key: string; spec_value: string; unit: string }[];
  sortOrder: number;
  isActive: boolean;
}

export interface ShippingMethodRecord {
  slug: string;
  name: string;
  carrierType: 'sea' | 'air' | 'courier' | 'custom';
  description: string;
  defaultLeadTime: string;
  supportsRetail: boolean;
  supportsBulk: boolean;
  sortOrder: number;
  isActive: boolean;
}

export interface ShippingRateRecord {
  slug: string;
  destinationCode: string;
  destinationName: string;
  methodSlug: string;
  methodName: string;
  categorySlug?: string;
  packagingType: 'all' | 'retail' | 'bulk';
  chargeBasis: 'weight' | 'order';
  ratePerKgUsd: number;
  flatFeeUsd: number;
  handlingFeeUsd?: number;
  minChargeUsd: number;
  minWeightKg: number;
  maxWeightKg: number;
  transitDays: string;
  quoteOnly: boolean;
  notes: string;
  isActive: boolean;
}

export interface CustomizationInquiryRecord {
  id: string;
  referenceCode: string;
  ownerUid: string;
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
  status: 'New' | 'Reviewing' | 'Sample Sent' | 'Quoted' | 'Approved' | 'Archived';
  createdAt?: string;
}

export interface Product {
  id: number;
  category_id: number | null;
  category_name?: string;
  category_slug?: string;
  sku?: string;
  subcategory?: string;
  name: string;
  slug: string;
  short_description: string;
  full_description: string;
  texture_grain_size?: string;
  natural_color_appearance?: string;
  ingredients_composition?: string;
  wholesale_info?: string;
  storage_instructions?: string;
  shelf_life?: string;
  qa_documentation?: string;
  grades_json: string;
  variations_json: string;
  packaging_options_json: string;
  applications_json: string;
  moq: string;
  origin: string;
  primary_image: string;
  seo_title: string;
  seo_description: string;
  seo_keywords?: string;
  private_label_enabled?: boolean;
  export_specs?: ProductExportSpecs;
  faqs?: ProductFaqItem[];
  gallery?: string[];
  specifications?: { spec_key: string; spec_value: string; unit: string }[];
  is_published: number;
  featured: number;
  view_count: number;
  quote_count: number;
  sort_order: number;
}

export interface Certification {
  id: number;
  slug?: string;
  title: string;
  issuing_organization: string;
  certificate_number: string;
  issue_date: string;
  expiry_date: string;
  file_url: string;
  doc_type: string;
  is_verified?: number;
  is_published?: number;
}

export interface Testimonial {
  id: number;
  slug?: string;
  customer_name: string;
  company_name: string;
  country: string;
  quote_text: string;
  rating: number;
  is_sample: number;
  is_published?: number;
}

export interface ExportDestination {
  id: number;
  slug?: string;
  country_name: string;
  country_code: string;
  region: string;
  shipping_methods: string;
  transit_time_days: string;
  min_order_volume: string;
  notes: string;
  map_x: number;
  map_y: number;
  is_active: number;
}

export interface PackagingOption {
  id: number;
  slug?: string;
  name: string;
  category_type: string;
  sizes_available: string;
  material: string;
  private_label_supported: number;
  moq: string;
  description: string;
  image_url: string;
}

export interface BlogPost {
  id: number;
  category_id: number | null;
  category_name?: string;
  category_slug?: string;
  title: string;
  slug: string;
  excerpt: string;
  content?: string;
  featured_image: string;
  author_name: string;
  seo_title?: string;
  seo_description?: string;
  status?: string;
  published_at: string;
}

export interface PageSection {
  id: number;
  section_key: string;
  section_type: string;
  title: string;
  subtitle: string;
  content_json: string;
  layout_variant: string;
  sort_order: number;
  is_enabled: number;
}

export interface DesignTokens {
  primaryColor: string;
  secondaryColor: string;
  accentPink: string;
  blushSurface: string;
  canvasBg: string;
  textCharcoal: string;
  mutedText: string;
  headingFont: string;
  bodyFont: string;
  headingScale: 'compact' | 'standard' | 'editorial';
  sectionSpacing: 'compact' | 'comfortable' | 'airy';
  containerWidth: string;
  buttonRadius: string;
  cardBorderStyle: 'hairline' | 'soft-shadow';
}

export interface NavItem {
  id: number;
  location: string;
  label: string;
  url: string;
  parent_id: number | null;
  sort_order: number;
}

export interface SiteBootstrap {
  installed: boolean;
  maintenanceMode: boolean;
  settings: Record<string, string>;
  navigation: NavItem[];
  categories: ProductCategory[];
  products: Product[];
  exportCountries?: string[];
  certifications: Certification[];
  testimonials: Testimonial[];
  destinations: ExportDestination[];
  packagingOptions: PackagingOption[];
  productPackaging?: ProductPackagingItem[];
  shippingMethods?: ShippingMethodRecord[];
  shippingRates?: ShippingRateRecord[];
  blogPosts: BlogPost[];
  homeSections: PageSection[];
  designTokens: Partial<DesignTokens>;
}

export interface AdminUser {
  id: number;
  fullName: string;
  email: string;
  roleSlug: string;
  roleName: string;
  permissions: string[];
}
