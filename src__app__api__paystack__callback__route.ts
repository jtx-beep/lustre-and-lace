import { NextResponse } from "next/server";
import { settlePaystackPayment } from "@/lib/payments";
import { orderUrl } from "@/lib/order-token";
import { appOrigin } from "@/lib/origin";

/** Paystack sends the shopper back here. The payment is verified with Paystack's API before anything changes. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = await appOrigin();
  const reference = url.searchParams.get("reference") ?? url.searchParams.get("trxref") ?? "";
  if (!/^LL-[A-Z0-9-]{6,40}$/.test(reference)) return NextResponse.redirect(`${origin}/checkout?payment=invalid`);

  const result = await settlePaystackPayment(reference);
  if (!result.order) return NextResponse.redirect(`${origin}/checkout?payment=missing`);
  const status = result.status === "paid" ? "success" : result.status;
  return NextResponse.redirect(`${origin}${orderUrl(result.order.order_number, result.order.id)}&payment=${status}`);
}
