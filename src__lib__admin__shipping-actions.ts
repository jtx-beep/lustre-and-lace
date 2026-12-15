"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminDb, dbMessage } from "./db";
import { zodFieldErrors, type ActionResult } from "./result";
import { f } from "../db";
import { NIGERIAN_STATES } from "../nigeria";
import type { ShippingSettings, ShippingZone, StoreSettings } from "../types";

const State = z.enum(NIGERIAN_STATES);
const fee = z.coerce.number().min(0, "Fees can’t be negative").max(5_000_000);
const fail = (issues: z.core.$ZodIssue[]): ActionResult => {
  const fieldErrors = zodFieldErrors(issues);
  return { ok: false, error: Object.values(fieldErrors)[0] ?? "Check the form.", fieldErrors };
};

/** "Lekki: 5000" lines -> [{city, fee}] */
function parseCityFees(raw: string): { city: string; fee: number }[] | string {
  const out: { city: string; fee: number }[] = [];
  for (const line of raw.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const m = line.match(/^(.{2,60}?)\s*[:=]\s*₦?\s*([\d,]+)$/);
    if (!m) return `Couldn’t read “${line}”. Use one line per city, like Lekki: 5000`;
    out.push({ city: m[1].trim(), fee: Number(m[2].replace(/,/g, "")) });
  }
  return out.slice(0, 50);
}

const ZoneSchema = z
  .object({
    name: z.string().trim().min(1, "Name the zone").max(60),
    states: z.array(State).min(1, "Pick at least one state"),
    base_fee: fee,
    eta_min_days: z.coerce.number().int().min(0).max(30),
    eta_max_days: z.coerce.number().int().min(0).max(30),
    sort_order: z.coerce.number().int().min(0).max(999),
    is_active: z.boolean(),
  })
  .refine((v) => v.eta_max_days >= v.eta_min_days, { path: ["eta_max_days"], message: "Longest time must be at least the shortest" });

export async function saveZoneAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const id = String(fd.get("id") ?? "");
  if (id && !/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, error: "Unknown zone." };
  const parsed = ZoneSchema.safeParse({
    name: fd.get("name") ?? "", states: fd.getAll("states").map(String), base_fee: fd.get("base_fee") || 0,
    eta_min_days: fd.get("eta_min_days") || 0, eta_max_days: fd.get("eta_max_days") || 0, sort_order: fd.get("sort_order") || 0,
    is_active: fd.get("is_active") === "on",
  });
  if (!parsed.success) return fail(parsed.error.issues);
  const cityFees = parseCityFees(String(fd.get("city_fees") ?? ""));
  if (typeof cityFees === "string") return { ok: false, error: cityFees, fieldErrors: { city_fees: cityFees } };
  try {
    const { db } = await adminDb();
    // A state may only belong to one active zone, or the delivery fee would be ambiguous.
    if (parsed.data.is_active) {
      const others = (await db.select<ShippingZone>("shipping_zones", { filters: [f.eq("is_active", true)] })).rows.filter((z) => z.id !== id);
      const clash = parsed.data.states.flatMap((s) => others.filter((o) => o.states.includes(s)).map((o) => `${s} (in ${o.name})`));
      if (clash.length) return { ok: false, error: `Already covered by another zone: ${clash.join(", ")}. Remove them there first.`, fieldErrors: { states: "Overlaps another zone" } };
    }
    const row = { ...parsed.data, city_fees: cityFees };
    if (id) await db.update("shipping_zones", [f.eq("id", id)], row);
    else await db.insert("shipping_zones", row);
  } catch (e) {
    return { ok: false, error: dbMessage(e) };
  }
  revalidatePath("/admin/shipping");
  return { ok: true, error: null, message: id ? "Zone saved." : "Zone added." };
}

export async function deleteZoneAction(fd: FormData) {
  const id = String(fd.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const { db } = await adminDb();
  await db.remove("shipping_zones", [f.eq("id", id)]);
  revalidatePath("/admin/shipping");
}

const optFee = z.preprocess((v) => (v === "" || v == null ? null : v), fee.nullable());
const SettingsSchema = z.object({
  free_shipping_threshold: optFee,
  fallback_fee: optFee,
  fallback_eta: z.string().trim().max(60),
  express: z.object({ enabled: z.boolean(), label: z.string().trim().min(1).max(40), extra_fee: fee, states: z.array(State), eta: z.string().trim().max(60) }),
  pickup: z.object({ enabled: z.boolean(), label: z.string().trim().min(1).max(40), address: z.string().trim().max(200), eta: z.string().trim().max(60) }),
}).superRefine((v, ctx) => {
  if (v.express.enabled && v.express.states.length === 0) ctx.addIssue({ code: "custom", path: ["express", "states"], message: "Pick the states express delivery covers" });
  if (v.pickup.enabled && !v.pickup.address) ctx.addIssue({ code: "custom", path: ["pickup", "address"], message: "Add the pickup address" });
});

export async function saveShippingSettingsAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const parsed = SettingsSchema.safeParse({
    free_shipping_threshold: fd.get("free_shipping_threshold") ?? "",
    fallback_fee: fd.get("fallback_fee") ?? "",
    fallback_eta: fd.get("fallback_eta") ?? "",
    express: { enabled: fd.get("express_enabled") === "on", label: fd.get("express_label") ?? "", extra_fee: fd.get("express_fee") || 0, states: fd.getAll("express_states").map(String), eta: fd.get("express_eta") ?? "" },
    pickup: { enabled: fd.get("pickup_enabled") === "on", label: fd.get("pickup_label") ?? "", address: fd.get("pickup_address") ?? "", eta: fd.get("pickup_eta") ?? "" },
  });
  if (!parsed.success) return fail(parsed.error.issues);
  try {
    const { db } = await adminDb();
    const shipping: ShippingSettings = parsed.data;
    await db.update<StoreSettings>("store_settings", [f.eq("id", 1)], { shipping });
  } catch (e) {
    return { ok: false, error: dbMessage(e) };
  }
  revalidatePath("/admin/shipping");
  revalidatePath("/", "layout");
  return { ok: true, error: null, message: "Delivery settings saved." };
}
