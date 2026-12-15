import { NextResponse } from "next/server";
import { QuoteInputSchema, quoteCart } from "@/lib/checkout";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  if (!rateLimit(`quote:${clientIp(req.headers)}`, 120, 60_000)) return NextResponse.json({ error: "Slow down a little and try again." }, { status: 429 });
  const parsed = QuoteInputSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Your bag couldn’t be read. Refresh the page and try again." }, { status: 400 });
  return NextResponse.json(await quoteCart(parsed.data), { headers: { "Cache-Control": "no-store" } });
}
