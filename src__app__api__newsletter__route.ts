import { NextResponse } from "next/server";
import { z } from "zod";
import { serviceDb, f } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import type { NewsletterSubscriber } from "@/lib/types";

const Body = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  source: z.string().max(40).optional(),
  company: z.string().optional(), // honeypot
});

export async function POST(req: Request) {
  if (!rateLimit(`nl:${clientIp(req.headers)}`, 8, 10 * 60_000)) {
    return NextResponse.json({ error: "Too many attempts. Try again in a few minutes." }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  const { email, source, company } = parsed.data;
  // Bots fill the hidden field; answer as if it worked and store nothing.
  if (company) return NextResponse.json({ message: "You’re on the list." });

  const db = serviceDb();
  const existing = await db.first<NewsletterSubscriber>("newsletter_subscribers", [f.eq("email", email)]);
  if (existing && !existing.unsubscribed_at) return NextResponse.json({ message: "You’re already subscribed. Thank you!" });
  if (existing) await db.update("newsletter_subscribers", [f.eq("id", existing.id)], { unsubscribed_at: null });
  else await db.insert("newsletter_subscribers", { email, source: source ?? "site" });
  return NextResponse.json({ message: "You’re on the list. Look out for our next drop." });
}
