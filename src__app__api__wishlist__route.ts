import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { userDb, f } from "@/lib/db";
import { listPublishedProducts } from "@/lib/data/catalog";
import type { WishlistItem } from "@/lib/types";

const Body = z.object({ add: z.array(z.string().uuid()).max(60).optional(), remove: z.array(z.string().uuid()).max(60).optional() });

async function idsFor(userId: string) {
  const db = await userDb();
  const { rows } = await db.select<WishlistItem>("wishlist", { filters: [f.eq("user_id", userId)], order: [{ col: "created_at" }] });
  return rows.map((r) => r.product_id);
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in to sync your wishlist." }, { status: 401 });
  return NextResponse.json({ ids: await idsFor(user.id) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in to sync your wishlist." }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const db = await userDb();
  const published = new Set((await listPublishedProducts()).map((p) => p.id));
  const current = new Set(await idsFor(user.id));
  // Rows are always scoped to the signed-in user explicitly, on top of Supabase RLS.
  const toAdd = [...new Set(parsed.data.add ?? [])].filter((id) => published.has(id) && !current.has(id));
  if (toAdd.length) await db.insert("wishlist", toAdd.map((product_id) => ({ user_id: user.id, product_id })));
  for (const id of parsed.data.remove ?? []) await db.remove("wishlist", [f.eq("user_id", user.id), f.eq("product_id", id)]);
  return NextResponse.json({ ids: await idsFor(user.id) });
}
