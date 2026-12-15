import "server-only";
import { serviceDb } from "../db";
import { normaliseOrder } from "../data/orders";
import { STORE_TIMEZONE } from "../nigeria";
import type { Order, OrderItem, Product, ProductVariant } from "../types";

const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: STORE_TIMEZONE }); // YYYY-MM-DD in Lagos

export async function dashboardMetrics(now = new Date()) {
  const db = serviceDb();
  const since = new Date(now.getTime() - 60 * 86400000).toISOString();
  const [ordersRes, productsRes, variantsRes] = await Promise.all([
    db.select<Order>("orders", { filters: [{ col: "created_at", op: "gte", value: since }], order: [{ col: "created_at", ascending: false }] }),
    db.select<Product>("products", {}),
    db.select<ProductVariant>("product_variants", {}),
  ]);
  const orders = ordersRes.rows.map(normaliseOrder);
  const t30 = now.getTime() - 30 * 86400000;
  const paid = orders.filter((o) => o.payment_status === "paid");
  const cur = paid.filter((o) => Date.parse(o.paid_at ?? o.created_at) >= t30);
  const prev = paid.filter((o) => Date.parse(o.paid_at ?? o.created_at) < t30);
  const revenue = cur.reduce((s, o) => s + o.total, 0);
  const prevRevenue = prev.reduce((s, o) => s + o.total, 0);

  // Daily revenue for the last 30 days (Lagos dates), including empty days.
  const days: { date: string; label: string; revenue: number; orders: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    days.push({ date: dayKey(d), label: d.toLocaleDateString("en-NG", { timeZone: STORE_TIMEZONE, day: "numeric", month: "short" }), revenue: 0, orders: 0 });
  }
  for (const o of cur) {
    const k = dayKey(new Date(o.paid_at ?? o.created_at));
    const d = days.find((x) => x.date === k);
    if (d) { d.revenue += o.total; d.orders += 1; }
  }

  const toFulfil = orders.filter((o) => o.payment_status === "paid" && (o.fulfilment_status === "pending" || o.fulfilment_status === "processing"));

  const products = productsRes.rows;
  const variants = variantsRes.rows;
  const lowStock: { productId: string; name: string; variant: string | null; stock: number }[] = [];
  for (const p of products.filter((x) => x.is_published)) {
    const vs = variants.filter((v) => v.product_id === p.id && v.is_active);
    if (vs.length) {
      for (const v of vs) if (v.stock <= p.low_stock_threshold) lowStock.push({ productId: p.id, name: p.name, variant: v.name, stock: v.stock });
    } else if (p.stock <= p.low_stock_threshold) lowStock.push({ productId: p.id, name: p.name, variant: null, stock: p.stock });
  }
  lowStock.sort((a, b) => a.stock - b.stock);

  // Best sellers by units in paid orders over 30 days.
  const curIds = cur.map((o) => o.id);
  let top: { name: string; units: number; revenue: number }[] = [];
  if (curIds.length) {
    const items = await db.select<OrderItem>("order_items", { filters: [{ col: "order_id", op: "in", value: curIds }] });
    const map = new Map<string, { name: string; units: number; revenue: number }>();
    for (const i of items.rows) {
      const k = i.product_id ?? i.product_name;
      const e = map.get(k) ?? { name: i.product_name, units: 0, revenue: 0 };
      e.units += i.quantity;
      e.revenue += Number(i.line_total);
      map.set(k, e);
    }
    top = [...map.values()].sort((a, b) => b.units - a.units).slice(0, 5);
  }

  return {
    revenue,
    revenueChange: prevRevenue > 0 ? (revenue - prevRevenue) / prevRevenue : null,
    paidOrders: cur.length,
    aov: cur.length ? revenue / cur.length : 0,
    toFulfil: toFulfil.length,
    awaitingPayment: orders.filter((o) => o.payment_status === "pending" && o.payment_provider === "paystack").length,
    days,
    recent: orders.slice(0, 8),
    lowStock: lowStock.slice(0, 8),
    lowStockCount: lowStock.length,
    top,
  };
}
