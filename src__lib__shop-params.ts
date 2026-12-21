import type { ProductQuery, SortKey } from "./data/catalog";

export type RawParams = Record<string, string | string[] | undefined>;

const SORTS: SortKey[] = ["featured", "newest", "price-asc", "price-desc", "bestsellers", "name"];
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const list = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v : v ? [v] : []).flatMap((x) => x.split(",")).map((x) => x.trim()).filter(Boolean).slice(0, 20);
const num = (v: string | string[] | undefined) => {
  const n = Number(one(v));
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};

/** Turn URL search params into a validated catalogue query. Unknown values are ignored, never trusted. */
export function parseShopParams(sp: RawParams, category?: string): ProductQuery {
  const sort = one(sp.sort) as SortKey | undefined;
  return {
    q: one(sp.q)?.slice(0, 80) || undefined,
    category,
    sort: sort && SORTS.includes(sort) ? sort : "featured",
    min: num(sp.min),
    max: num(sp.max),
    textures: list(sp.texture),
    laces: list(sp.lace),
    origins: list(sp.origin),
    colours: list(sp.colour),
    lengths: list(sp.length).map(Number).filter((n) => Number.isFinite(n)),
    inStock: one(sp.instock) === "1",
    sale: one(sp.sale) === "1",
    page: Math.min(50, Math.max(1, Math.floor(num(sp.page) ?? 1))),
    perPage: 12,
  };
}

export const SORT_LABELS: Record<SortKey, string> = {
  featured: "Featured",
  bestsellers: "Bestsellers",
  newest: "Newest",
  "price-asc": "Price: low to high",
  "price-desc": "Price: high to low",
  name: "Name A–Z",
};
