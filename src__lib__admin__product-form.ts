import "server-only";
import { isoToLagosLocal } from "./validate";
import type { EditorProduct } from "@/components/admin/ProductEditor";
import type { Product, ProductImage, ProductVariant } from "../types";

const s = (v: unknown) => (v == null ? "" : String(v));

export function toEditor(p: Product | null, images: ProductImage[] = [], variants: ProductVariant[] = []): EditorProduct {
  return {
    id: p?.id,
    name: s(p?.name), slug: s(p?.slug), category_id: s(p?.category_id), short_description: s(p?.short_description), description: s(p?.description),
    price: s(p?.price), sale_price: s(p?.sale_price), sale_starts_at: isoToLagosLocal(p?.sale_starts_at), sale_ends_at: isoToLagosLocal(p?.sale_ends_at),
    sku: s(p?.sku), stock: s(p?.stock ?? 0), low_stock_threshold: s(p?.low_stock_threshold ?? 3),
    hair_type: s(p?.hair_type), hair_origin: s(p?.hair_origin), texture: s(p?.texture), lace_type: s(p?.lace_type), density: s(p?.density),
    colours: (p?.colours ?? []).join(", "), tags: (p?.tags ?? []).join(", "),
    is_featured: p?.is_featured ?? false, is_bestseller: p?.is_bestseller ?? false, is_published: p?.is_published ?? false,
    images: [...images].sort((a, b) => a.sort_order - b.sort_order).map((i) => ({ id: i.id, url: i.url, alt: s(i.alt) })),
    variants: [...variants].sort((a, b) => a.sort_order - b.sort_order).map((v) => ({
      id: v.id, name: v.name, length_inches: s(v.length_inches), price: s(v.price), sale_price: s(v.sale_price), stock: s(v.stock), sku: s(v.sku), is_active: v.is_active,
    })),
  };
}
