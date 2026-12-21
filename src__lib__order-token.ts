import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { isSupabaseConfigured } from "./env";
import { localSecret } from "./auth/demo-auth";

/**
 * Guests have no account, so their order page link carries an HMAC token tied to the order id.
 * Without the token (or the owning account, or admin rights) an order page shows nothing.
 */
function secret(): string {
  const s = process.env.ORDER_LINK_SECRET;
  if (s && s.length >= 32) return s;
  if (isSupabaseConfigured()) throw new Error("ORDER_LINK_SECRET is missing or shorter than 32 characters. Set it in your environment.");
  return localSecret();
}

export function orderToken(orderId: string): string {
  return createHmac("sha256", secret()).update(`order:${orderId}`).digest("base64url").slice(0, 32);
}

export function verifyOrderToken(orderId: string, token: string | null | undefined): boolean {
  if (!token) return false;
  const expected = Buffer.from(orderToken(orderId));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function orderUrl(orderNumber: string, orderId: string): string {
  return `/order/${encodeURIComponent(orderNumber)}?t=${orderToken(orderId)}`;
}
