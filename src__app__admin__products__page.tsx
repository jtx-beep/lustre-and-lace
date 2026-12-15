import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { serviceDb } from "@/lib/db";
import { formatNaira, saleWindowOpen } from "@/lib/pricing";
import { togglePublishedAction } from "@/lib/admin/products";
import { Badge, Empty, PageHeader } from "@/components/admin/ui";
import type { Category, Product, ProductImage, ProductVariant } from "@/lib/types";

export const metadata = { title: "Products" };

export default async function AdminProducts({ searchParams }: PageProps<"/admin/products">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const cat = typeof sp.cat === "string" ? sp.cat : "";
  const status = typeof sp.status === "string" ? sp.status : "";
  const stock = typeof sp.stock === "string" ? sp.stock : "";
  const db = serviceDb();
  const [products, images, variants, cats] = await Promise.all([
    db.select<Product>("products", { order: [{ col: "updated_at", ascending: false }] }).then((r) => r.rows),
    db.select<ProductImage>("product_images", {}).then((r) => r.rows),
    db.select<ProductVariant>("product_variants", {}).then((r) => r.rows),
    db.select<Category>("categories", { order: [{ col: "sort_order" }] }).then((r) => r.rows),
  ]);
  const now = new Date();
  let rows = products.map((p) => {
    const vs = variants.filter((v) => v.product_id === p.id && v.is_active);
    const units = vs.length ? vs.reduce((s, v) => s + v.stock, 0) : p.stock;
    const low = vs.length ? vs.some((v) => v.stock <= p.low_stock_threshold) : p.stock <= p.low_stock_threshold;
    const cover = images.filter((i) => i.product_id === p.id).sort((a, b) => a.sort_order - b.sort_order)[0];
    return { p, units, low, out: units === 0, cover, options: vs.length, onSale: p.sale_price != null && saleWindowOpen(p, now), category: cats.find((c) => c.id === p.category_id)?.name };
  });
  if (q) rows = rows.filter((r) => [r.p.name, r.p.sku, r.p.slug, ...r.p.tags].join(" ").toLowerCase().includes(q));
  if (cat) rows = rows.filter((r) => r.p.category_id === cat);
  if (status === "published") rows = rows.filter((r) => r.p.is_published);
  if (status === "draft") rows = rows.filter((r) => !r.p.is_published);
  if (stock === "low") rows = rows.filter((r) => r.low);
  if (stock === "out") rows = rows.filter((r) => r.out);

  return (
    <>
      <PageHeader title="Products" description={`${rows.length} of ${products.length} products`} actions={<Link href="/admin/products/new" className="ad-btn ad-btn-primary"><Plus className="size-4" /> New product</Link>} />
      {sp.deleted === "1" && <p role="status" className="mb-4 rounded-lg bg-[#e4f0e8] px-4 py-2.5 text-sm text-ad-ok">Product deleted.</p>}
      <form className="mb-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto_auto]" role="search">
        <label className="sr-only" htmlFor="pq">Search products</label>
        <input id="pq" name="q" defaultValue={q} className="ad-input sm:col-span-2 lg:col-span-1" placeholder="Name, SKU or tag" />
        <label className="sr-only" htmlFor="pcat">Category</label>
        <select id="pcat" name="cat" defaultValue={cat} className="ad-input lg:w-44"><option value="">All categories</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <label className="sr-only" htmlFor="pst">Status</label>
        <select id="pst" name="status" defaultValue={status} className="ad-input lg:w-36"><option value="">Any status</option><option value="published">Published</option><option value="draft">Draft</option></select>
        <label className="sr-only" htmlFor="pstock">Stock</label>
        <select id="pstock" name="stock" defaultValue={stock} className="ad-input lg:w-36"><option value="">Any stock</option><option value="low">Low stock</option><option value="out">Out of stock</option></select>
        <button className="ad-btn ad-btn-primary">Filter</button>
      </form>
      {rows.length === 0 ? (
        <Empty title="No products found">{products.length ? "Try a different search or clear the filters." : <Link href="/admin/products/new" className="text-ad-brand underline">Add your first product</Link>}</Empty>
      ) : (
        <ul className="ad-card divide-y divide-ad-line">
          {rows.map(({ p, units, low, out, cover, options, onSale, category }) => (
            <li key={p.id} className="flex items-center gap-3 px-3 py-3 sm:px-4">
              <div className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-ad-bg">
                {cover && <Image src={cover.url} alt="" fill sizes="56px" className="object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <Link href={`/admin/products/${p.id}`} className="block truncate font-medium hover:underline">{p.name}</Link>
                <p className="truncate text-sm text-ad-muted">{category ?? "No category"}{options ? `, ${options} options` : ""}</p>
                <div className="mt-1 flex flex-wrap gap-1.5 sm:hidden">
                  {!p.is_published && <Badge>Draft</Badge>}
                  {out ? <Badge tone="bad">Out of stock</Badge> : low ? <Badge tone="warn">{units} left</Badge> : null}
                </div>
              </div>
              <div className="hidden w-36 text-right text-sm sm:block">
                <span className="tabular-nums">{formatNaira(Number(p.price))}</span>
                {onSale && <span className="block text-xs text-ad-brand">On sale {formatNaira(Number(p.sale_price))}</span>}
              </div>
              <div className="hidden w-28 text-right sm:block">
                {out ? <Badge tone="bad">Out of stock</Badge> : low ? <Badge tone="warn">{units} left</Badge> : <span className="text-sm tabular-nums text-ad-muted">{units} in stock</span>}
              </div>
              <form action={togglePublishedAction} className="hidden sm:block">
                <input type="hidden" name="id" value={p.id} />
                <button className="w-24" aria-label={p.is_published ? `Unpublish ${p.name}` : `Publish ${p.name}`}>
                  {p.is_published ? <Badge tone="ok">Published</Badge> : <Badge>Draft</Badge>}
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
