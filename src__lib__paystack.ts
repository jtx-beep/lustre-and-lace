import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { paystackSecret } from "./env";

// Paystack REST calls. Only the server talks to Paystack with the secret key; the browser is only ever
// redirected to Paystack's hosted checkout page.

const API = "https://api.paystack.co";

/** Naira → kobo, as an integer (Paystack amounts are in the lowest currency unit). */
export const toKobo = (naira: number) => Math.round(naira * 100);

async function call<T>(path: string, init?: RequestInit): Promise<{ ok: true; data: T } | { ok: false; message: string }> {
  const key = paystackSecret();
  if (!key) return { ok: false, message: "Paystack is not configured." };
  try {
    const res = await fetch(`${API}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(init?.headers ?? {}) },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    const body = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null;
    if (!res.ok || !body?.status) return { ok: false, message: body?.message ?? `Paystack returned ${res.status}` };
    return { ok: true, data: body.data as T };
  } catch (e) {
    return { ok: false, message: (e as Error).name === "TimeoutError" ? "Paystack did not respond in time." : "Couldn’t reach Paystack." };
  }
}

export function initializeTransaction(args: {
  email: string;
  amountNaira: number;
  reference: string;
  callbackUrl: string;
  metadata: Record<string, unknown>;
}) {
  return call<{ authorization_url: string; access_code: string; reference: string }>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: args.email,
      amount: toKobo(args.amountNaira),
      currency: "NGN",
      reference: args.reference,
      callback_url: args.callbackUrl,
      metadata: args.metadata,
    }),
  });
}

export interface PaystackTransaction {
  id: number;
  status: "success" | "failed" | "abandoned" | "ongoing" | "pending" | "processing" | "queued" | "reversed";
  reference: string;
  amount: number; // kobo
  currency: string;
  channel: string | null;
  paid_at: string | null;
  gateway_response: string | null;
  customer?: { email?: string };
}

export function verifyTransaction(reference: string) {
  return call<PaystackTransaction>(`/transaction/verify/${encodeURIComponent(reference)}`);
}

/** Webhook authenticity: HMAC-SHA512 of the raw body with the secret key, compared in constant time. */
export function validWebhookSignature(rawBody: string, signature: string | null): boolean {
  const key = paystackSecret();
  if (!key || !signature) return false;
  const expected = Buffer.from(createHmac("sha512", key).update(rawBody).digest("hex"));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
