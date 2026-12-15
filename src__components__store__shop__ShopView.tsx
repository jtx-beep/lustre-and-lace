import Link from "next/link";
import Image from "next/image";
import { searchProducts } from "@/lib/data/catalog";
import { getActiveBanners } from "@/lib/data/settings";
import { parseShopParams, type RawParams } from "@/lib/shop-params";
import { ProductGrid } from "../ProductCard";
import { ShopControls } from "./ShopControls";

export async function ShopView({ params, categorySlug }: { params: RawParams; categorySlug?: string }) {
  const now = new Date();
  const query = parseShopParams(params, categorySlug);
  const [result, banners] = await Promise.all([searchProducts(query, now), getActiveBanners("shop_top")]);
  const { category } = result;
  const title = category?.name ?? (query.q ? `Results for “${query.q}”` : query.sale ? "Offers" : query.sort === "newest" ? "New in" : "Shop all");
  const nextParams = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (typeof v === "string" && k !== "page") nextParams.set(k, v);
  nextParams.set("page", String(result.page + 1));
  const shown = result.items.length;

  return (
    <div className="container-x pb-20 pt-8 sm:pt-12">
      <nav aria-label="Breadcrumb" className="mb-5 text-sm text-muted">
        <ol className="flex flex-wrap gap-1.5">
          <li><Link href="/" className="hover:text-ink">Home</Link> /</li>
          {category ? (
            <>
              <li><Link href="/shop" className="hover:text-ink">Shop</Link> /</li>
              <li aria-current="page" className="text-ink">{category.name}</li>
            </>
          ) : (
            <li aria-current="page" className="text-ink">Shop</li>
          )}
        </ol>
      </nav>

      <header className={`mb-8 grid items-end gap-6 ${category?.image_url ? "md:grid-cols-[1fr_auto]" : ""}`}>
        <div className="max-w-2xl">
          <h1 className="font-heading text-4xl leading-tight sm:text-5xl">{title}</h1>
          {category?.description && <p className="mt-3 text-muted">{category.description}</p>}
        </div>
        {category?.image_url && (
          <div className="arch relative hidden aspect-[3/4] w-36 overflow-hidden bg-surface-alt md:block">
            <Image src={category.image_url} alt="" fill sizes="144px" quality={70} className="object-cover" />
          </div>
        )}
      </header>

      {banners.map((b) => (
        <div key={b.id} className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] bg-surface-alt px-5 py-4 text-sm">
          <p><span className="font-medium">{b.title}</span>{b.message && <span className="text-muted"> {b.message}</span>}</p>
          {b.link_url && <Link href={b.link_url} className="underline underline-offset-4">{b.link_label ?? "Learn more"}</Link>}
        </div>
      ))}

      <div className="lg:grid lg:grid-cols-[14rem_1fr] lg:gap-12">
        <ShopControls facets={result.facets} total={result.total} part="sidebar" />
        <div>
          <ShopControls facets={result.facets} total={result.total} part="toolbar" />
          {result.total === 0 ? (
            <div className="rounded-[var(--radius-card)] border border-dashed border-line px-6 py-14 text-center">
              <p className="font-heading text-2xl">Nothing matches those filters</p>
              <p className="mx-auto mt-2 max-w-sm text-muted">Remove a filter or two, or ask a stylist on WhatsApp to find the unit you have in mind.</p>
              <Link href={category ? `/shop/${category.slug}` : "/shop"} className="btn btn-dark mt-6">Clear filters</Link>
            </div>
          ) : (
            <>
              <ProductGrid items={result.items} priorityCount={4} />
              <div className="mt-12 flex flex-col items-center gap-3 text-sm text-muted">
                <p>Showing {shown} of {result.total}</p>
                {shown < result.total && (
                  <Link href={`?${nextParams}`} scroll={false} className="btn btn-outline">Load more</Link>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
