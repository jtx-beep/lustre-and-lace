"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { adminDb, dbMessage } from "./db";
import { zodFieldErrors, type ActionResult } from "./result";
import { ImageUrlSchema, lagosLocalToIso } from "./validate";
import { f } from "../db";
import type { DiscountCode } from "../types";

const THEMES = ["light", "dark", "christmas", "eid", "easter", "independence", "black_friday"] as const;
const uuid = /^[0-9a-f-]{36}$/i;
const fail = (issues: z.core.$ZodIssue[]): ActionResult => {
  const fieldErrors = zodFieldErrors(issues);
  return { ok: false, error: Object.values(fieldErrors)[0] ?? "Check the form.", fieldErrors };
};

const CodeSchema = z
  .object({
    // Codes are stored upper-case and matched exactly at checkout.
    code: z.string().trim().transform((v) => v.toUpperCase()).pipe(z.string().regex(/^[A-Z0-9_-]{3,32}$/, "3 to 32 letters, numbers, - or _")),
    description: z.string().trim().max(200).transform((v) => v || null),
    type: z.enum(["percentage", "fixed"]),
    value: z.coerce.number().positive("Enter a discount above 0"),
    min_subtotal: z.coerce.number().min(0).max(100_000_000),
    starts_at: z.string().nullable(),
    expires_at: z.string().nullable(),
    usage_limit: z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().int().positive().nullable()),
    applies_to: z.enum(["all", "products"]),
    product_ids: z.array(z.string().regex(uuid)).max(200),
    campaign_key: z.preprocess((v) => (v === "" ? null : v), z.enum(THEMES).nullable()),
    is_active: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.type === "percentage" && v.value > 90) ctx.addIssue({ code: "custom", path: ["value"], message: "Percentage discounts are capped at 90%" });
    if (v.type === "fixed" && v.min_subtotal > 0 && v.value >= v.min_subtotal) ctx.addIssue({ code: "custom", path: ["value"], message: "A fixed discount must be smaller than the minimum spend" });
    if (v.starts_at && v.expires_at && Date.parse(v.expires_at) <= Date.parse(v.starts_at)) ctx.addIssue({ code: "custom", path: ["expires_at"], message: "End must be after the start" });
    if (v.applies_to === "products" && v.product_ids.length === 0) ctx.addIssue({ code: "custom", path: ["product_ids"], message: "Pick at least one product" });
  });

export async function saveDiscountAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const id = String(fd.get("id") ?? "");
  if (id && !uuid.test(id)) return { ok: false, error: "Unknown code." };
  const parsed = CodeSchema.safeParse({
    code: fd.get("code") ?? "", description: fd.get("description") ?? "", type: fd.get("type"), value: fd.get("value"),
    min_subtotal: fd.get("min_subtotal") || 0, starts_at: lagosLocalToIso(String(fd.get("starts_at") ?? "")), expires_at: lagosLocalToIso(String(fd.get("expires_at") ?? "")),
    usage_limit: fd.get("usage_limit") ?? "", applies_to: fd.get("applies_to"), product_ids: fd.getAll("product_ids").map(String),
    campaign_key: fd.get("campaign_key") ?? "", is_active: fd.get("is_active") === "on",
  });
  if (!parsed.success) return fail(parsed.error.issues);
  const row = { ...parsed.data, product_ids: parsed.data.applies_to === "products" ? parsed.data.product_ids : [] };
  let newId = id;
  try {
    const { db } = await adminDb();
    const clash = await db.first<DiscountCode>("discount_codes", [f.eq("code", row.code)]);
    if (clash && clash.id !== id) return { ok: false, error: "Another code already uses that name.", fieldErrors: { code: "Already used" } };
    if (id) await db.update("discount_codes", [f.eq("id", id)], row);
    else newId = (await db.insert<DiscountCode>("discount_codes", row))[0].id;
  } catch (e) {
    return { ok: false, error: dbMessage(e) };
  }
  revalidatePath("/admin/promotions");
  if (!id) redirect(`/admin/promotions/codes/${newId}?created=1`);
  return { ok: true, error: null, message: "Discount code saved." };
}

export async function deleteDiscountAction(fd: FormData) {
  const id = String(fd.get("id") ?? "");
  if (!uuid.test(id)) return;
  const { db } = await adminDb();
  await db.remove("discount_codes", [f.eq("id", id)]); // orders keep the code text they used
  revalidatePath("/admin/promotions");
  redirect("/admin/promotions?deleted=code");
}

const LinkSchema = z
  .string()
  .trim()
  .max(300)
  .refine((v) => v === "" || (v.startsWith("/") && !v.startsWith("//")) || /^https:\/\/(wa\.me|www\.instagram\.com|instagram\.com)\//.test(v), "Use a link on this site, like /shop/frontal-wigs")
  .transform((v) => v || null);

const BannerSchema = z
  .object({
    title: z.string().trim().min(1, "Add a title").max(120),
    message: z.string().trim().max(300).transform((v) => v || null),
    image_url: z.union([z.literal("").transform(() => null), ImageUrlSchema]),
    link_url: LinkSchema,
    link_label: z.string().trim().max(40).transform((v) => v || null),
    placement: z.enum(["home_strip", "home_hero", "shop_top"]),
    starts_at: z.string().nullable(),
    ends_at: z.string().nullable(),
    sort_order: z.coerce.number().int().min(0).max(999),
    is_active: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.starts_at && v.ends_at && Date.parse(v.ends_at) <= Date.parse(v.starts_at)) ctx.addIssue({ code: "custom", path: ["ends_at"], message: "End must be after the start" });
    if (v.link_url && !v.link_label) ctx.addIssue({ code: "custom", path: ["link_label"], message: "Add button text for the link" });
  });

export async function saveBannerAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const id = String(fd.get("id") ?? "");
  if (id && !uuid.test(id)) return { ok: false, error: "Unknown banner." };
  const parsed = BannerSchema.safeParse({
    title: fd.get("title") ?? "", message: fd.get("message") ?? "", image_url: fd.get("image_url") ?? "", link_url: fd.get("link_url") ?? "",
    link_label: fd.get("link_label") ?? "", placement: fd.get("placement"), starts_at: lagosLocalToIso(String(fd.get("starts_at") ?? "")),
    ends_at: lagosLocalToIso(String(fd.get("ends_at") ?? "")), sort_order: fd.get("sort_order") || 0, is_active: fd.get("is_active") === "on",
  });
  if (!parsed.success) return fail(parsed.error.issues);
  try {
    const { db } = await adminDb();
    if (id) await db.update("promo_banners", [f.eq("id", id)], parsed.data);
    else await db.insert("promo_banners", parsed.data);
  } catch (e) {
    return { ok: false, error: dbMessage(e) };
  }
  revalidatePath("/admin/promotions");
  revalidatePath("/", "layout");
  return { ok: true, error: null, message: id ? "Banner saved." : "Banner added." };
}

export async function deleteBannerAction(fd: FormData) {
  const id = String(fd.get("id") ?? "");
  if (!uuid.test(id)) return;
  const { db } = await adminDb();
  await db.remove("promo_banners", [f.eq("id", id)]);
  revalidatePath("/admin/promotions");
  revalidatePath("/", "layout");
}
