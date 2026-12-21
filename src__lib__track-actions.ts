"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { serviceDb, f } from "./db";
import { orderUrl } from "./order-token";
import { clientIp, rateLimit } from "./rate-limit";
import type { Order } from "./types";

export interface TrackState { error: string | null; fields?: { number: string; email: string } }

const Input = z.object({
  number: z.string().trim().toUpperCase().regex(/^(LL-)?\d{3,12}$/),
  email: z.string().trim().toLowerCase().email(),
});

export async function trackOrderAction(_: TrackState, fd: FormData): Promise<TrackState> {
  const raw = { number: String(fd.get("number") ?? ""), email: String(fd.get("email") ?? "") };
  if (!rateLimit(`track:${clientIp(await headers())}`, 10, 10 * 60_000)) return { error: "Too many attempts. Try again in a few minutes.", fields: raw };
  const parsed = Input.safeParse(raw);
  if (!parsed.success) return { error: "Enter your order number (e.g. LL-1024) and the email you used at checkout.", fields: raw };
  const number = parsed.data.number.startsWith("LL-") ? parsed.data.number : `LL-${parsed.data.number}`;
  const order = await serviceDb().first<Order>("orders", [f.eq("order_number", number)]);
  // Same message whether the number or the email is wrong, so the form can't be used to probe for orders.
  if (!order || order.email.toLowerCase() !== parsed.data.email) return { error: "We couldn’t find an order with that number and email.", fields: raw };
  redirect(orderUrl(order.order_number, order.id));
}
