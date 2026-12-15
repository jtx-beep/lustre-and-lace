"use server";

import { revalidatePath } from "next/cache";
import { adminDb, dbMessage } from "./db";
import type { ActionResult } from "./result";
import { f } from "../db";
import type { Profile } from "../types";

/** Grant or remove admin access. Admins can't demote themselves, and the last admin can't be removed. */
export async function setRoleAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const id = String(fd.get("id") ?? "");
  const role = fd.get("role");
  if (!/^[0-9a-f-]{36}$/i.test(id) || (role !== "admin" && role !== "customer")) return { ok: false, error: "Invalid request." };
  try {
    const { db, user } = await adminDb();
    if (id === user.id) return { ok: false, error: "You can’t change your own access. Ask another admin." };
    const target = await db.first<Profile>("profiles", [f.eq("id", id)]);
    if (!target) return { ok: false, error: "Account not found." };
    if (role === "customer") {
      const admins = await db.select<Profile>("profiles", { filters: [f.eq("role", "admin")] });
      if (admins.rows.length <= 1) return { ok: false, error: "The store needs at least one admin." };
    }
    await db.update("profiles", [f.eq("id", id)], { role });
  } catch (e) {
    return { ok: false, error: dbMessage(e) };
  }
  revalidatePath(`/admin/customers/${id}`);
  revalidatePath("/admin/customers");
  return { ok: true, error: null, message: role === "admin" ? "Admin access granted." : "Admin access removed." };
}
