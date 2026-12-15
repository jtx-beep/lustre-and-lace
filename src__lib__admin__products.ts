"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { adminDb, dbMessage } from "./db";
import type { ActionResult } from "./result";
import { zodFieldErrors } from "./result";
import { csvList, ImageUrlSchema, lagosLocalToIso, money, optionalMoney, SlugSchema } from "./validate";
import { f } from "../db";
import type { Product, ProductImage, ProductVariant } from "../types";

const text = (max: number) => z.string().trim().max(max).transform((v) => v || null);

const VariantSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "Name each variant").max(80),
  length_inches: z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().int().min(4).max(60).nullable()),
  price: optionalMoney,
  sale_price: optionalMoney,
  stock: z.coerce.number().int().min(0, "Stock can’t be negative").max(100000),
  sku: z.string().trim().max(60).transform((v) => v || null),
  is_active: z.boolean(),
});
const ImageSchema = z.object({ id: z.string().uuid().optional(), url: ImageUrlSchema, alt: z.string().trim().max(200) });

const ProductSchema = z
  .object({
    name: z.string().trim().min(1, "Add a product name").max(140),
    slug: SlugSchema,
    category_id: z.preprocess((v) => (v === "" ? null : v), z.string().uuid().nullable()),
    short_description: text(300),
    description: text(5000),
    price: money,
    sale_price: optionalMoney,
    sale_starts_at: z.string().nullable(),
    sale_ends_at: z.string().nullable(),
    sku: text(60),
    stock: z.coerce.number().int().min(0, "Stock can’t be negative").max(100000),
    low_stock_threshold: z.coerce.number().int().min(0).max(1000),
    hair_type: text(60),
    hair_origin: text(60),
    texture: text(60),
    lace_type: text(60),
    density: text(30),
    colours: z.array(z.string().max(40)).max(20),
    tags: z.array(z.string().max(40)).max(20),
    is_featured: z.boolean(),
    is_bestseller: z.boolean(),
    is_published: z.boolean(),
    variants: z.array(VariantSchema).max(30),
    images: z.array(ImageSchema).max(12),
  })
  .superRefine((v, ctx) => {
    // Genuine discounts only: a sale price must be below the regular price it is compared with.
    if (v.sale_price != null && v.sale_price >= v.price) ctx.addIssue({ code: "custom", path: ["sale_price"], message: "Sale price must be lower than the regular price" });
    if (v.sale_starts_at && v.sale_ends_at && Date.parse(v.sale_ends_at) <= Date.parse(v.sale_starts_at)) ctx.addIssue({ code: "custom", path: ["sale_ends_at"], message: "Sale must end after it starts" });
    if ((v.sale_starts_at || v.sale_ends_at) && v.sale_price == null && !v.variants.some((x) => x.sale_price != null)) ctx.addIssue({ code: "custom", path: ["sale_price"], message: "Set a sale price for the sale dates to apply to" });
    v.variants.forEach((x, i) => {
      const base = x.price ?? v.price;
      if (x.sale_price != null && x.sale_price >= base) ctx.addIssue({ code: "custom", path: ["variants", i, "sale_price"], message: `${x.name}: sale price must be below ${base}` });
    });
    const names = v.variants.map((x) => x.name.toLowerCase());
    if (new Set(names).size !== names.length) ctx.addIssue({ code: "custom", path: ["variants"], message: "Two variants have the same name" });
    if (v.is_published && v.images.length === 0) ctx.addIssue({ code: "custom", path: ["images"], message: "Add at least one image before publishing" });
  });

function parseJson(v: FormDataEntryValue | null): unknown {
  try {
    return JSON.parse(String(v ?? "[]"));
  } catch {
    return [];
  }
}

export async function saveProductAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const id = String(fd.get("id") ?? "");
  if (id && !/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, error: "Unknown product." };
  const parsed = ProductSchema.safeParse({
    name: fd.get("name"),
    slug: fd.get("slug"),
    category_id: fd.get("category_id") ?? "",
    short_description: fd.get("short_description") ?? "",
    description: fd.get("description") ?? "",
    price: fd.get("price"),
    sale_price: fd.get("sale_price") ?? "",
    sale_starts_at: lagosLocalToIso(String(fd.get("sale_starts_at") ?? "")),
    sale_ends_at: lagosLocalToIso(String(fd.get("sale_ends_at") ?? "")),
    sku: fd.get("sku") ?? "",
    stock: fd.get("stock") || 0,
    low_stock_threshold: fd.get("low_stock_threshold") || 0,
    hair_type: fd.get("hair_type") ?? "",
    hair_origin: fd.get("hair_origin") ?? "",
    texture: fd.get("texture") ?? "",
    lace_type: fd.get("lace_type") ?? "",
    density: fd.get("density") ?? "",
    colours: csvList(fd.get("colours")),
    tags: csvList(fd.get("tags")),
    is_featured: fd.get("is_featured") === "on",
    is_bestseller: fd.get("is_bestseller") === "on",
    is_published: fd.get("is_published") === "on",
    variants: parseJson(fd.get("variants")),
    images: parseJson(fd.get("images")),
  });
  if (!parsed.success) {
    const fieldErrors = zodFieldErrors(parsed.error.issues);
    return { ok: false, error: Object.values(fieldErrors)[0] ?? "Check the highlighted fields.", fieldErrors };
  }
  const { variants, images, ...product } = parsed.data;
  let productId = id;
  try {
    const { db } = await adminDb();
    if (id) {
      const existing = await db.first<Product>("products", [f.eq("id", id)]);
      if (!existing) return { ok: false, error: "This product no longer exists." };
      await db.update("products", [f.eq("id", id)], product);
    } else {
      const [row] = await db.insert<Product>("products", { ...product, is_demo: false });
      productId = row.id;
    }

    // Variants: update kept rows, add new ones, remove deleted ones (past orders keep their snapshot).
    const oldV = (await db.select<ProductVariant>("product_variants", { filters: [f.eq("product_id", productId)] })).rows;
    const keepV = new Set(variants.filter((v) => v.id).map((v) => v.id));
    for (const o of oldV) if (!keepV.has(o.id)) await db.remove("product_variants", [f.eq("id", o.id)]);
    for (const [i, v] of variants.entries()) {
      const row = { ...v, sort_order: i, product_id: productId };
      if (v.id && oldV.some((o) => o.id === v.id)) {
        const { id: vid, ...patch } = row;
        await db.update("product_variants", [f.eq("id", vid!), f.eq("product_id", productId)], patch);
      } else {
        const { id: _drop, ...ins } = row;
        void _drop;
        await db.insert("product_variants", ins);
      }
    }

    const oldI = (await db.select<ProductImage>("product_images", { filters: [f.eq("product_id", productId)] })).rows;
    const keepI = new Set(images.filter((x) => x.id).map((x) => x.id));
    for (const o of oldI) if (!keepI.has(o.id)) await db.remove("product_images", [f.eq("id", o.id)]);
    for (const [i, im] of images.entries()) {
      if (im.id && oldI.some((o) => o.id === im.id)) {
        await db.update("product_images", [f.eq("id", im.id), f.eq("product_id", productId)], { url: im.url, alt: im.alt || null, sort_order: i });
      } else {
        await db.insert("product_images", { product_id: productId, url: im.url, alt: im.alt || null, sort_order: i });
      }
    }
  } catch (e) {
    const m = dbMessage(e);
    return { ok: false, error: /already used/.test(m) ? "That slug or SKU is already used by another product." : m };
  }
  revalidatePath("/admin/products");
  revalidatePath("/", "layout");
  if (!id) redirect(`/admin/products/${productId}?created=1`);
  return { ok: true, error: null, message: "Product saved." };
}

export async function deleteProductAction(fd: FormData) {
  const id = String(fd.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const { db } = await adminDb();
  await db.remove("products", [f.eq("id", id)]);
  revalidatePath("/admin/products");
  revalidatePath("/", "layout");
  redirect("/admin/products?deleted=1");
}

export async function togglePublishedAction(fd: FormData) {
  const id = String(fd.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const { db } = await adminDb();
  const p = await db.first<Product>("products", [f.eq("id", id)]);
  if (!p) return;
  if (!p.is_published) {
    const imgs = await db.select<ProductImage>("product_images", { filters: [f.eq("product_id", id)], limit: 1 });
    if (!imgs.rows.length) return; // can't publish without an image; the editor explains why
  }
  await db.update("products", [f.eq("id", id)], { is_published: !p.is_published });
  revalidatePath("/admin/products");
  revalidatePath("/", "layout");
}
