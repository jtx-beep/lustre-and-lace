// Row types mirror the Supabase tables in supabase/migrations (snake_case on purpose:
// the same objects flow from the database to the UI without a mapping layer).

export type Role = "customer" | "admin";
export type FulfilmentStatus = "pending" | "processing" | "shipped" | "delivered" | "cancelled";
export type PaymentStatus = "unpaid" | "pending" | "paid" | "failed" | "refunded";
export type DeliveryMethod = "standard" | "express" | "pickup";
export type ThemeKey = "light" | "dark" | "christmas" | "eid" | "easter" | "independence" | "black_friday";

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  role: Role;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  category_id: string | null;
  short_description: string | null;
  description: string | null;
  price: number;
  sale_price: number | null;
  sale_starts_at: string | null;
  sale_ends_at: string | null;
  sku: string | null;
  stock: number;
  low_stock_threshold: number;
  hair_type: string | null;
  hair_origin: string | null;
  texture: string | null;
  lace_type: string | null;
  density: string | null;
  colours: string[];
  tags: string[];
  is_featured: boolean;
  is_bestseller: boolean;
  is_published: boolean;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductImage {
  id: string;
  product_id: string;
  url: string;
  storage_path: string | null;
  alt: string | null;
  sort_order: number;
  created_at: string;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  name: string;
  length_inches: number | null;
  colour: string | null;
  density: string | null;
  sku: string | null;
  price: number | null;
  sale_price: number | null;
  stock: number;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

/** Product joined with its images and variants, as the storefront and admin consume it. */
export interface ProductWithRelations extends Product {
  images: ProductImage[];
  variants: ProductVariant[];
  category: Pick<Category, "id" | "name" | "slug"> | null;
}

export interface Address {
  id: string;
  user_id: string;
  label: string | null;
  full_name: string;
  phone: string;
  address_line: string;
  city: string;
  state: string;
  is_default: boolean;
  created_at: string;
}

export interface WishlistItem {
  id: string;
  user_id: string;
  product_id: string;
  created_at: string;
}

export interface Review {
  id: string;
  product_id: string;
  user_id: string | null;
  author_name: string;
  rating: number;
  title: string | null;
  body: string;
  status: "pending" | "approved" | "rejected";
  is_sample: boolean;
  verified_purchase: boolean;
  created_at: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  source: string | null;
  created_at: string;
  unsubscribed_at: string | null;
}

export interface DiscountCode {
  id: string;
  code: string;
  description: string | null;
  type: "percentage" | "fixed";
  value: number;
  min_subtotal: number;
  starts_at: string | null;
  expires_at: string | null;
  usage_limit: number | null;
  used_count: number;
  applies_to: "all" | "products";
  product_ids: string[];
  campaign_key: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PromoBanner {
  id: string;
  title: string;
  message: string | null;
  image_url: string | null;
  link_url: string | null;
  link_label: string | null;
  placement: "home_strip" | "home_hero" | "shop_top";
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  user_id: string | null;
  idempotency_key: string;
  email: string;
  phone: string;
  full_name: string;
  address_line: string;
  city: string;
  state: string;
  delivery_instructions: string | null;
  delivery_method: DeliveryMethod;
  delivery_eta: string | null;
  currency: string;
  subtotal: number;
  discount_total: number;
  shipping_fee: number;
  total: number;
  discount_code: string | null;
  payment_status: PaymentStatus;
  fulfilment_status: FulfilmentStatus;
  payment_reference: string;
  payment_provider: "paystack" | "demo";
  tracking_number: string | null;
  carrier: string | null;
  admin_notes: string | null;
  paid_at: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  variant_id: string | null;
  product_name: string;
  variant_name: string | null;
  image_url: string | null;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface Payment {
  id: string;
  order_id: string;
  provider: string;
  reference: string;
  amount: number;
  currency: string;
  status: "success" | "failed" | "abandoned" | "reversed";
  channel: string | null;
  gateway_response: string | null;
  paid_at: string | null;
  raw: unknown;
  created_at: string;
}

export interface ShippingZone {
  id: string;
  name: string;
  states: string[];
  base_fee: number;
  city_fees: { city: string; fee: number }[];
  eta_min_days: number;
  eta_max_days: number;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ScheduledTheme {
  id: string;
  name: string;
  theme_key: ThemeKey;
  starts_at: string;
  ends_at: string;
  priority: number;
  auto_activate: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// ---------------------------------------------------------------------------
// Store settings (jsonb columns of the single store_settings row)
// ---------------------------------------------------------------------------
export interface BusinessInfo {
  store_name: string;
  tagline: string;
  description: string;
  contact_email: string;
  whatsapp: string;
  phone: string;
  address: string;
  service_hours: string;
  social: { instagram?: string; tiktok?: string; facebook?: string; x?: string; youtube?: string };
}

export interface Branding {
  logo_url: string | null;
  logo_dark_url: string | null;
  favicon_url: string | null;
  primary: string;
  secondary: string;
  accent: string;
  heading_font: string;
  body_font: string;
  announcement: { enabled: boolean; text: string; link: string | null };
}

export interface ShippingSettings {
  free_shipping_threshold: number | null;
  /** Fee for states not covered by any zone. null means "we don't deliver there yet". */
  fallback_fee: number | null;
  fallback_eta: string;
  express: { enabled: boolean; label: string; extra_fee: number; states: string[]; eta: string };
  pickup: { enabled: boolean; label: string; address: string; eta: string };
}

export interface ThemeControl {
  mode: "auto" | "manual";
  manual_theme: ThemeKey | null;
  default_theme: ThemeKey;
}

export interface ThemeState {
  active_key?: ThemeKey;
  source?: "manual" | "schedule" | "default";
  schedule_id?: string | null;
  computed_at?: string;
}

export interface StoreSettings {
  id: number;
  business: BusinessInfo;
  branding: Branding;
  shipping: ShippingSettings;
  theme_control: ThemeControl;
  theme_state: ThemeState;
  updated_at: string;
}

export interface WebsiteContentRow {
  key: string;
  data: unknown;
  published_at: string | null;
  updated_at: string;
}

export interface ThemeSettingsRow {
  key: ThemeKey;
  name: string;
  published: unknown;
  published_at: string | null;
  updated_at: string;
}

export interface DraftRow {
  scope: "theme" | "content";
  key: string;
  data: unknown;
  updated_at: string;
  updated_by: string | null;
}

export interface SessionUser {
  id: string;
  email: string;
  fullName: string | null;
  phone: string | null;
  role: Role;
}
