import "server-only";
import { serviceDb, f } from "../db";
import { getSessionUser } from "../auth/session";
import { verifyOrderToken } from "../order-token";
import type { Order, OrderItem } from "../types";

/**
 * Load an order for display. Allowed for: an admin, the signed-in owner, or anyone holding the
 * order's signed link token (guest checkout). Everyone else gets null, exactly like a missing order.
 */
export async function getViewableOrder(orderNumber: string, token: string | null): Promise<{ order: Order; items: OrderItem[] } | null> {
  if (!/^LL-\d{3,12}$/.test(orderNumber)) return null;
  const db = serviceDb();
  const order = await db.first<Order>("orders", [f.eq("order_number", orderNumber)]);
  if (!order) return null;
  const user = await getSessionUser();
  const allowed = user?.role === "admin" || (user && order.user_id === user.id) || verifyOrderToken(order.id, token);
  if (!allowed) return null;
  const { rows } = await db.select<OrderItem>("order_items", { filters: [f.eq("order_id", order.id)] });
  return { order: normaliseOrder(order), items: rows.map((i) => ({ ...i, unit_price: Number(i.unit_price), line_total: Number(i.line_total) })) };
}

export function normaliseOrder(o: Order): Order {
  return { ...o, subtotal: Number(o.subtotal), discount_total: Number(o.discount_total), shipping_fee: Number(o.shipping_fee), total: Number(o.total) };
}

export async function listOrdersForUser(userId: string): Promise<Order[]> {
  const { rows } = await serviceDb().select<Order>("orders", { filters: [f.eq("user_id", userId)], order: [{ col: "created_at", ascending: false }], limit: 50 });
  return rows.map(normaliseOrder);
}
