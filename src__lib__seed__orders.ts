import type { Order, OrderItem } from "../types.ts";
import { priceFor, shippingQuote, orderTotals } from "../pricing.ts";
import { sampleOrders, seedProducts, seedVariants, seedImages, seedShippingZones } from "./data.ts";
import { DEFAULT_SHIPPING } from "../settings-defaults.ts";

/** Build the sample dashboard orders relative to `now` (so the 30-day chart always has data). */
export function buildSampleOrders(now: Date): { orders: Order[]; items: OrderItem[] } {
  const orders: Order[] = [];
  const items: OrderItem[] = [];
  sampleOrders.forEach((s, i) => {
    const created = new Date(now.getTime() - s.daysAgo * 86400000 - (i % 5) * 3600000);
    const orderId = `00000000-0000-4000-8000-0010${String(i + 1).padStart(8, "0")}`;
    let subtotal = 0;
    s.items.forEach(([slug, vIdx, qty], j) => {
      const product = seedProducts.find((p) => p.slug === slug)!;
      const variants = seedVariants.filter((v) => v.product_id === product.id);
      const variant = vIdx >= 0 ? variants[vIdx] ?? null : null;
      const unit = priceFor(product, variant, created).current;
      subtotal += unit * qty;
      items.push({
        id: `00000000-0000-4000-8000-0011${String((i + 1) * 10 + j).padStart(8, "0")}`,
        order_id: orderId, product_id: product.id, variant_id: variant?.id ?? null, product_name: product.name,
        variant_name: variant?.name ?? null, image_url: seedImages.find((im) => im.product_id === product.id)?.url ?? null,
        unit_price: unit, quantity: qty, line_total: unit * qty,
      });
    });
    const ship = shippingQuote({ state: s.state, city: s.city, method: "standard", amount: subtotal, zones: seedShippingZones, settings: DEFAULT_SHIPPING });
    const fee = ship.ok ? ship.fee : 0;
    const t = orderTotals(subtotal, 0, fee);
    const paid = s.payment === "paid";
    orders.push({
      id: orderId, order_number: `LL-${1001 + i}`, user_id: null, idempotency_key: `sample-${i + 1}`, email: s.email, phone: s.phone,
      full_name: s.name, address_line: `${10 + i} Sample Street`, city: s.city, state: s.state, delivery_instructions: null,
      delivery_method: "standard", delivery_eta: ship.ok ? ship.eta : null, currency: "NGN", subtotal: t.subtotal, discount_total: 0,
      shipping_fee: t.shipping, total: t.total, discount_code: null, payment_status: s.payment, fulfilment_status: s.fulfilment,
      payment_reference: `SAMPLE-${1001 + i}`, payment_provider: "demo",
      tracking_number: s.fulfilment === "shipped" || s.fulfilment === "delivered" ? `GIG${700100 + i}` : null,
      carrier: s.fulfilment === "shipped" || s.fulfilment === "delivered" ? "GIG Logistics" : null,
      admin_notes: "Sample order (demo data).", paid_at: paid ? created.toISOString() : null,
      shipped_at: s.fulfilment === "shipped" || s.fulfilment === "delivered" ? new Date(created.getTime() + 86400000).toISOString() : null,
      delivered_at: s.fulfilment === "delivered" ? new Date(created.getTime() + 3 * 86400000).toISOString() : null,
      cancelled_at: s.fulfilment === "cancelled" ? created.toISOString() : null,
      created_at: created.toISOString(), updated_at: created.toISOString(),
    });
  });
  return { orders, items };
}
