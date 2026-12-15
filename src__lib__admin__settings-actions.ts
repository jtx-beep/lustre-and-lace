"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminDb, dbMessage } from "./db";
import { zodFieldErrors, type ActionResult } from "./result";
import { ImageUrlSchema } from "./validate";
import { f } from "../db";
import { FONT_OPTIONS } from "../themes/definitions";
import type { StoreSettings } from "../types";

const hex = z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Use a colour like #B8925A");
const hostOk = (v: string, host: RegExp) => {
  try {
    const u = new URL(v);
    return u.protocol === "https:" && host.test(u.hostname);
  } catch {
    return false;
  }
};
const optUrl = (host: RegExp, msg: string) => z.string().trim().max(200).refine((v) => v === "" || hostOk(v, host), msg);
const img = z.union([z.literal("").transform(() => null), ImageUrlSchema]);
const fontKey = z.string().refine((v) => v in FONT_OPTIONS, "Pick a font from the list");
const internalLink = z.string().trim().max(200).refine((v) => v === "" || (v.startsWith("/") && !v.startsWith("//")), "Use a link on this site, like /shop").transform((v) => v || null);

const Schema = z.object({
  business: z.object({
    store_name: z.string().trim().min(1, "Add the store name").max(60),
    tagline: z.string().trim().max(80),
    description: z.string().trim().max(300),
    contact_email: z.string().trim().email("Enter a valid email").max(120),
    // Nigerian WhatsApp number in international form, used for wa.me links.
    whatsapp: z.string().trim().transform((v) => v.replace(/[\s()-]/g, "").replace(/^0(?=[789][01]\d{8}$)/, "+234").replace(/^234/, "+234")).pipe(z.string().regex(/^\+234[789][01]\d{8}$/, "Enter a Nigerian mobile number, like 0803 123 4567")),
    phone: z.string().trim().max(30),
    address: z.string().trim().max(200),
    service_hours: z.string().trim().max(80),
    social: z.object({
      instagram: optUrl(/(^|\.)instagram\.com$/, "Use an instagram.com link"),
      tiktok: optUrl(/(^|\.)tiktok\.com$/, "Use a tiktok.com link"),
      facebook: optUrl(/(^|\.)facebook\.com$/, "Use a facebook.com link"),
      x: optUrl(/(^|\.)(x|twitter)\.com$/, "Use an x.com link"),
      youtube: optUrl(/(^|\.)youtube\.com$/, "Use a youtube.com link"),
    }),
  }),
  branding: z.object({
    logo_url: img,
    logo_dark_url: img,
    favicon_url: img,
    primary: hex,
    secondary: hex,
    accent: hex,
    heading_font: fontKey,
    body_font: fontKey,
    announcement: z.object({ enabled: z.boolean(), text: z.string().trim().max(140), link: internalLink }),
  }),
}).superRefine((v, ctx) => {
  if (v.branding.announcement.enabled && !v.branding.announcement.text) ctx.addIssue({ code: "custom", path: ["branding", "announcement", "text"], message: "Write the announcement or switch it off" });
});

export async function saveSettingsAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const g = (k: string) => String(fd.get(k) ?? "");
  const parsed = Schema.safeParse({
    business: {
      store_name: g("store_name"), tagline: g("tagline"), description: g("description"), contact_email: g("contact_email"), whatsapp: g("whatsapp"),
      phone: g("phone"), address: g("address"), service_hours: g("service_hours"),
      social: { instagram: g("instagram"), tiktok: g("tiktok"), facebook: g("facebook"), x: g("x"), youtube: g("youtube") },
    },
    branding: {
      logo_url: g("logo_url"), logo_dark_url: g("logo_dark_url"), favicon_url: g("favicon_url"),
      primary: g("primary"), secondary: g("secondary"), accent: g("accent"), heading_font: g("heading_font"), body_font: g("body_font"),
      announcement: { enabled: fd.get("ann_enabled") === "on", text: g("ann_text"), link: g("ann_link") },
    },
  });
  if (!parsed.success) {
    const fieldErrors = zodFieldErrors(parsed.error.issues);
    return { ok: false, error: Object.values(fieldErrors)[0] ?? "Check the form.", fieldErrors };
  }
  try {
    const { db } = await adminDb();
    await db.update<StoreSettings>("store_settings", [f.eq("id", 1)], parsed.data);
  } catch (e) {
    return { ok: false, error: dbMessage(e) };
  }
  revalidatePath("/", "layout");
  return { ok: true, error: null, message: "Settings saved. The store updates straight away." };
}
