"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionUser } from "./auth/session";
import { userDb, f } from "./db";
import { NIGERIAN_STATES } from "./nigeria";
import type { Address } from "./types";

export interface ActionState { ok: boolean; error: string | null; message?: string }

const phone = z.string().transform((s) => s.replace(/[\s()-]/g, "")).refine((s) => /^(\+?234|0)[789][01]\d{8}$/.test(s), "Enter a Nigerian phone number, e.g. 0803 123 4567.");

const AddressInput = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  label: z.string().trim().max(40).optional(),
  full_name: z.string().trim().min(2, "Enter the recipient’s name.").max(120),
  phone,
  address_line: z.string().trim().min(5, "Enter the street address.").max(240),
  city: z.string().trim().min(2, "Enter the city or area.").max(80),
  state: z.string().refine((s) => (NIGERIAN_STATES as readonly string[]).includes(s), "Choose a state."),
  is_default: z.boolean(),
});

export async function saveAddressAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "Your session has ended. Sign in again." };
  const parsed = AddressInput.safeParse({
    id: fd.get("id") ?? "",
    label: fd.get("label") ?? "",
    full_name: fd.get("full_name"),
    phone: fd.get("phone"),
    address_line: fd.get("address_line"),
    city: fd.get("city"),
    state: fd.get("state"),
    is_default: fd.get("is_default") === "on",
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the address details." };
  const { id, ...data } = parsed.data;
  const db = await userDb();
  const mine = (await db.select<Address>("addresses", { filters: [f.eq("user_id", user.id)] })).rows;
  if (!id && mine.length >= 10) return { ok: false, error: "You can save up to 10 addresses. Remove one first." };
  if (id && !mine.some((a) => a.id === id)) return { ok: false, error: "That address wasn’t found." };
  const makeDefault = data.is_default || mine.length === 0;
  if (makeDefault) await db.update("addresses", [f.eq("user_id", user.id)], { is_default: false });
  const row = { ...data, label: data.label || null, is_default: makeDefault };
  if (id) await db.update("addresses", [f.eq("id", id), f.eq("user_id", user.id)], row);
  else await db.insert("addresses", { ...row, user_id: user.id });
  revalidatePath("/account");
  return { ok: true, error: null, message: "Address saved." };
}

export async function deleteAddressAction(fd: FormData): Promise<void> {
  const user = await getSessionUser();
  const id = String(fd.get("id") ?? "");
  if (!user || !/^[0-9a-f-]{36}$/i.test(id)) return;
  const db = await userDb();
  await db.remove("addresses", [f.eq("id", id), f.eq("user_id", user.id)]);
  revalidatePath("/account");
}

const ProfileInput = z.object({ full_name: z.string().trim().min(2, "Enter your name.").max(120), phone: phone.or(z.literal("")) });

export async function updateProfileAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "Your session has ended. Sign in again." };
  const parsed = ProfileInput.safeParse({ full_name: fd.get("full_name"), phone: fd.get("phone") ?? "" });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check your details." };
  const db = await userDb();
  // Only name and phone can change here; the role column is also guarded by a database trigger.
  await db.update("profiles", [f.eq("id", user.id)], { full_name: parsed.data.full_name, phone: parsed.data.phone || null });
  revalidatePath("/account");
  return { ok: true, error: null, message: "Profile updated." };
}
