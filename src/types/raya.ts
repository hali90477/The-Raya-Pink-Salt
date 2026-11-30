export interface ProductCategory {
  id: number;
  name: string;
  slug: string;
  description: string;
  image_url: string;
  sort_order: number;
  is_active: number;
}

export interface Product {
  id: number;
  category_id: number | null;
  category_name?: string;
  category_slug?: string;
  name: string;
  slug: string;
  short_description: string;
  full_description: string;
  grades_json: string;
  variations_json: string;
  packaging_options_json: string;
  applications_json: string;
  moq: string;
  origin: string;
  primary_image: string;
  seo_title: string;
  seo_description: string;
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
  certifications: Certification[];
  testimonials: Testimonial[];
  destinations: ExportDestination[];
  packagingOptions: PackagingOption[];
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
