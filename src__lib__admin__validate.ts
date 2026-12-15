import { z } from "zod";

/** Lagos has no daylight saving: always UTC+1. datetime-local values are read as Lagos time. */
export function lagosLocalToIso(v: string | null | undefined): string | null {
  if (!v) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null;
  const d = new Date(`${v}:00+01:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
export function isoToLagosLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(Date.parse(iso) + 3600000);
  return d.toISOString().slice(0, 16);
}

export { slugify } from "./slug.ts";

export const SlugSchema = z.string().trim().min(1, "Add a URL slug").max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens");

/**
 * Images must come from this site (/images/…, /media/…) or this project's Supabase Storage bucket.
 * Arbitrary hosts are refused so next/image never proxies untrusted URLs.
 */
export function isAllowedImageUrl(url: string): boolean {
  if (url.startsWith("/")) return /^\/(?!\/)[A-Za-z0-9/_.\-]+$/.test(url) && !url.includes("..");
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return false;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.host === new URL(base).host && u.pathname.startsWith("/storage/v1/object/public/");
  } catch {
    return false;
  }
}

export const ImageUrlSchema = z.string().trim().max(500).refine(isAllowedImageUrl, "Use an uploaded image or a path like /images/…");

/** "a, b , c" -> ["a","b","c"] (deduplicated, empty removed). */
export const csvList = (v: FormDataEntryValue | null, max = 20) =>
  [...new Set(String(v ?? "").split(",").map((x) => x.trim()).filter(Boolean))].slice(0, max);

export const money = z.coerce.number().refine((n) => Number.isFinite(n) && n > 0 && n < 100_000_000, "Enter an amount in naira above 0");
export const optionalMoney = z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().positive().max(100_000_000).nullable());
