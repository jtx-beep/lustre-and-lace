import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { CartLineSchema, quoteCart } from "@/lib/checkout";
import { getSessionUser } from "@/lib/auth/session";
import { serviceDb, userDb, f } from "@/lib/db";
import { DbError } from "@/lib/db/types";
import { isPaystackConfigured } from "@/lib/env";
import { initializeTransaction } from "@/lib/paystack";
import { appOrigin } from "@/lib/origin";
import { orderUrl } from "@/lib/order-token";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { NIGERIAN_STATES } from "@/lib/nigeria";
import type { Address, Order } from "@/lib/types";

const phone = z
  .string()
  .transform((s) => s.replace(/[\s()-]/g, ""))
  .refine((s) => /^(\+?234|0)[789][01]\d{8}$/.test(s), "Enter a Nigerian phone number, e.g. 0803 123 4567.");

const Body = z.object({
  idempotencyKey: z.string().uuid(),
  lines: z.array(CartLineSchema).min(1).max(30),
  code: z.string().trim().max(40).nullable().optional(),
  method: z.enum(["standard", "express", "pickup"]),
  payment: z.enum(["paystack", "demo"]),
  saveAddress: z.boolean().optional(),
  contact: z.object({
    fullName: z.string().trim().min(2, "Enter your full name.").max(120),
    email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(200),
    phone,
  }),
  address: z.object({
    addressLine: z.string().trim().max(240),
    city: z.string().trim().max(80),
    state: z.string().trim().max(60),
    instructions: z.string().trim().max(500).optional(),
  }),
});

const fail = (error: string, status = 400, extra: Record<string, unknown> = {}) => NextResponse.json({ error, ...extra }, { status });

export async function POST(req: Request) {
  if (!rateLimit(`checkout:${clientIp(req.headers)}`, 12, 5 * 60_000)) return fail("Too many checkout attempts. Wait a few minutes and try again.", 429);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return fail(first?.message && !first.message.startsWith("Invalid") ? first.message : "Check your details and try again.", 400, { field: first?.path.join(".") });
  }
  const body = parsed.data;
  const pickup = body.method === "pickup";
  if (!pickup) {
    if (body.address.addressLine.length < 5) return fail("Enter your delivery address.", 400, { field: "address.addressLine" });
    if (body.address.city.length < 2) return fail("Enter your city or area.", 400, { field: "address.city" });
    if (!(NIGERIAN_STATES as readonly string[]).includes(body.address.state)) return fail("Choose your state.", 400, { field: "address.state" });
  }

  const user = await getSessionUser();
  const db = serviceDb();
  const origin = await appOrigin();

  // A repeated submit (double tap, network retry) finds the order it already created.
  const existing = await db.first<Order>("orders", [f.eq("idempotency_key", body.idempotencyKey)]);
  if (existing && (existing.payment_status === "paid" || existing.payment_provider === "demo")) {
    return NextResponse.json({ redirect: orderUrl(existing.order_number, existing.id) });
  }

  const paystackReady = isPaystackConfigured();
  if (body.payment === "paystack" && !paystackReady) return fail("Online payment isn’t set up on this store yet.", 503);
  if (body.payment === "demo" && paystackReady) return fail("Demo orders are switched off because real payments are configured.", 400);

  let order = existing;
  if (!order) {
    const quote = await quoteCart({
      lines: body.lines,
      code: body.code ?? null,
      state: pickup ? undefined : body.address.state,
      city: pickup ? undefined : body.address.city,
      method: body.method,
    });
    if (quote.problems.length) return fail(quote.problems.join(" "), 409, { quote });
    if (quote.removed) return fail("Some items in your bag are no longer available. Review your bag and try again.", 409, { quote });
    if (body.code && quote.discountError) return fail(quote.discountError, 400, { field: "code" });
    if (!quote.shipping) return fail(quote.shippingError ?? "Choose a delivery option.", 400, { field: "method" });

    const reference = `LL-${Date.now().toString(36).toUpperCase()}-${randomBytes(4).toString("hex").toUpperCase()}`;
    try {
      order = await db.rpc<Order>("create_order", {
        p_order: {
          user_id: user?.id ?? "",
          idempotency_key: body.idempotencyKey,
          email: body.contact.email,
          phone: body.contact.phone,
          full_name: body.contact.fullName,
          address_line: pickup ? "Store pickup" : body.address.addressLine,
          city: pickup ? "Lekki" : body.address.city,
          state: pickup ? "Lagos" : body.address.state,
          delivery_instructions: body.address.instructions ?? "",
          delivery_method: body.method,
          delivery_eta: quote.shipping.eta,
          subtotal: quote.totals.subtotal,
          discount_total: quote.totals.discount,
          shipping_fee: quote.totals.shipping,
          total: quote.totals.total,
          discount_code: quote.discount?.code ?? "",
          payment_reference: reference,
          payment_provider: paystackReady ? "paystack" : "demo",
        },
        p_items: quote.lines.map((l) => ({
          product_id: l.productId,
          variant_id: l.variantId ?? "",
          product_name: l.name,
          variant_name: l.variantName ?? "",
          image_url: l.image ?? "",
          unit_price: l.unitPrice,
          quantity: l.quantity,
          line_total: l.lineTotal,
        })),
      });
    } catch (e) {
      console.error("create_order failed", e instanceof DbError ? e.message : e);
      return fail("We couldn’t create your order. Nothing was charged. Please try again.", 500);
    }

    if (user && body.saveAddress && !pickup) {
      try {
        const udb = await userDb();
        const { rows } = await udb.select<Address>("addresses", { filters: [f.eq("user_id", user.id)] });
        const dup = rows.some((a) => a.address_line.toLowerCase() === body.address.addressLine.toLowerCase() && a.state === body.address.state);
        if (!dup) {
          await udb.insert("addresses", {
            user_id: user.id, label: rows.length ? null : "Home", full_name: body.contact.fullName, phone: body.contact.phone,
            address_line: body.address.addressLine, city: body.address.city, state: body.address.state, is_default: rows.length === 0,
          });
        }
      } catch (e) {
        console.error("save address failed", e); // never block an order on this
      }
    }
  }

  if (order.payment_provider === "demo") {
    await db.update("orders", [f.eq("id", order.id)], {
      payment_status: "unpaid",
      admin_notes: "Demo order: placed without payment because Paystack isn’t configured. Do not ship.",
    });
    return NextResponse.json({ redirect: orderUrl(order.order_number, order.id) });
  }

  const init = await initializeTransaction({
    email: order.email,
    amountNaira: Number(order.total),
    reference: order.payment_reference,
    callbackUrl: `${origin}/api/paystack/callback`,
    metadata: { order_id: order.id, order_number: order.order_number, cancel_action: `${origin}/checkout?cancelled=1` },
  });
  if (!init.ok) {
    if (/duplicate/i.test(init.message)) {
      return fail(`Payment for order ${order.order_number} was already started. Finish it in the Paystack window, or check the order page.`, 409, {
        redirect: orderUrl(order.order_number, order.id),
      });
    }
    return fail(`We couldn’t start the payment (${init.message}). Nothing was charged. Please try again.`, 502);
  }
  return NextResponse.json({ authorizationUrl: init.data.authorization_url, orderNumber: order.order_number });
}
