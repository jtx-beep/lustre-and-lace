"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminDb, dbMessage, type ActionResult } from "./db";
import { f } from "../db";
import type { FulfilmentStatus, Order } from "../types";

const Input = z.object({
  id: z.string().uuid(),
  fulfilment_status: z.enum(["pending", "processing", "shipped", "delivered", "cancelled"]),
  tracking_number: z.string().trim().max(80),
  carrier: z.string().trim().max(60),
  admin_notes: z.string().trim().max(2000),
  restock: z.boolean(),
});

const NEEDS_PAYMENT: FulfilmentStatus[] = ["processing", "shipped", "delivered"];

export async function updateOrderAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const parsed = Input.safeParse({
    id: fd.get("id"),
    fulfilment_status: fd.get("fulfilment_status"),
    tracking_number: fd.get("tracking_number") ?? "",
    carrier: fd.get("carrier") ?? "",
    admin_notes: fd.get("admin_notes") ?? "",
    restock: fd.get("restock") === "on",
  });
  if (!parsed.success) return { ok: false, error: "Check the order fields and try again." };
  const v = parsed.data;
  try {
    const { db } = await adminDb();
    const order = await db.first<Order>("orders", [f.eq("id", v.id)]);
    if (!order) return { ok: false, error: "Order not found." };
    const from = order.fulfilment_status;
    const to = v.fulfilment_status;
    if (from === "cancelled" && to !== "cancelled") return { ok: false, error: "Cancelled orders can’t be reopened. Ask the customer to place a new order." };
    if (from === "delivered" && to === "cancelled") return { ok: false, error: "A delivered order can’t be cancelled. Handle it as a return." };
    if (NEEDS_PAYMENT.includes(to) && order.payment_status !== "paid") {
      return { ok: false, error: `This order isn’t paid (${order.payment_status}). Only paid orders can be processed or shipped.` };
    }
    if (to === "shipped" && !v.tracking_number && order.delivery_method !== "pickup") {
      return { ok: false, error: "Add a tracking number (or the rider’s name and phone) before marking as shipped." };
    }
    const now = new Date().toISOString();
    const patch: Partial<Order> = {
      fulfilment_status: to,
      tracking_number: v.tracking_number || null,
      carrier: v.carrier || null,
      admin_notes: v.admin_notes || null,
    };
    if (to === "shipped" && !order.shipped_at) patch.shipped_at = now;
    if (to === "delivered" && !order.delivered_at) { patch.delivered_at = now; if (!order.shipped_at) patch.shipped_at = now; }
    if (to === "cancelled" && from !== "cancelled") patch.cancelled_at = now;
    await db.update("orders", [f.eq("id", v.id)], patch);
    // Stock only came out when the payment was applied, so only paid orders are restocked (once, on cancel).
    if (to === "cancelled" && from !== "cancelled" && v.restock && order.payment_status === "paid") {
      await db.rpc("restock_order", { p_order_id: v.id });
    }
    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${v.id}`);
    return { ok: true, error: null, message: to === "cancelled" && from !== "cancelled" ? "Order cancelled." : "Order updated." };
  } catch (e) {
    return { ok: false, error: dbMessage(e) };
  }
}
