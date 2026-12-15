import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { timingSafeEqual } from "node:crypto";
import { serviceDb } from "@/lib/db";
import { recomputeThemeState } from "@/lib/admin/theme-state";

export const dynamic = "force-dynamic";

/**
 * Daily job (vercel.json): records which theme is live and refreshes cached pages when it changed.
 * The storefront also resolves the schedule on every request, so a campaign starts on time even
 * between cron runs (Vercel Hobby allows one run a day). Vercel sends `Authorization: Bearer $CRON_SECRET`.
 */
function authorised(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

export async function GET(req: Request) {
  if (!authorised(req)) return NextResponse.json({ error: "Not authorised" }, { status: 401 });
  const state = await recomputeThemeState(serviceDb());
  if (state.changed) revalidatePath("/", "layout");
  return NextResponse.json({ ok: true, ...state }, { headers: { "Cache-Control": "no-store" } });
}
