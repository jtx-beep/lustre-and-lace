-- Lustre & Lace — roles, profile bootstrap and row level security

-- ---------------------------------------------------------------------------
-- Role helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Every new auth user gets a customer profile. Nobody can sign up as admin.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, phone, role)
  values (
    new.id,
    coalesce(new.email, ''),
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    'customer'
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Role changes are only possible for an existing admin, the service role (server scripts)
-- or a database owner in the SQL editor (used to create the very first admin).
-- SECURITY INVOKER on purpose: current_user must be the caller's role (authenticated / service_role /
-- postgres), not the function owner, or every caller would look like the owner.
create or replace function public.guard_profile_role()
returns trigger
language plpgsql security invoker set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    if current_user in ('postgres', 'supabase_admin', 'service_role') or public.is_admin() then
      return new;
    end if;
    raise exception 'Only an administrator can change account roles' using errcode = '42501';
  end if;
  if new.id is distinct from old.id then
    raise exception 'Profile id cannot change' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger profiles_guard_role
  before update on public.profiles
  for each row execute function public.guard_profile_role();

-- Customers may only submit pending, non-sample, non-verified reviews as themselves (invoker, see above).
create or replace function public.guard_review_insert()
returns trigger
language plpgsql security invoker set search_path = public
as $$
begin
  if current_user in ('postgres', 'supabase_admin', 'service_role') or public.is_admin() then
    return new;
  end if;
  new.user_id := auth.uid();
  new.status := 'pending';
  new.is_sample := false;
  new.verified_purchase := false;
  return new;
end $$;

create trigger reviews_guard_insert
  before insert on public.reviews
  for each row execute function public.guard_review_insert();

-- ---------------------------------------------------------------------------
-- Grants (RLS below decides which rows each role can actually touch)
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;
grant select on all tables in schema public to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
revoke all on public.drafts from anon;
revoke all on public.newsletter_subscribers from anon;
revoke all on public.discount_codes from anon;
revoke all on public.scheduled_themes from anon;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.product_variants enable row level security;
alter table public.addresses enable row level security;
alter table public.wishlist enable row level security;
alter table public.reviews enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.discount_codes enable row level security;
alter table public.promo_banners enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.store_settings enable row level security;
alter table public.website_content enable row level security;
alter table public.theme_settings enable row level security;
alter table public.scheduled_themes enable row level security;
alter table public.drafts enable row level security;
alter table public.shipping_zones enable row level security;

-- profiles
create policy profiles_select_own on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy profiles_update_own on public.profiles for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
create policy profiles_admin_delete on public.profiles for delete using (public.is_admin());

-- catalogue: public reads published / active rows; admins manage everything
create policy categories_public_read on public.categories for select using (is_active or public.is_admin());
create policy categories_admin_write on public.categories for all using (public.is_admin()) with check (public.is_admin());

create policy products_public_read on public.products for select using (is_published or public.is_admin());
create policy products_admin_write on public.products for all using (public.is_admin()) with check (public.is_admin());

create policy product_images_public_read on public.product_images for select using (
  public.is_admin() or exists (select 1 from public.products p where p.id = product_id and p.is_published)
);
create policy product_images_admin_write on public.product_images for all using (public.is_admin()) with check (public.is_admin());

create policy product_variants_public_read on public.product_variants for select using (
  public.is_admin() or (is_active and exists (select 1 from public.products p where p.id = product_id and p.is_published))
);
create policy product_variants_admin_write on public.product_variants for all using (public.is_admin()) with check (public.is_admin());

-- customer-owned data
create policy addresses_own on public.addresses for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy addresses_admin_read on public.addresses for select using (public.is_admin());

create policy wishlist_own on public.wishlist for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy wishlist_admin_read on public.wishlist for select using (public.is_admin());

create policy reviews_public_read on public.reviews for select using (status = 'approved' or user_id = auth.uid() or public.is_admin());
create policy reviews_customer_insert on public.reviews for insert to authenticated with check (user_id = auth.uid() or public.is_admin());
create policy reviews_admin_write on public.reviews for update using (public.is_admin()) with check (public.is_admin());
create policy reviews_admin_delete on public.reviews for delete using (public.is_admin());

-- newsletter: inserted by the server (service role); admins can read and remove
create policy newsletter_admin on public.newsletter_subscribers for all using (public.is_admin()) with check (public.is_admin());

-- promotions
create policy discount_codes_admin on public.discount_codes for all using (public.is_admin()) with check (public.is_admin());
create policy promo_banners_public_read on public.promo_banners for select using (
  public.is_admin() or (is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()))
);
create policy promo_banners_admin_write on public.promo_banners for all using (public.is_admin()) with check (public.is_admin());

-- orders: created and marked paid only by the server (service role); customers read their own
create policy orders_select_own on public.orders for select using (user_id = auth.uid() or public.is_admin());
create policy orders_admin_update on public.orders for update using (public.is_admin()) with check (public.is_admin());
create policy orders_admin_delete on public.orders for delete using (public.is_admin());

create policy order_items_select on public.order_items for select using (
  public.is_admin() or exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid())
);
create policy order_items_admin_write on public.order_items for all using (public.is_admin()) with check (public.is_admin());

create policy payments_select on public.payments for select using (
  public.is_admin() or exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid())
);

-- configuration and content: public read of published data, admin write
create policy store_settings_public_read on public.store_settings for select using (true);
create policy store_settings_admin_write on public.store_settings for update using (public.is_admin()) with check (public.is_admin());

create policy website_content_public_read on public.website_content for select using (true);
create policy website_content_admin_write on public.website_content for all using (public.is_admin()) with check (public.is_admin());

create policy theme_settings_public_read on public.theme_settings for select using (true);
create policy theme_settings_admin_write on public.theme_settings for all using (public.is_admin()) with check (public.is_admin());

create policy scheduled_themes_admin on public.scheduled_themes for all using (public.is_admin()) with check (public.is_admin());
create policy drafts_admin on public.drafts for all using (public.is_admin()) with check (public.is_admin());

create policy shipping_zones_public_read on public.shipping_zones for select using (is_active or public.is_admin());
create policy shipping_zones_admin_write on public.shipping_zones for all using (public.is_admin()) with check (public.is_admin());
