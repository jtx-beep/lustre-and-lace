"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminDb, dbMessage } from "./db";
import { zodFieldErrors, type ActionResult } from "./result";
import { ImageUrlSchema, SlugSchema } from "./validate";
import { f } from "../db";

const CategorySchema = z.object({
  name: z.string().trim().min(1, "Add a name").max(80),
  slug: SlugSchema,
  description: z.string().trim().max(500).transform((v) => v || null),
  image_url: z.union([z.literal("").transform(() => null), ImageUrlSchema]),
  sort_order: z.coerce.number().int().min(0).max(999),
  is_active: z.boolean(),
});

export async function saveCategoryAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const id = String(fd.get("id") ?? "");
  if (id && !/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, error: "Unknown category." };
  const parsed = CategorySchema.safeParse({
    name: fd.get("name"), slug: fd.get("slug"), description: fd.get("description") ?? "", image_url: fd.get("image_url") ?? "",
    sort_order: fd.get("sort_order") || 0, is_active: fd.get("is_active") === "on",
  });
  if (!parsed.success) {
    const fieldErrors = zodFieldErrors(parsed.error.issues);
    return { ok: false, error: Object.values(fieldErrors)[0], fieldErrors };
  }
  try {
    const { db } = await adminDb();
    if (id) await db.update("categories", [f.eq("id", id)], parsed.data);
    else await db.insert("categories", parsed.data);
  } catch (e) {
    return { ok: false, error: dbMessage(e) };
  }
  revalidatePath("/admin/categories");
  revalidatePath("/", "layout");
  return { ok: true, error: null, message: id ? "Category saved." : "Category added." };
}

export async function deleteCategoryAction(fd: FormData) {
  const id = String(fd.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const { db } = await adminDb();
  await db.remove("categories", [f.eq("id", id)]); // products keep existing, uncategorised
  revalidatePath("/admin/categories");
  revalidatePath("/", "layout");
}
