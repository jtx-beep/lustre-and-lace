-- Lustre & Lace — core schema
-- Run in order: 0001_schema.sql, 0002_security.sql, 0003_functions.sql, 0004_storage.sql, then supabase/seed.sql

-- gen_random_uuid() is built into Postgres 13+, so no extension is needed.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Profiles (1:1 with auth.users). Role is never writable by its owner.
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  phone text,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_role_idx on public.profiles (role);
create index profiles_email_idx on public.profiles (lower(email));

-- ---------------------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  image_url text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index categories_sort_idx on public.categories (sort_order);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 140),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  category_id uuid references public.categories (id) on delete set null,
  short_description text,
  description text,
  price numeric(12, 2) not null check (price > 0),
  sale_price numeric(12, 2) check (sale_price is null or sale_price > 0),
  sale_starts_at timestamptz,
  sale_ends_at timestamptz,
  sku text unique,
  stock int not null default 0 check (stock >= 0),
  low_stock_threshold int not null default 3 check (low_stock_threshold >= 0),
  hair_type text,
  hair_origin text,
  texture text,
  lace_type text,
  density text,
  colours text[] not null default '{}',
  tags text[] not null default '{}',
  is_featured boolean not null default false,
  is_bestseller boolean not null default false,
  is_published boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A sale price must be a genuine reduction of the regular price.
  constraint products_sale_below_price check (sale_price is null or sale_price < price),
  constraint products_sale_window check (sale_ends_at is null or sale_starts_at is null or sale_ends_at > sale_starts_at)
);
create index products_category_idx on public.products (category_id);
create index products_published_idx on public.products (is_published, created_at desc);
create index products_price_idx on public.products (price);
create index products_flags_idx on public.products (is_featured, is_bestseller) where is_published;

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  url text not null,
  storage_path text,
  alt text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, sort_order);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  length_inches int check (length_inches is null or length_inches between 4 and 60),
  colour text,
  density text,
  sku text unique,
  price numeric(12, 2) check (price is null or price > 0),
  sale_price numeric(12, 2) check (sale_price is null or sale_price > 0),
  stock int not null default 0 check (stock >= 0),
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint variants_sale_below_price check (sale_price is null or price is null or sale_price < price)
);
create index product_variants_product_idx on public.product_variants (product_id, sort_order);

-- ---------------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------------
create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  label text,
  full_name text not null,
  phone text not null,
  address_line text not null,
  city text not null,
  state text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index addresses_user_idx on public.addresses (user_id);

create table public.wishlist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);
create index wishlist_user_idx on public.wishlist (user_id);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  author_name text not null check (length(author_name) between 1 and 60),
  rating int not null check (rating between 1 and 5),
  title text,
  body text not null check (length(body) between 1 and 2000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  -- Sample reviews are demo content and are always labelled as such on the storefront.
  is_sample boolean not null default false,
  verified_purchase boolean not null default false,
  created_at timestamptz not null default now()
);
create index reviews_product_idx on public.reviews (product_id, status);

create table public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  source text,
  created_at timestamptz not null default now(),
  unsubscribed_at timestamptz
);
create unique index newsletter_email_unique on public.newsletter_subscribers (lower(email));

-- ---------------------------------------------------------------------------
-- Promotions
-- ---------------------------------------------------------------------------
create table public.discount_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code) and code ~ '^[A-Z0-9_-]{3,32}$'),
  description text,
  type text not null check (type in ('percentage', 'fixed')),
  value numeric(12, 2) not null check (value > 0),
  min_subtotal numeric(12, 2) not null default 0 check (min_subtotal >= 0),
  starts_at timestamptz,
  expires_at timestamptz,
  usage_limit int check (usage_limit is null or usage_limit > 0),
  used_count int not null default 0 check (used_count >= 0),
  applies_to text not null default 'all' check (applies_to in ('all', 'products')),
  product_ids uuid[] not null default '{}',
  campaign_key text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint discount_percentage_max check (type <> 'percentage' or value <= 100),
  constraint discount_window check (expires_at is null or starts_at is null or expires_at > starts_at)
);

create table public.promo_banners (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text,
  image_url text,
  link_url text,
  link_label text,
  placement text not null default 'home_strip' check (placement in ('home_strip', 'home_hero', 'shop_top')),
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Orders and payments (payment status is separate from fulfilment status)
-- ---------------------------------------------------------------------------
create sequence public.order_number_seq start 1001;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('LL-' || nextval('public.order_number_seq')::text),
  user_id uuid references public.profiles (id) on delete set null,
  idempotency_key text not null unique,
  email text not null,
  phone text not null,
  full_name text not null,
  address_line text not null,
  city text not null,
  state text not null,
  delivery_instructions text,
  delivery_method text not null default 'standard' check (delivery_method in ('standard', 'express', 'pickup')),
  delivery_eta text,
  currency text not null default 'NGN',
  subtotal numeric(12, 2) not null check (subtotal >= 0),
  discount_total numeric(12, 2) not null default 0 check (discount_total >= 0),
  shipping_fee numeric(12, 2) not null default 0 check (shipping_fee >= 0),
  total numeric(12, 2) not null check (total >= 0),
  discount_code text,
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'pending', 'paid', 'failed', 'refunded')),
  fulfilment_status text not null default 'pending' check (fulfilment_status in ('pending', 'processing', 'shipped', 'delivered', 'cancelled')),
  payment_reference text not null unique,
  payment_provider text not null default 'paystack' check (payment_provider in ('paystack', 'demo')),
  tracking_number text,
  carrier text,
  admin_notes text,
  paid_at timestamptz,
  shipped_at timestamptz,
  delivered_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint orders_total_consistent check (total = subtotal - discount_total + shipping_fee)
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (fulfilment_status, payment_status);
create index orders_created_idx on public.orders (created_at desc);
create index orders_email_idx on public.orders (lower(email));

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  variant_id uuid references public.product_variants (id) on delete set null,
  product_name text not null,
  variant_name text,
  image_url text,
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  quantity int not null check (quantity between 1 and 99),
  line_total numeric(12, 2) not null check (line_total >= 0)
);
create index order_items_order_idx on public.order_items (order_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  provider text not null default 'paystack',
  reference text not null unique,
  amount numeric(12, 2) not null,
  currency text not null default 'NGN',
  status text not null check (status in ('success', 'failed', 'abandoned', 'reversed')),
  channel text,
  gateway_response text,
  paid_at timestamptz,
  raw jsonb,
  created_at timestamptz not null default now()
);
create index payments_order_idx on public.payments (order_id);

-- ---------------------------------------------------------------------------
-- Store configuration, content and themes
-- ---------------------------------------------------------------------------
create table public.store_settings (
  id int primary key default 1 check (id = 1),
  business jsonb not null default '{}',
  branding jsonb not null default '{}',
  shipping jsonb not null default '{}',
  theme_control jsonb not null default '{"mode": "auto", "manual_theme": null, "default_theme": "light"}',
  theme_state jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

create table public.website_content (
  key text primary key check (key ~ '^[a-z_]+$'),
  data jsonb not null default '{}',
  published_at timestamptz,
  updated_at timestamptz not null default now()
);

create table public.theme_settings (
  key text primary key check (key in ('light', 'dark', 'christmas', 'eid', 'easter', 'independence', 'black_friday')),
  name text not null,
  published jsonb not null default '{}',
  published_at timestamptz,
  updated_at timestamptz not null default now()
);

create table public.scheduled_themes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 80),
  theme_key text not null references public.theme_settings (key) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  priority int not null default 0 check (priority between 0 and 100),
  auto_activate boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint scheduled_window check (ends_at > starts_at)
);
create index scheduled_themes_window_idx on public.scheduled_themes (starts_at, ends_at);

-- Drafts are admin-only; the public storefront only ever reads published rows.
create table public.drafts (
  scope text not null check (scope in ('theme', 'content')),
  key text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null,
  primary key (scope, key)
);

create table public.shipping_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  states text[] not null default '{}',
  base_fee numeric(12, 2) not null default 0 check (base_fee >= 0),
  city_fees jsonb not null default '[]',
  eta_min_days int not null default 1 check (eta_min_days >= 0),
  eta_max_days int not null default 3 check (eta_max_days >= 0),
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint shipping_eta check (eta_max_days >= eta_min_days)
);
create index shipping_zones_states_idx on public.shipping_zones using gin (states);

-- updated_at triggers
do $$
declare t text;
begin
  foreach t in array array['profiles','categories','products','product_variants','discount_codes','promo_banners',
                           'orders','store_settings','website_content','theme_settings','scheduled_themes','shipping_zones']
  loop
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;
end $$;
