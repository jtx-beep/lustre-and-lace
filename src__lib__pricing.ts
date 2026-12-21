// Pure pricing rules shared by the storefront (display) and the server (checkout).
// The server always re-runs these against database prices; browser totals are never trusted.
import type { DeliveryMethod, DiscountCode, Product, ProductVariant, ShippingSettings, ShippingZone } from "./types.ts";

export const roundMoney = (n: number) => Math.round(n * 100) / 100;

export function saleWindowOpen(p: Pick<Product, "sale_starts_at" | "sale_ends_at">, now: Date): boolean {
  const t = now.getTime();
  if (p.sale_starts_at && Date.parse(p.sale_starts_at) > t) return false;
  if (p.sale_ends_at && Date.parse(p.sale_ends_at) <= t) return false;
  return true;
}

export interface PriceInfo {
  /** The regular (configured) price. */
  regular: number;
  /** What the customer pays today. */
  current: number;
  onSale: boolean;
  /** Whole-number percentage saved, rounded down so it is never overstated. 0 when not on sale. */
  savingsPercent: number;
  savingsAmount: number;
}

/**
 * Price for a product (and optional variant) at `now`. A sale only counts when a sale price exists,
 * is genuinely below the regular price and the product's sale window is open.
 */
export function priceFor(
  product: Pick<Product, "price" | "sale_price" | "sale_starts_at" | "sale_ends_at">,
  variant: Pick<ProductVariant, "price" | "sale_price"> | null,
  now: Date,
): PriceInfo {
  const regular = Number(variant?.price ?? product.price);
  const rawSale = variant?.price != null ? variant.sale_price : variant?.sale_price ?? product.sale_price;
  const sale = rawSale == null ? null : Number(rawSale);
  const onSale = sale != null && sale > 0 && sale < regular && saleWindowOpen(product, now);
  const current = onSale ? sale! : regular;
  const savingsAmount = onSale ? roundMoney(regular - current) : 0;
  const savingsPercent = onSale ? Math.floor(((regular - current) / regular) * 100) : 0;
  return { regular, current, onSale, savingsPercent, savingsAmount };
}

/** Lowest current price across a product's active variants (for "from ₦…" labels). */
export function fromPrice(
  product: Pick<Product, "price" | "sale_price" | "sale_starts_at" | "sale_ends_at">,
  variants: Pick<ProductVariant, "price" | "sale_price" | "is_active">[],
  now: Date,
): PriceInfo & { hasRange: boolean } {
  const active = variants.filter((v) => v.is_active);
  if (active.length === 0) return { ...priceFor(product, null, now), hasRange: false };
  const infos = active.map((v) => priceFor(product, v, now));
  const min = infos.reduce((a, b) => (b.current < a.current ? b : a));
  const hasRange = infos.some((i) => i.current !== min.current);
  return { ...min, hasRange };
}

export function formatNaira(n: number): string {
  const whole = Number.isInteger(n);
  return "₦" + n.toLocaleString("en-NG", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
}

// ---------------------------------------------------------------------------
// Discount codes
// ---------------------------------------------------------------------------
export interface QuoteLine {
  productId: string;
  variantId: string | null;
  quantity: number;
  unitPrice: number;
}

export type DiscountResult =
  | { ok: true; amount: number; code: string; label: string }
  | { ok: false; reason: string };

export function evaluateDiscount(code: DiscountCode | null, lines: QuoteLine[], subtotal: number, now: Date): DiscountResult {
  if (!code || !code.is_active) return { ok: false, reason: "This code isn’t valid." };
  const t = now.getTime();
  if (code.starts_at && Date.parse(code.starts_at) > t) return { ok: false, reason: "This code isn’t active yet." };
  if (code.expires_at && Date.parse(code.expires_at) <= t) return { ok: false, reason: "This code has expired." };
  if (code.usage_limit != null && code.used_count >= code.usage_limit) return { ok: false, reason: "This code has reached its usage limit." };
  if (subtotal < Number(code.min_subtotal)) {
    return { ok: false, reason: `Spend at least ${formatNaira(Number(code.min_subtotal))} to use this code.` };
  }
  const eligible =
    code.applies_to === "products"
      ? lines.filter((l) => code.product_ids.includes(l.productId))
      : lines;
  const eligibleSubtotal = roundMoney(eligible.reduce((s, l) => s + l.unitPrice * l.quantity, 0));
  if (eligibleSubtotal <= 0) return { ok: false, reason: "This code doesn’t apply to the items in your bag." };
  const raw = code.type === "percentage" ? (eligibleSubtotal * Number(code.value)) / 100 : Number(code.value);
  const amount = roundMoney(Math.min(raw, eligibleSubtotal));
  const label = code.type === "percentage" ? `${Number(code.value)}% off` : `${formatNaira(Number(code.value))} off`;
  return { ok: true, amount, code: code.code, label };
}

// ---------------------------------------------------------------------------
// Shipping
// ---------------------------------------------------------------------------
export type ShippingResult =
  | { ok: true; fee: number; eta: string; freeShippingApplied: boolean; zoneName: string | null }
  | { ok: false; reason: string };

const norm = (s: string) => s.trim().toLowerCase();

export function shippingQuote(args: {
  state: string;
  city: string;
  method: DeliveryMethod;
  /** Subtotal after discounts, used for the free-shipping threshold. */
  amount: number;
  zones: ShippingZone[];
  settings: ShippingSettings;
}): ShippingResult {
  const { state, city, method, amount, zones, settings } = args;
  if (method === "pickup") {
    if (!settings.pickup.enabled) return { ok: false, reason: "Store pickup isn’t available right now." };
    return { ok: true, fee: 0, eta: settings.pickup.eta, freeShippingApplied: false, zoneName: "Pickup" };
  }
  if (!state) return { ok: false, reason: "Choose a state to see delivery options." };

  const zone = zones
    .filter((z) => z.is_active)
    .sort((a, b) => a.sort_order - b.sort_order)
    .find((z) => z.states.some((s) => norm(s) === norm(state)));

  let fee: number;
  let eta: string;
  if (zone) {
    const cityFee = city ? zone.city_fees.find((c) => norm(c.city) === norm(city)) : undefined;
    fee = Number(cityFee ? cityFee.fee : zone.base_fee);
    eta = zone.eta_min_days === zone.eta_max_days ? `${zone.eta_max_days} working day${zone.eta_max_days === 1 ? "" : "s"}` : `${zone.eta_min_days}–${zone.eta_max_days} working days`;
  } else if (settings.fallback_fee != null) {
    fee = Number(settings.fallback_fee);
    eta = settings.fallback_eta;
  } else {
    return { ok: false, reason: `We don’t deliver to ${state} yet. Choose store pickup or contact us on WhatsApp.` };
  }

  const freeShippingApplied = settings.free_shipping_threshold != null && amount >= Number(settings.free_shipping_threshold);
  if (freeShippingApplied) fee = 0;

  if (method === "express") {
    const ex = settings.express;
    if (!ex.enabled) return { ok: false, reason: "Express delivery isn’t available right now." };
    if (ex.states.length && !ex.states.some((s) => norm(s) === norm(state))) {
      return { ok: false, reason: `Express delivery isn’t available in ${state}.` };
    }
    fee += Number(ex.extra_fee);
    eta = ex.eta;
  }
  return { ok: true, fee: roundMoney(fee), eta, freeShippingApplied, zoneName: zone?.name ?? null };
}

export function orderTotals(subtotal: number, discount: number, shipping: number) {
  const s = roundMoney(subtotal);
  const d = roundMoney(Math.min(discount, s));
  const f = roundMoney(shipping);
  return { subtotal: s, discount: d, shipping: f, total: roundMoney(s - d + f) };
}
