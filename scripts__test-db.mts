// Runs the real Supabase migrations + seed in an embedded Postgres (PGlite) with minimal stand-ins for
// Supabase's auth and storage schemas, then checks row level security and the order/payment functions.
// Run: npm run test:db
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const root = new URL("../supabase/", import.meta.url);
const db = new PGlite();
let passed = 0;
const failures: string[] = [];

async function check(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    failures.push(`${name}: ${(e as Error).message}`);
    console.log(`  ✗ ${name}\n      ${(e as Error).message}`);
  } finally {
    await db.exec("reset role; select set_config('request.jwt.claims', '', false);");
  }
}
function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}
async function as(role: "anon" | "authenticated" | "service_role", sub?: string) {
  const claims = JSON.stringify({ sub: sub ?? null, role });
  await db.exec(`select set_config('request.jwt.claims', '${claims}', false); set role ${role};`);
}
async function rows<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query<T>(sql, params)).rows;
}
async function expectError(sql: string, pattern: RegExp, params: unknown[] = []) {
  try {
    await db.query(sql, params);
  } catch (e) {
    assert(pattern.test((e as Error).message), `unexpected error: ${(e as Error).message}`);
    return;
  }
  throw new Error(`expected an error matching ${pattern}`);
}

// ---------------------------------------------------------------------------
// Supabase stand-ins
// ---------------------------------------------------------------------------
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
  create function auth.role() returns text language sql stable as $$ select auth.jwt() ->> 'role' $$;
  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on all functions in schema auth to anon, authenticated, service_role;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant usage on schema storage to anon, authenticated, service_role;
  grant all on storage.objects to anon, authenticated, service_role;
`);

console.log("Applying migrations");
for (const file of fs.readdirSync(new URL("migrations/", root)).sort()) {
  await db.exec(fs.readFileSync(new URL(`migrations/${file}`, root), "utf8"));
  console.log(`  ✓ ${file}`);
}
await db.exec(fs.readFileSync(new URL("seed.sql", root), "utf8"));
console.log("  ✓ seed.sql");

const CUSTOMER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const ADMIN = "33333333-3333-4333-8333-333333333333";
await db.exec(`
  insert into auth.users (id, email, raw_user_meta_data) values
    ('${CUSTOMER}', 'ada@example.com', '{"full_name":"Ada Customer"}'),
    ('${OTHER}', 'bisi@example.com', '{}'),
    ('${ADMIN}', 'owner@example.com', '{}');
  update public.profiles set role = 'admin' where id = '${ADMIN}'; -- the documented first-admin step (SQL editor as postgres)
`);

console.log("\nPublic access");
await check("anon sees all 24 published demo products", async () => {
  await as("anon");
  const [r] = await rows<{ n: number }>("select count(*)::int n from products");
  assert(r.n === 24, `got ${r.n}`);
});
await check("anon cannot see unpublished products", async () => {
  await db.exec("update products set is_published = false where slug = 'precision-tail-comb'");
  await as("anon");
  const r = await rows("select id from products where slug = 'precision-tail-comb'");
  assert(r.length === 0, "unpublished product visible");
  await db.exec("reset role; update products set is_published = true where slug = 'precision-tail-comb'");
});
await check("anon cannot read discount codes, drafts, schedules or subscribers", async () => {
  await as("anon");
  for (const t of ["discount_codes", "drafts", "scheduled_themes", "newsletter_subscribers"]) {
    await expectError(`select * from ${t}`, /permission denied/);
  }
});
await check("anon cannot read orders, profiles or payments", async () => {
  await as("anon");
  for (const t of ["orders", "profiles", "payments", "order_items", "addresses"]) {
    const r = await rows(`select * from ${t}`);
    assert(r.length === 0, `${t} leaked ${r.length} rows`);
  }
});
await check("anon cannot write products or settings", async () => {
  await as("anon");
  await expectError("insert into products (name, slug, price) values ('x', 'x', 1)", /permission denied|row-level security/);
  await expectError("update store_settings set business = '{}'", /permission denied/);
});
await check("anon can read published settings, content and themes", async () => {
  await as("anon");
  const s = await rows("select * from store_settings");
  const c = await rows("select * from website_content");
  const t = await rows("select * from theme_settings");
  assert(s.length === 1 && c.length === 9 && t.length === 7, `${s.length}/${c.length}/${t.length}`);
});

console.log("\nCustomers");
await check("new auth user gets a customer profile", async () => {
  const [p] = await rows<{ role: string; full_name: string }>(`select role, full_name from profiles where id = '${CUSTOMER}'`);
  assert(p.role === "customer" && p.full_name === "Ada Customer", JSON.stringify(p));
});
await check("customer cannot make themselves admin", async () => {
  await as("authenticated", CUSTOMER);
  await expectError(`update profiles set role = 'admin' where id = '${CUSTOMER}'`, /Only an administrator/);
});
await check("customer can edit their own name but not someone else's profile", async () => {
  await as("authenticated", CUSTOMER);
  await db.query(`update profiles set full_name = 'Ada C.' where id = '${CUSTOMER}'`);
  const r = await db.query(`update profiles set full_name = 'Hacked' where id = '${OTHER}'`);
  assert(r.affectedRows === 0, "updated another profile");
  const mine = await rows(`select * from profiles`);
  assert(mine.length === 1, `sees ${mine.length} profiles`);
});
await check("customer manages only their own addresses and wishlist", async () => {
  await as("authenticated", CUSTOMER);
  await db.query(`insert into addresses (user_id, full_name, phone, address_line, city, state) values ('${CUSTOMER}', 'Ada', '080', '1 Road', 'Lekki', 'Lagos')`);
  await expectError(`insert into addresses (user_id, full_name, phone, address_line, city, state) values ('${OTHER}', 'X', '080', '1', 'a', 'b')`, /row-level security/);
  await db.query(`insert into wishlist (user_id, product_id) select '${CUSTOMER}', id from products limit 2`);
  await as("authenticated", OTHER);
  const r = await rows("select * from wishlist");
  assert(r.length === 0, "other user sees wishlist");
});
await check("customer reviews are forced to pending, non-sample, unverified", async () => {
  await as("authenticated", CUSTOMER);
  await db.query(`insert into reviews (product_id, user_id, author_name, rating, body, status, is_sample, verified_purchase)
                  select id, '${CUSTOMER}', 'Ada', 5, 'Great', 'approved', true, true from products limit 1`);
  const [r] = await rows<{ status: string; is_sample: boolean; verified_purchase: boolean }>(`select status, is_sample, verified_purchase from reviews where user_id = '${CUSTOMER}'`);
  assert(r.status === "pending" && !r.is_sample && !r.verified_purchase, JSON.stringify(r));
});
await check("customer cannot create orders or call payment functions directly", async () => {
  await as("authenticated", CUSTOMER);
  await expectError(`insert into orders (idempotency_key, email, phone, full_name, address_line, city, state, subtotal, total, payment_reference) values ('k','e','p','n','a','c','s',1,1,'r')`, /row-level security/);
  await expectError(`select * from mark_order_paid('SAMPLE-1001', 1)`, /permission denied/);
  await expectError(`select * from create_order('{}'::jsonb, '[]'::jsonb)`, /permission denied/);
});

console.log("\nOrders and payments (service role)");
let reference = "";
let orderId = "";
await check("create_order is atomic and idempotent", async () => {
  await as("service_role");
  const [v] = await rows<{ id: string; stock: number; price: string }>(`select v.id, v.stock, v.price from product_variants v join products p on p.id = v.product_id where p.slug = 'zainab-burmese-deep-curl' and v.length_inches = 22`);
  reference = `LL-TEST-${Date.now()}`;
  const order = { idempotency_key: "idem-1", user_id: CUSTOMER, email: "ada@example.com", phone: "080", full_name: "Ada", address_line: "1 Road", city: "Lekki", state: "Lagos",
    subtotal: 640000, discount_total: 0, shipping_fee: 0, total: 640000, payment_reference: reference };
  const items = [{ product_id: null, variant_id: v.id, product_name: "Zainab", variant_name: '22"', unit_price: 320000, quantity: 2, line_total: 640000 }];
  const [a] = await rows<{ id: string; order_number: string }>("select id, order_number from create_order($1::jsonb, $2::jsonb)", [JSON.stringify(order), JSON.stringify(items)]);
  const [b] = await rows<{ id: string }>("select id from create_order($1::jsonb, $2::jsonb)", [JSON.stringify(order), JSON.stringify(items)]);
  assert(a.id === b.id, "second call created a new order");
  const [n] = await rows<{ n: number }>("select count(*)::int n from orders where idempotency_key = 'idem-1'");
  assert(n.n === 1, `${n.n} orders`);
  assert(/^LL-\d+$/.test(a.order_number), a.order_number);
  orderId = a.id;
});
await check("inconsistent totals are rejected", async () => {
  await as("service_role");
  const bad = { idempotency_key: "idem-bad", email: "e", phone: "p", full_name: "n", address_line: "a", city: "c", state: "s", subtotal: 100, discount_total: 0, shipping_fee: 0, total: 50, payment_reference: "BAD-1" };
  await expectError("select * from create_order($1::jsonb, $2::jsonb)", /orders_total_consistent/, [JSON.stringify(bad), JSON.stringify([{ product_name: "x", unit_price: 100, quantity: 1, line_total: 100 }])]);
});
await check("customer can read their own order but another customer cannot", async () => {
  await as("authenticated", CUSTOMER);
  assert((await rows(`select * from orders where id = '${orderId}'`)).length === 1, "owner can't see order");
  assert((await rows(`select * from order_items where order_id = '${orderId}'`)).length === 1, "owner can't see items");
  await as("authenticated", OTHER);
  assert((await rows(`select * from orders where id = '${orderId}'`)).length === 0, "other customer sees order");
});
await check("wrong payment amount is refused", async () => {
  await as("service_role");
  await expectError("select * from mark_order_paid($1, $2)", /AMOUNT_MISMATCH/, [reference, 1000]);
});
await check("verified payment is applied exactly once (stock, payment row, status)", async () => {
  await as("service_role");
  const stockBefore = (await rows<{ stock: number }>(`select v.stock from product_variants v join order_items i on i.variant_id = v.id where i.order_id = '${orderId}'`))[0].stock;
  const [first] = await rows<{ already_processed: boolean }>("select * from mark_order_paid($1, $2, 'card')", [reference, 640000]);
  const [second] = await rows<{ already_processed: boolean }>("select * from mark_order_paid($1, $2, 'card')", [reference, 640000]);
  assert(!first.already_processed && second.already_processed, "idempotency flags wrong");
  const stockAfter = (await rows<{ stock: number }>(`select v.stock from product_variants v join order_items i on i.variant_id = v.id where i.order_id = '${orderId}'`))[0].stock;
  assert(stockAfter === stockBefore - 2, `stock ${stockBefore} -> ${stockAfter}`);
  const pays = await rows(`select * from payments where reference = '${reference}'`);
  assert(pays.length === 1, `${pays.length} payments`);
  const [o] = await rows<{ payment_status: string; fulfilment_status: string }>(`select payment_status, fulfilment_status from orders where id = '${orderId}'`);
  assert(o.payment_status === "paid" && o.fulfilment_status === "pending", JSON.stringify(o));
});
await check("discount code usage is counted on payment", async () => {
  await as("service_role");
  const order = { idempotency_key: "idem-2", email: "e@x.com", phone: "080", full_name: "N", address_line: "a", city: "Ikeja", state: "Lagos",
    subtotal: 8500, discount_total: 850, shipping_fee: 5000, total: 12650, discount_code: "WELCOME10", payment_reference: "LL-TEST-2" };
  const [p] = await rows<{ id: string }>("select id from products where slug = 'wide-tooth-wooden-comb'");
  await db.query("select * from create_order($1::jsonb, $2::jsonb)", [JSON.stringify(order), JSON.stringify([{ product_id: p.id, product_name: "Comb", unit_price: 8500, quantity: 1, line_total: 8500 }])]);
  await db.query("select * from mark_order_paid('LL-TEST-2', 12650)");
  const [c] = await rows<{ used_count: number }>("select used_count from discount_codes where code = 'WELCOME10'");
  assert(c.used_count === 1, `used_count ${c.used_count}`);
});
await check("failed payment never downgrades a paid order", async () => {
  await as("service_role");
  await db.query("select mark_order_payment_failed($1, 'failed')", [reference]);
  const [o] = await rows<{ payment_status: string }>(`select payment_status from orders where id = '${orderId}'`);
  assert(o.payment_status === "paid", o.payment_status);
});

console.log("\nAdmins");
await check("admin sees every order and profile", async () => {
  await as("authenticated", ADMIN);
  const [o] = await rows<{ n: number }>("select count(*)::int n from orders");
  const [p] = await rows<{ n: number }>("select count(*)::int n from profiles");
  assert(o.n >= 14 && p.n === 3, `${o.n} orders, ${p.n} profiles`);
});
await check("admin can manage catalogue, settings, drafts and schedules", async () => {
  await as("authenticated", ADMIN);
  await db.query("insert into categories (name, slug) values ('Test', 'test-cat')");
  await db.query("update store_settings set branding = branding || '{\"primary\":\"#000000\"}'::jsonb where id = 1");
  await db.query(`insert into drafts (scope, key, data) values ('theme', 'light', '{}')`);
  await db.query(`insert into scheduled_themes (name, theme_key, starts_at, ends_at) values ('t', 'dark', now(), now() + interval '1 day')`);
  await db.query(`update orders set fulfilment_status = 'processing' where id = '${orderId}'`);
  const r = await rows("select * from discount_codes");
  assert(r.length === 4, `${r.length} codes`);
});
await check("admin can promote another user; customers can't read drafts", async () => {
  await as("authenticated", ADMIN);
  await db.query(`update profiles set role = 'customer' where id = '${OTHER}'`);
  await as("authenticated", CUSTOMER);
  assert((await rows("select * from drafts")).length === 0, "customer sees drafts");
});
await check("only admins can upload to the media bucket", async () => {
  await as("authenticated", CUSTOMER);
  await expectError("insert into storage.objects (bucket_id, name) values ('media', 'x.jpg')", /row-level security/);
  await as("authenticated", ADMIN);
  await db.query("insert into storage.objects (bucket_id, name) values ('media', 'x.jpg')");
  await as("anon");
  assert((await rows("select * from storage.objects where bucket_id = 'media'")).length === 1, "public can't read media");
});
await check("sale price must be below regular price", async () => {
  await expectError("update products set sale_price = price + 1 where slug = 'tolu-copper-bounce'", /products_sale_below_price/);
});
await check("schedule end must be after start", async () => {
  await expectError(`insert into scheduled_themes (name, theme_key, starts_at, ends_at) values ('bad', 'eid', now(), now() - interval '1 hour')`, /scheduled_window/);
});

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) process.exit(1);
