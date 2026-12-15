import { NextResponse } from "next/server";
import { getProductsByIds, toCard } from "@/lib/data/catalog";

/** Public product cards by id (used by the wishlist page). Only published products are returned. */
export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get("ids") ?? "")
    .split(",")
    .filter((x) => /^[0-9a-f-]{36}$/i.test(x))
    .slice(0, 60);
  const now = new Date();
  const items = (await getProductsByIds(ids)).map((p) => toCard(p, now));
  return NextResponse.json({ items }, { headers: { "Cache-Control": "no-store" } });
}
