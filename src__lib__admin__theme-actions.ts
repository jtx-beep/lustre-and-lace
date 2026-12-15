"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminDb, dbMessage } from "./db";
import { zodFieldErrors, type ActionResult } from "./result";
import { genuineDiscountProblems, validateThemeConfig } from "./theme-validate";
import { lagosLocalToIso } from "./validate";
import { f, type Db } from "../db";
import { DEFAULT_THEMES, THEME_KEYS, THEME_NAMES } from "../themes/definitions";
import { recomputeThemeState } from "./theme-state";
import type { DiscountCode, Product, ProductVariant, ThemeControl, ThemeKey } from "../types";

const isKey = (v: unknown): v is ThemeKey => typeof v === "string" && (THEME_KEYS as string[]).includes(v);

async function checkConfig(db: Db, key: ThemeKey, input: unknown, strict: boolean) {
  const { config, errors } = validateThemeConfig(key, input);
  const [products, variants] = await Promise.all([
    db.select<Product>("products", {}).then((r) => r.rows),
    db.select<ProductVariant>("product_variants", {}).then((r) => r.rows),
  ]);
  if (strict) Object.assign(errors, genuineDiscountProblems(key, config, products, variants));
  if (config.campaign.discountCode) {
    const code = await db.first<DiscountCode>("discount_codes", [f.eq("code", config.campaign.discountCode)]);
    if (!code || !code.is_active) errors["campaign.discountCode"] = `There’s no active discount code called ${config.campaign.discountCode}. Create it in Promotions first.`;
    else if (code.expires_at && config.campaign.endsAt && Date.parse(code.expires_at) < Date.parse(config.campaign.endsAt)) errors["campaign.discountCode"] = `${code.code} expires before the campaign ends. Extend the code or shorten the campaign.`;
  }
  return { config, errors };
}

function errorResult(errors: Record<string, string>): ActionResult {
  const n = Object.keys(errors).length;
  return { ok: false, error: `${n} thing${n === 1 ? "" : "s"} to fix: ${Object.values(errors)[0]}`, fieldErrors: errors };
}

/** intent: "draft" saves for preview; "publish" makes it live (strict checks, incl. genuine discounts). */
export async function saveThemeAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const key = fd.get("key");
  if (!isKey(key)) return { ok: false, error: "Unknown theme." };
  let input: unknown;
  try {
    input = JSON.parse(String(fd.get("config") ?? "null"));
  } catch {
    return { ok: false, error: "The theme couldn’t be read. Reload and try again." };
  }
  const publish = fd.get("intent") === "publish";
  try {
    const { db, user } = await adminDb();
    const { config, errors } = await checkConfig(db, key, input, publish);
    if (Object.keys(errors).length) return errorResult(errors);
    const now = new Date().toISOString();
    if (publish) {
      await db.upsert("theme_settings", { key, name: THEME_NAMES[key], published: config, published_at: now, updated_at: now }, "key");
      await db.remove("drafts", [f.eq("scope", "theme"), f.eq("key", key)]);
    } else {
      await db.upsert("drafts", { scope: "theme", key, data: config, updated_at: now, updated_by: user.id }, "scope,key");
    }
  } catch (e) {
    return { ok: false, error: dbMessage(e) };
  }
  revalidatePath("/admin/themes", "layout");
  if (publish) revalidatePath("/", "layout");
  return { ok: true, error: null, message: publish ? `${THEME_NAMES[key]} published.` : "Draft saved. The preview now shows it." };
}

export async function themeDraftAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const key = fd.get("key");
  if (!isKey(key)) return { ok: false, error: "Unknown theme." };
  const op = fd.get("op");
  try {
    const { db, user } = await adminDb();
    if (op === "discard") {
      await db.remove("drafts", [f.eq("scope", "theme"), f.eq("key", key)]);
    } else if (op === "reset") {
      await db.upsert("drafts", { scope: "theme", key, data: structuredClone(DEFAULT_THEMES[key]), updated_at: new Date().toISOString(), updated_by: user.id }, "scope,key");
    } else return { ok: false, error: "Unknown action." };
  } catch (e) {
    return { ok: false, error: dbMessage(e) };
  }
  revalidatePath("/admin/themes", "layout");
  return { ok: true, error: null, message: op === "discard" ? "Draft discarded." : "Original design loaded as a draft. Publish it to apply." };
}

const ControlSchema = z.object({
  mode: z.enum(["auto", "manual"]),
  manual_theme: z.preprocess((v) => (v === "" ? null : v), z.enum(THEME_KEYS as [ThemeKey, ...ThemeKey[]]).nullable()),
  default_theme: z.enum(THEME_KEYS as [ThemeKey, ...ThemeKey[]]),
}).refine((v) => v.mode === "auto" || v.manual_theme, { path: ["manual_theme"], message: "Choose the theme to show" });

export async function setThemeControlAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const parsed = ControlSchema.safeParse({ mode: fd.get("mode"), manual_theme: fd.get("manual_theme") ?? "", default_theme: fd.get("default_theme") });
  if (!parsed.success) return { ok: false, error: zodFieldErrors(parsed.error.issues).manual_theme ?? "Check the theme settings.", fieldErrors: zodFieldErrors(parsed.error.issues) };
  let active: ThemeKey;
  try {
    const { db } = await adminDb();
    const control: ThemeControl = parsed.data;
    await db.update("store_settings", [f.eq("id", 1)], { theme_control: control });
    active = (await recomputeThemeState(db)).active_key;
  } catch (e) {
    return { ok: false, error: dbMessage(e) };
  }
  revalidatePath("/admin", "layout");
  revalidatePath("/", "layout");
  return { ok: true, error: null, message: `Saved. The store is showing ${THEME_NAMES[active]}.` };
}

const ScheduleSchema = z
  .object({
    name: z.string().trim().min(1, "Name this schedule").max(80),
    theme_key: z.enum(THEME_KEYS as [ThemeKey, ...ThemeKey[]]),
    starts_at: z.string({ message: "Set a start" }).min(1, "Set a start"),
    ends_at: z.string({ message: "Set an end" }).min(1, "Set an end"),
    priority: z.coerce.number().int().min(0).max(100),
    auto_activate: z.boolean(),
    notes: z.string().trim().max(300).transform((v) => v || null),
  })
  .refine((v) => Date.parse(v.ends_at) > Date.parse(v.starts_at), { path: ["ends_at"], message: "End must be after the start" });

export async function saveScheduleAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const id = String(fd.get("id") ?? "");
  if (id && !/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, error: "Unknown schedule." };
  const parsed = ScheduleSchema.safeParse({
    name: fd.get("name") ?? "", theme_key: fd.get("theme_key"), starts_at: lagosLocalToIso(String(fd.get("starts_at") ?? "")) ?? "",
    ends_at: lagosLocalToIso(String(fd.get("ends_at") ?? "")) ?? "", priority: fd.get("priority") || 0, auto_activate: fd.get("auto_activate") === "on",
    notes: fd.get("notes") ?? "",
  });
  if (!parsed.success) {
    const fieldErrors = zodFieldErrors(parsed.error.issues);
    return { ok: false, error: Object.values(fieldErrors)[0], fieldErrors };
  }
  try {
    const { db } = await adminDb();
    if (id) await db.update("scheduled_themes", [f.eq("id", id)], parsed.data);
    else await db.insert("scheduled_themes", parsed.data);
    await recomputeThemeState(db);
  } catch (e) {
    return { ok: false, error: dbMessage(e) };
  }
  revalidatePath("/admin", "layout");
  revalidatePath("/", "layout");
  return { ok: true, error: null, message: id ? "Schedule saved." : "Schedule added." };
}

export async function deleteScheduleAction(fd: FormData) {
  const id = String(fd.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const { db } = await adminDb();
  await db.remove("scheduled_themes", [f.eq("id", id)]);
  await recomputeThemeState(db);
  revalidatePath("/admin", "layout");
  revalidatePath("/", "layout");
}
