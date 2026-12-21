import "server-only";
import { z } from "zod";
import { serviceDb, f } from "./db";
import { listPublishedProducts } from "./data/catalog";
import { getShippingZones, getStoreSettings } from "./data/settings";
import { evaluateDiscount, orderTotals, priceFor, roundMoney, shippingQuote, type QuoteLine } from "./pricing";
import type { DeliveryMethod, DiscountCode } from "./types";

export const MAX_QTY = 10;

export const CartLineSchema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid().nullable(),
  quantity: z.number().int().min(1).max(MAX_QTY),
});

export const QuoteInputSchema = z.object({
  lines: z.array(CartLineSchema).max(30),
  code: z.string().trim().max(40).nullable().optional(),
  state: z.string().max(60).optional(),
  city: z.string().max(80).optional(),
  method: z.enum(["standard", "express", "pickup"]).optional(),
});
export type QuoteInput = z.infer<typeof QuoteInputSchema>;

export interface QuotedLine {
  productId: string;
  variantId: string | null;
  slug: string;
  name: string;
  variantName: string | null;
  image: string | null;
  quantity: number;
  unitPrice: number;
  regularPrice: number;
  onSale: boolean;
  lineTotal: number;
  stock: number;
  /** Set when the line can't be bought as requested. */
  issue: string | null;
}

export interface DeliveryOption {
  method: DeliveryMethod;
  label: string;
  available: boolean;
  fee: number | null;
  eta: string | null;
  note: string | null;
}

export interface Quote {
  lines: QuotedLine[];
  /** Lines from the browser that no longer exist (deleted or unpublished products). */
  removed: number;
  subtotal: number;
  discount: { code: string; amount: number; label: string } | null;
  discountError: string | null;
  delivery: DeliveryOption[];
  shipping: { method: DeliveryMethod; fee: number; eta: string; freeShippingApplied: boolean } | null;
  shippingError: string | null;
  totals: { subtotal: number; discount: number; shipping: number; total: number };
  freeShippingThreshold: number | null;
  problems: string[];
}

export async function findDiscountCode(code: string): Promise<DiscountCode | null> {
  // discount_codes are admin-only under RLS; the server looks them up with the service role.
  // Codes are stored upper-case (the admin form enforces it) and matched exactly: never a pattern match,
  // or "%" would find any code.
  const normalised = code.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{2,40}$/.test(normalised)) return null;
  const c = await serviceDb().first<DiscountCode>("discount_codes", [f.eq("code", normalised)]);
  return c ? { ...c, value: Number(c.value), min_subtotal: Number(c.min_subtotal) } : null;
}

/**
 * Price a cart from the database. The browser only sends product ids, variant ids and quantities;
 * every amount here comes from current database prices, so tampered totals have no effect.
 */
export async function quoteCart(input: QuoteInput, now = new Date()): Promise<Quote> {
  const [products, zones, settings] = await Promise.all([listPublishedProducts(), getShippingZones(), getStoreSettings()]);
  const lines: QuotedLine[] = [];
  let removed = 0;
  const seen = new Set<string>();

  for (const l of input.lines) {
    const key = `${l.productId}:${l.variantId ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const p = products.find((x) => x.id === l.productId);
    if (!p) { removed++; continue; }
    const v = l.variantId ? p.variants.find((x) => x.id === l.variantId) ?? null : null;
    if (l.variantId && !v) { removed++; continue; }
    if (!l.variantId && p.variants.length) { removed++; continue; }
    const price = priceFor(p, v, now);
    const stock = v ? v.stock : p.stock;
    const quantity = Math.min(l.quantity, MAX_QTY);
    lines.push({
      productId: p.id,
      variantId: v?.id ?? null,
      slug: p.slug,
      name: p.name,
      variantName: v?.name ?? null,
      image: p.images[0]?.url ?? null,
      quantity,
      unitPrice: price.current,
      regularPrice: price.regular,
      onSale: price.onSale,
      lineTotal: roundMoney(price.current * quantity),
      stock,
      issue: stock <= 0 ? "Sold out" : stock < quantity ? `Only ${stock} available` : null,
    });
  }

  const subtotal = roundMoney(lines.reduce((s, l) => s + l.lineTotal, 0));
  const qLines: QuoteLine[] = lines.map((l) => ({ productId: l.productId, variantId: l.variantId, quantity: l.quantity, unitPrice: l.unitPrice }));

  let discount: Quote["discount"] = null;
  let discountError: string | null = null;
  if (input.code) {
    const result = evaluateDiscount(await findDiscountCode(input.code), qLines, subtotal, now);
    if (result.ok) discount = { code: result.code, amount: result.amount, label: result.label };
    else discountError = result.reason;
  }
  const discountAmount = discount?.amount ?? 0;
  const afterDiscount = roundMoney(subtotal - discountAmount);

  const delivery: DeliveryOption[] = (["standard", "express", "pickup"] as DeliveryMethod[]).map((method) => {
    const label = method === "standard" ? "Standard delivery" : method === "express" ? settings.shipping.express.label : settings.shipping.pickup.label;
    if (method === "express" && !settings.shipping.express.enabled) return { method, label, available: false, fee: null, eta: null, note: null };
    if (method === "pickup" && !settings.shipping.pickup.enabled) return { method, label, available: false, fee: null, eta: null, note: null };
    if (method !== "pickup" && !input.state) return { method, label, available: true, fee: null, eta: null, note: "Choose a state" };
    const r = shippingQuote({ state: input.state ?? "", city: input.city ?? "", method, amount: afterDiscount, zones, settings: settings.shipping });
    return r.ok
      ? { method, label, available: true, fee: r.fee, eta: r.eta, note: method === "pickup" ? settings.shipping.pickup.address : r.freeShippingApplied ? "Free delivery applied" : null }
      : { method, label, available: false, fee: null, eta: null, note: r.reason };
  });

  let shipping: Quote["shipping"] = null;
  let shippingError: string | null = null;
  const method = input.method ?? "standard";
  if (input.state || method === "pickup") {
    const r = shippingQuote({ state: input.state ?? "", city: input.city ?? "", method, amount: afterDiscount, zones, settings: settings.shipping });
    if (r.ok) shipping = { method, fee: r.fee, eta: r.eta, freeShippingApplied: r.freeShippingApplied };
    else shippingError = r.reason;
  }

  const problems: string[] = [];
  if (!lines.length) problems.push("Your bag is empty.");
  for (const l of lines) if (l.issue) problems.push(`${l.name}${l.variantName ? ` (${l.variantName})` : ""}: ${l.issue.toLowerCase()}.`);

  return {
    lines,
    removed,
    subtotal,
    discount,
    discountError,
    delivery,
    shipping,
    shippingError,
    totals: orderTotals(subtotal, discountAmount, shipping?.fee ?? 0),
    freeShippingThreshold: settings.shipping.free_shipping_threshold,
    problems,
  };
}
