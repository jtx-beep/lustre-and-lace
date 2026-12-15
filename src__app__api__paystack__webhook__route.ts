import { NextResponse } from "next/server";
import { validWebhookSignature } from "@/lib/paystack";
import { settlePaystackPayment } from "@/lib/payments";

/**
 * Paystack webhook (set the URL to https://<your-domain>/api/paystack/webhook in the Paystack dashboard).
 * The signature proves the request came from Paystack; the payment is then re-verified via the API and
 * applied idempotently, so retries and the browser callback can't double-process it.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!validWebhookSignature(raw, req.headers.get("x-paystack-signature"))) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }
  let event: { event?: string; data?: { reference?: string } };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad payload" }, { status: 400 });
  }
  const reference = event.data?.reference;
  if (event.event === "charge.success" && reference) {
    const r = await settlePaystackPayment(reference);
    // A temporary failure (Paystack API unreachable) returns 500 so Paystack retries later.
    if (r.status === "error" && r.order) return NextResponse.json({ error: r.message }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
