import "server-only";
import { serviceDb, f } from "./db";
import { verifyTransaction, toKobo } from "./paystack";
import type { Order } from "./types";

export type SettleResult =
  | { status: "paid"; order: Order; alreadyProcessed: boolean }
  | { status: "failed" | "pending"; order: Order; message: string }
  | { status: "error"; order: Order | null; message: string };

/**
 * Confirm a Paystack payment with Paystack's verify endpoint and apply it to the order exactly once.
 * Used by both the browser callback and the webhook; whichever arrives second is a no-op.
 * Never trusts the browser: amount, currency and status all come from Paystack's server response.
 */
export async function settlePaystackPayment(reference: string): Promise<SettleResult> {
  const db = serviceDb();
  const order = await db.first<Order>("orders", [f.eq("payment_reference", reference)]);
  if (!order) return { status: "error", order: null, message: "We couldn’t find an order for this payment." };
  if (order.payment_status === "paid") return { status: "paid", order, alreadyProcessed: true };

  const v = await verifyTransaction(reference);
  if (!v.ok) return { status: "error", order, message: v.message };
  const tx = v.data;

  if (tx.status === "success") {
    if (tx.currency !== "NGN" || tx.amount !== toKobo(Number(order.total))) {
      await db.update("orders", [f.eq("id", order.id)], {
        admin_notes: `${order.admin_notes ?? ""} Payment ${reference} amount/currency mismatch (${tx.currency} ${tx.amount / 100}); not marked paid.`.trim(),
      });
      return { status: "error", order, message: "The amount paid doesn’t match this order. Our team has been notified." };
    }
    const rows = await db.rpc<{ order_id: string; already_processed: boolean; stock_shortfall: boolean }[]>("mark_order_paid", {
      p_reference: reference,
      p_amount: tx.amount / 100,
      p_channel: tx.channel,
      p_paid_at: tx.paid_at ?? new Date().toISOString(),
      p_raw: { id: tx.id, status: tx.status, channel: tx.channel, gateway_response: tx.gateway_response, paid_at: tx.paid_at },
      p_provider: "paystack",
    });
    const updated = (await db.first<Order>("orders", [f.eq("id", order.id)])) ?? order;
    return { status: "paid", order: updated, alreadyProcessed: !!rows?.[0]?.already_processed };
  }
  if (tx.status === "failed" || tx.status === "abandoned" || tx.status === "reversed") {
    if (tx.status === "failed") await db.rpc("mark_order_payment_failed", { p_reference: reference, p_status: tx.status, p_raw: null });
    return { status: "failed", order, message: tx.gateway_response ?? "The payment didn’t go through." };
  }
  return { status: "pending", order, message: "Your payment is still processing. We’ll confirm it as soon as Paystack does." };
}
