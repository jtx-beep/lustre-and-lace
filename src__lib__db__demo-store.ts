import "server-only";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { DbError, type Db, type Filter, type SelectOptions, type SimpleFilter } from "./types";
import * as seed from "../seed/data";
import { buildSampleOrders } from "../seed/orders";
import type { Order, OrderItem, Product, ProductVariant } from "../types";

/**
 * LOCAL DEMO STORE — used only when Supabase is not configured.
 * Data lives in a JSON file on this server (.demo-store/db.json locally, /tmp on Vercel), so it is
 * not shared between servers and resets on redeploy. It exists so the storefront and admin can be
 * explored before Supabase keys are added; it is never used once Supabase is configured.
 */

type Row = Record<string, unknown>;
type Tables = Record<string, Row[]>;

const DIR = process.env.VERCEL ? "/tmp/lustre-demo-store" : path.join(process.cwd(), ".demo-store");
const FILE = path.join(DIR, "db.json");
const VERSION = 4;

const UNIQUE: Record<string, string[][]> = {
  categories: [["slug"]],
  products: [["slug"], ["sku"]],
  product_variants: [["sku"]],
  wishlist: [["user_id", "product_id"]],
  newsletter_subscribers: [["email"]],
  discount_codes: [["code"]],
  orders: [["idempotency_key"], ["payment_reference"], ["order_number"]],
  payments: [["reference"]],
  profiles: [["id"]],
  demo_users: [["email"]],
  theme_settings: [["key"]],
  website_content: [["key"]],
  drafts: [["scope", "key"]],
  store_settings: [["id"]],
};

/** Child rows removed (or detached) when a parent row is deleted, mirroring the SQL foreign keys. */
const CASCADE: Record<string, Array<{ table: string; col: string; mode: "delete" | "null" }>> = {
  products: [
    { table: "product_images", col: "product_id", mode: "delete" },
    { table: "product_variants", col: "product_id", mode: "delete" },
    { table: "wishlist", col: "product_id", mode: "delete" },
    { table: "reviews", col: "product_id", mode: "delete" },
    { table: "order_items", col: "product_id", mode: "null" },
  ],
  product_variants: [{ table: "order_items", col: "variant_id", mode: "null" }],
  categories: [{ table: "products", col: "category_id", mode: "null" }],
  orders: [
    { table: "order_items", col: "order_id", mode: "delete" },
    { table: "payments", col: "order_id", mode: "delete" },
  ],
  profiles: [
    { table: "addresses", col: "user_id", mode: "delete" },
    { table: "wishlist", col: "user_id", mode: "delete" },
    { table: "orders", col: "user_id", mode: "null" },
  ],
};

function freshTables(): Tables {
  const now = new Date();
  const { orders, items } = buildSampleOrders(now);
  const payments = orders
    .filter((o) => o.payment_status === "paid")
    .map((o) => ({
      id: randomUUID(), order_id: o.id, provider: "demo", reference: o.payment_reference, amount: o.total, currency: "NGN",
      status: "success", channel: "sample", gateway_response: "Sample payment (demo data)", paid_at: o.paid_at, raw: null, created_at: o.created_at,
    }));
  const clone = <T>(v: T): T => structuredClone(v);
  return {
    categories: clone(seed.seedCategories) as unknown as Row[],
    products: clone(seed.seedProducts) as unknown as Row[],
    product_images: clone(seed.seedImages) as unknown as Row[],
    product_variants: clone(seed.seedVariants) as unknown as Row[],
    reviews: clone(seed.seedReviews) as unknown as Row[],
    shipping_zones: clone(seed.seedShippingZones) as unknown as Row[],
    discount_codes: clone(seed.seedDiscountCodes) as unknown as Row[],
    promo_banners: clone(seed.seedPromoBanners) as unknown as Row[],
    scheduled_themes: clone(seed.seedSchedules) as unknown as Row[],
    theme_settings: clone(seed.seedThemeSettings) as unknown as Row[],
    store_settings: [clone(seed.seedStoreSettings)] as unknown as Row[],
    website_content: clone(seed.seedContent) as unknown as Row[],
    orders: orders as unknown as Row[],
    order_items: items as unknown as Row[],
    payments,
    profiles: [],
    addresses: [],
    wishlist: [],
    newsletter_subscribers: [],
    drafts: [],
    demo_users: [],
  };
}

interface StoreState {
  tables: Tables;
  orderSeq: number;
}

const g = globalThis as unknown as { __lustreDemoStore?: StoreState };

function load(): StoreState {
  if (g.__lustreDemoStore) return g.__lustreDemoStore;
  let state: StoreState | null = null;
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, "utf8"));
    if (raw.version === VERSION) state = { tables: raw.tables, orderSeq: raw.orderSeq };
  } catch {
    /* first run */
  }
  if (!state) state = { tables: freshTables(), orderSeq: 1001 + seed.sampleOrders.length };
  g.__lustreDemoStore = state;
  persist();
  return state;
}

function persist() {
  const s = g.__lustreDemoStore;
  if (!s) return;
  try {
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify({ version: VERSION, orderSeq: s.orderSeq, tables: s.tables }));
  } catch {
    /* read-only filesystem: keep in memory only */
  }
}

export function resetDemoStore() {
  g.__lustreDemoStore = { tables: freshTables(), orderSeq: 1001 + seed.sampleOrders.length };
  persist();
}

function table(name: string): Row[] {
  const s = load();
  if (!s.tables[name]) s.tables[name] = [];
  return s.tables[name];
}

// ---------------------------------------------------------------------------
// Filtering
// ---------------------------------------------------------------------------
function likeToRegex(pattern: string): RegExp {
  const esc = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".");
  return new RegExp(`^${esc}$`, "is");
}
function cmp(a: unknown, b: unknown): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b));
}
function matchSimple(row: Row, { col, op, value }: SimpleFilter): boolean {
  const v = row[col];
  switch (op) {
    case "eq": return v === value || (v != null && value != null && String(v) === String(value));
    case "neq": return !(v === value || String(v) === String(value));
    case "in": return (value as unknown[]).some((x) => x === v || String(x) === String(v));
    case "gt": return v != null && cmp(v, value) > 0;
    case "gte": return v != null && cmp(v, value) >= 0;
    case "lt": return v != null && cmp(v, value) < 0;
    case "lte": return v != null && cmp(v, value) <= 0;
    case "ilike": return v != null && likeToRegex(String(value)).test(String(v));
    case "contains": return Array.isArray(v) && (value as unknown[]).every((x) => v.includes(x));
    case "overlaps": return Array.isArray(v) && (value as unknown[]).some((x) => v.includes(x));
    case "is": return value === null ? v == null : v === value;
  }
}
function matches(row: Row, filters: Filter[] = []): boolean {
  return filters.every((flt) => ("or" in flt ? flt.or.some((s) => matchSimple(row, s)) : matchSimple(row, flt)));
}

function checkUnique(name: string, candidate: Row, ignore?: Row) {
  for (const cols of UNIQUE[name] ?? []) {
    if (cols.some((c) => candidate[c] == null)) continue;
    const clash = table(name).find(
      (r) => r !== ignore && cols.every((c) => String(r[c]).toLowerCase() === String(candidate[c]).toLowerCase()),
    );
    if (clash) throw new DbError(`duplicate key value violates unique constraint (${name}.${cols.join(",")})`, "23505");
  }
}

function withDefaults(name: string, row: Row): Row {
  const now = new Date().toISOString();
  const out: Row = { ...row };
  if (out.id == null && name !== "theme_settings" && name !== "website_content" && name !== "drafts" && name !== "store_settings") out.id = randomUUID();
  if (out.created_at == null && name !== "drafts" && name !== "theme_settings" && name !== "website_content") out.created_at = now;
  if (["profiles", "categories", "products", "product_variants", "discount_codes", "promo_banners", "orders", "store_settings",
       "website_content", "theme_settings", "scheduled_themes", "shipping_zones", "drafts"].includes(name)) {
    out.updated_at = now;
  }
  return out;
}

const clone = <T>(v: T): T => structuredClone(v);

// ---------------------------------------------------------------------------
// RPCs (mirror supabase/migrations/0003_functions.sql)
// ---------------------------------------------------------------------------
function rpcCreateOrder(args: { p_order: Row; p_items: Row[] }): Order {
  const s = load();
  const orders = table("orders");
  const existing = orders.find((o) => o.idempotency_key === args.p_order.idempotency_key);
  if (existing) return clone(existing) as unknown as Order;
  if (!Array.isArray(args.p_items) || args.p_items.length === 0) throw new DbError("ORDER_HAS_NO_ITEMS");
  const o = args.p_order;
  const total = Number(o.total), subtotal = Number(o.subtotal), discount = Number(o.discount_total ?? 0), shipping = Number(o.shipping_fee ?? 0);
  if (Math.round((subtotal - discount + shipping) * 100) !== Math.round(total * 100)) throw new DbError("orders_total_consistent", "23514");
  const order = withDefaults("orders", {
    order_number: `LL-${s.orderSeq++}`, user_id: o.user_id || null, idempotency_key: o.idempotency_key, email: o.email, phone: o.phone,
    full_name: o.full_name, address_line: o.address_line, city: o.city, state: o.state, delivery_instructions: o.delivery_instructions || null,
    delivery_method: o.delivery_method ?? "standard", delivery_eta: o.delivery_eta ?? null, currency: "NGN", subtotal, discount_total: discount,
    shipping_fee: shipping, total, discount_code: o.discount_code || null, payment_status: "pending", fulfilment_status: "pending",
    payment_reference: o.payment_reference, payment_provider: o.payment_provider ?? "paystack", tracking_number: null, carrier: null,
    admin_notes: null, paid_at: null, shipped_at: null, delivered_at: null, cancelled_at: null,
  });
  checkUnique("orders", order);
  orders.push(order);
  for (const it of args.p_items) {
    table("order_items").push(withDefaults("order_items", {
      order_id: order.id, product_id: it.product_id || null, variant_id: it.variant_id || null, product_name: it.product_name,
      variant_name: it.variant_name || null, image_url: it.image_url || null, unit_price: Number(it.unit_price), quantity: Number(it.quantity),
      line_total: Number(it.line_total),
    }));
  }
  persist();
  return clone(order) as unknown as Order;
}

function rpcMarkPaid(args: { p_reference: string; p_amount: number; p_channel?: string; p_paid_at?: string; p_raw?: unknown; p_provider?: string }) {
  const order = table("orders").find((o) => o.payment_reference === args.p_reference) as unknown as Order | undefined;
  if (!order) throw new DbError("ORDER_NOT_FOUND");
  if (order.payment_status === "paid") return [{ order_id: order.id, already_processed: true, stock_shortfall: false }];
  if (Math.round(Number(args.p_amount) * 100) !== Math.round(Number(order.total) * 100)) {
    throw new DbError(`AMOUNT_MISMATCH: expected ${order.total}, got ${args.p_amount}`);
  }
  if (!table("payments").some((p) => p.reference === args.p_reference)) {
    table("payments").push(withDefaults("payments", {
      order_id: order.id, provider: args.p_provider ?? "paystack", reference: args.p_reference, amount: Number(args.p_amount), currency: "NGN",
      status: "success", channel: args.p_channel ?? null, gateway_response: null, paid_at: args.p_paid_at ?? new Date().toISOString(), raw: args.p_raw ?? null,
    }));
  }
  const row = order as unknown as Row;
  row.payment_status = "paid";
  row.paid_at = args.p_paid_at ?? new Date().toISOString();
  row.updated_at = new Date().toISOString();
  let shortfall = false;
  for (const it of table("order_items").filter((i) => i.order_id === order.id) as unknown as OrderItem[]) {
    const target = it.variant_id
      ? (table("product_variants").find((v) => v.id === it.variant_id) as unknown as ProductVariant | undefined)
      : it.product_id
        ? (table("products").find((p) => p.id === it.product_id) as unknown as Product | undefined)
        : undefined;
    if (!target) continue;
    if (target.stock >= it.quantity) target.stock -= it.quantity;
    else {
      shortfall = true;
      target.stock = 0;
    }
  }
  if (order.discount_code) {
    const code = table("discount_codes").find((c) => c.code === order.discount_code);
    if (code) code.used_count = Number(code.used_count) + 1;
  }
  if (shortfall) row.admin_notes = `${row.admin_notes ?? ""} Stock ran short when this payment arrived; check availability before shipping.`.trim();
  persist();
  return [{ order_id: order.id, already_processed: false, stock_shortfall: shortfall }];
}

function rpcMarkFailed(args: { p_reference: string }) {
  const order = table("orders").find((o) => o.payment_reference === args.p_reference);
  if (order && (order.payment_status === "unpaid" || order.payment_status === "pending")) {
    order.payment_status = "failed";
    order.updated_at = new Date().toISOString();
    persist();
  }
  return null;
}

function rpcRestock(args: { p_order_id: string }) {
  for (const it of table("order_items").filter((i) => i.order_id === args.p_order_id) as unknown as OrderItem[]) {
    const target = it.variant_id
      ? table("product_variants").find((v) => v.id === it.variant_id)
      : table("products").find((p) => p.id === it.product_id);
    if (target) target.stock = Number(target.stock) + it.quantity;
  }
  persist();
  return null;
}

// ---------------------------------------------------------------------------
export const demoDb: Db = {
  kind: "demo",
  async select<T>(name: string, opts: SelectOptions = {}) {
    let rows = table(name).filter((r) => matches(r, opts.filters));
    const count = opts.count ? rows.length : null;
    if (opts.order?.length) {
      rows = [...rows].sort((a, b) => {
        for (const o of opts.order!) {
          const av = a[o.col], bv = b[o.col];
          if (av == null && bv == null) continue;
          if (av == null) return 1;
          if (bv == null) return -1;
          const c = cmp(av, bv);
          if (c !== 0) return o.ascending === false ? -c : c;
        }
        return 0;
      });
    }
    if (opts.limit != null) rows = rows.slice(opts.offset ?? 0, (opts.offset ?? 0) + opts.limit);
    return { rows: clone(rows) as T[], count };
  },
  async first<T>(name: string, filters: Filter[], opts = {}) {
    const { rows } = await demoDb.select<T>(name, { ...opts, filters, limit: 1 });
    return rows[0] ?? null;
  },
  async insert<T>(name: string, input: object | object[]) {
    const list = (Array.isArray(input) ? input : [input]).map((r) => withDefaults(name, r as Row));
    for (const r of list) checkUnique(name, r);
    table(name).push(...list);
    persist();
    return clone(list) as T[];
  },
  async update<T>(name: string, filters: Filter[], patch: object) {
    const hits = table(name).filter((r) => matches(r, filters));
    for (const r of hits) {
      const next = { ...r, ...patch } as Row;
      checkUnique(name, next, r);
      Object.assign(r, patch);
      if ("updated_at" in r) r.updated_at = new Date().toISOString();
    }
    persist();
    return clone(hits) as T[];
  },
  async upsert<T>(name: string, input: object | object[], onConflict: string) {
    const cols = onConflict.split(",").map((c) => c.trim());
    const out: Row[] = [];
    for (const raw of Array.isArray(input) ? input : [input]) {
      const r = raw as Row;
      const hit = table(name).find((x) => cols.every((c) => String(x[c]) === String(r[c])));
      if (hit) {
        Object.assign(hit, r);
        if ("updated_at" in hit) hit.updated_at = new Date().toISOString();
        out.push(hit);
      } else {
        const row = withDefaults(name, r);
        checkUnique(name, row);
        table(name).push(row);
        out.push(row);
      }
    }
    persist();
    return clone(out) as T[];
  },
  async remove(name: string, filters: Filter[]) {
    if (!filters.length) throw new DbError("Refusing to delete without a filter");
    const rows = table(name);
    const doomed = rows.filter((r) => matches(r, filters));
    for (const d of doomed) {
      for (const c of CASCADE[name] ?? []) {
        const child = table(c.table);
        if (c.mode === "delete") {
          for (let i = child.length - 1; i >= 0; i--) if (child[i][c.col] === d.id) child.splice(i, 1);
        } else {
          for (const ch of child) if (ch[c.col] === d.id) ch[c.col] = null;
        }
      }
    }
    load().tables[name] = rows.filter((r) => !doomed.includes(r));
    persist();
  },
  async rpc<T>(fn: string, args: Record<string, unknown>) {
    switch (fn) {
      case "create_order": return rpcCreateOrder(args as never) as T;
      case "mark_order_paid": return rpcMarkPaid(args as never) as T;
      case "mark_order_payment_failed": return rpcMarkFailed(args as never) as T;
      case "restock_order": return rpcRestock(args as never) as T;
      default: throw new DbError(`Unknown function ${fn}`);
    }
  },
};
