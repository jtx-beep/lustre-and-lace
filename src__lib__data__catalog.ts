import "server-only";
import { cache } from "react";
import { publicDb, f } from "../db";
import { fromPrice, priceFor, type PriceInfo } from "../pricing";
import type { Category, Product, ProductImage, ProductVariant, ProductWithRelations, Review } from "../types";

export const listCategories = cache(async (): Promise<Category[]> => {
  const { rows } = await publicDb().select<Category>("categories", { filters: [f.eq("is_active", true)], order: [{ col: "sort_order" }] });
  return rows;
});

/**
 * All published products with images and variants. A boutique catalogue is small (hundreds of items),
 * so filtering, effective-price sorting and pagination happen in memory after one set of queries.
 */
export const listPublishedProducts = cache(async (): Promise<ProductWithRelations[]> => {
  const db = publicDb();
  const [products, images, variants, categories] = await Promise.all([
    db.select<Product>("products", { filters: [f.eq("is_published", true)], order: [{ col: "created_at", ascending: false }] }),
    db.select<ProductImage>("product_images", { order: [{ col: "sort_order" }] }),
    db.select<ProductVariant>("product_variants", { filters: [f.eq("is_active", true)], order: [{ col: "sort_order" }] }),
    listCategories(),
  ]);
  return products.rows.map((p) => joinProduct(p, images.rows, variants.rows, categories));
});

export function joinProduct(p: Product, images: ProductImage[], variants: ProductVariant[], categories: Category[]): ProductWithRelations {
  const c = categories.find((x) => x.id === p.category_id);
  return {
    ...p,
    price: Number(p.price),
    sale_price: p.sale_price == null ? null : Number(p.sale_price),
    images: images.filter((i) => i.product_id === p.id),
    variants: variants
      .filter((v) => v.product_id === p.id)
      .map((v) => ({ ...v, price: v.price == null ? null : Number(v.price), sale_price: v.sale_price == null ? null : Number(v.sale_price) })),
    category: c ? { id: c.id, name: c.name, slug: c.slug } : null,
  };
}

export function totalStock(p: ProductWithRelations): number {
  return p.variants.length ? p.variants.reduce((s, v) => s + (v.is_active ? v.stock : 0), 0) : p.stock;
}

export interface CardProduct {
  id: string;
  slug: string;
  name: string;
  category: string | null;
  image: string | null;
  hoverImage: string | null;
  price: PriceInfo & { hasRange: boolean };
  inStock: boolean;
  lowStock: boolean;
  isNew: boolean;
  lengths: number[];
}

export function toCard(p: ProductWithRelations, now: Date): CardProduct {
  const stock = totalStock(p);
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    category: p.category?.name ?? null,
    image: p.images[0]?.url ?? null,
    hoverImage: p.images[1]?.url ?? null,
    price: fromPrice(p, p.variants, now),
    inStock: stock > 0,
    lowStock: stock > 0 && stock <= p.low_stock_threshold,
    isNew: now.getTime() - Date.parse(p.created_at) < 21 * 86400000,
    lengths: p.variants.map((v) => v.length_inches).filter((x): x is number => x != null),
  };
}

export type SortKey = "featured" | "newest" | "price-asc" | "price-desc" | "bestsellers" | "name";

export interface ProductQuery {
  q?: string;
  category?: string;
  sort?: SortKey;
  min?: number;
  max?: number;
  textures?: string[];
  laces?: string[];
  origins?: string[];
  colours?: string[];
  lengths?: number[];
  inStock?: boolean;
  sale?: boolean;
  page?: number;
  perPage?: number;
}

export interface Facets {
  textures: string[];
  laces: string[];
  origins: string[];
  colours: string[];
  lengths: number[];
  priceMin: number;
  priceMax: number;
}

function uniq<T>(xs: (T | null | undefined)[]): T[] {
  return [...new Set(xs.filter((x): x is T => x != null && x !== ""))];
}

export function facetsFor(products: ProductWithRelations[], now: Date): Facets {
  const prices = products.map((p) => fromPrice(p, p.variants, now).current);
  return {
    textures: uniq(products.map((p) => p.texture)).sort(),
    laces: uniq(products.map((p) => p.lace_type)).sort(),
    origins: uniq(products.map((p) => p.hair_origin)).sort(),
    colours: uniq(products.flatMap((p) => p.colours)).sort(),
    lengths: uniq(products.flatMap((p) => p.variants.map((v) => v.length_inches))).sort((a, b) => a - b),
    priceMin: prices.length ? Math.min(...prices) : 0,
    priceMax: prices.length ? Math.max(...prices) : 0,
  };
}

export async function searchProducts(query: ProductQuery, now: Date) {
  const all = await listPublishedProducts();
  const categories = await listCategories();
  const category = query.category ? categories.find((c) => c.slug === query.category) ?? null : null;
  let items = category ? all.filter((p) => p.category_id === category.id) : all;
  const facets = facetsFor(items, now);

  if (query.q) {
    const terms = query.q.toLowerCase().split(/\s+/).filter(Boolean);
    items = items.filter((p) => {
      const hay = [p.name, p.short_description, p.description, p.texture, p.lace_type, p.hair_origin, p.category?.name, ...p.colours, ...p.tags]
        .join(" ")
        .toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }
  if (query.textures?.length) items = items.filter((p) => p.texture && query.textures!.includes(p.texture));
  if (query.laces?.length) items = items.filter((p) => p.lace_type && query.laces!.includes(p.lace_type));
  if (query.origins?.length) items = items.filter((p) => p.hair_origin && query.origins!.includes(p.hair_origin));
  if (query.colours?.length) items = items.filter((p) => p.colours.some((c) => query.colours!.includes(c)));
  if (query.lengths?.length) items = items.filter((p) => p.variants.some((v) => v.length_inches != null && query.lengths!.includes(v.length_inches)));
  if (query.inStock) items = items.filter((p) => totalStock(p) > 0);
  if (query.sale) items = items.filter((p) => (p.variants.length ? p.variants.some((v) => priceFor(p, v, now).onSale) : priceFor(p, null, now).onSale));
  const price = (p: ProductWithRelations) => fromPrice(p, p.variants, now).current;
  if (query.min != null) items = items.filter((p) => price(p) >= query.min!);
  if (query.max != null) items = items.filter((p) => price(p) <= query.max!);

  const sorted = [...items];
  switch (query.sort ?? "featured") {
    case "newest": sorted.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)); break;
    case "price-asc": sorted.sort((a, b) => price(a) - price(b)); break;
    case "price-desc": sorted.sort((a, b) => price(b) - price(a)); break;
    case "bestsellers": sorted.sort((a, b) => Number(b.is_bestseller) - Number(a.is_bestseller) || Date.parse(b.created_at) - Date.parse(a.created_at)); break;
    case "name": sorted.sort((a, b) => a.name.localeCompare(b.name)); break;
    default:
      sorted.sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || Number(b.is_bestseller) - Number(a.is_bestseller) || Date.parse(b.created_at) - Date.parse(a.created_at));
  }
  const perPage = query.perPage ?? 12;
  const page = Math.max(1, query.page ?? 1);
  return {
    category,
    facets,
    total: sorted.length,
    page,
    pages: Math.max(1, Math.ceil(sorted.length / perPage)),
    items: sorted.slice(0, page * perPage).map((p) => toCard(p, now)),
  };
}

export const getProductBySlug = cache(async (slug: string) => {
  const all = await listPublishedProducts();
  return all.find((p) => p.slug === slug) ?? null;
});

export async function getProductsByIds(ids: string[]): Promise<ProductWithRelations[]> {
  if (!ids.length) return [];
  const all = await listPublishedProducts();
  return ids.map((id) => all.find((p) => p.id === id)).filter((p): p is ProductWithRelations => !!p);
}

export async function getRelatedProducts(p: ProductWithRelations, now: Date, limit = 4): Promise<CardProduct[]> {
  const all = await listPublishedProducts();
  const same = all.filter((x) => x.id !== p.id && x.category_id === p.category_id);
  const others = all.filter((x) => x.id !== p.id && x.category_id !== p.category_id && x.texture === p.texture);
  return [...same, ...others].slice(0, limit).map((x) => toCard(x, now));
}

export async function getApprovedReviews(productId?: string, limit = 12): Promise<Review[]> {
  const filters = [f.eq("status", "approved")];
  if (productId) filters.push(f.eq("product_id", productId));
  const { rows } = await publicDb().select<Review>("reviews", { filters, order: [{ col: "created_at", ascending: false }], limit });
  return rows;
}

export async function homeSections(now: Date) {
  const all = await listPublishedProducts();
  const cards = all.map((p) => ({ p, c: toCard(p, now) }));
  return {
    bestsellers: cards.filter((x) => x.p.is_bestseller).slice(0, 8).map((x) => x.c),
    newArrivals: [...cards].sort((a, b) => Date.parse(b.p.created_at) - Date.parse(a.p.created_at)).slice(0, 8).map((x) => x.c),
    offers: cards.filter((x) => x.c.price.onSale).slice(0, 8).map((x) => x.c),
    featured: cards.filter((x) => x.p.is_featured).slice(0, 8).map((x) => x.c),
  };
}
