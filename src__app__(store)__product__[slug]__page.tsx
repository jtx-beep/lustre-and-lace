import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getApprovedReviews, getProductBySlug, getRelatedProducts, totalStock } from "@/lib/data/catalog";
import { getStoreSettings } from "@/lib/data/settings";
import { fromPrice, priceFor } from "@/lib/pricing";
import { appOrigin } from "@/lib/origin";
import { ProductGallery } from "@/components/store/product/ProductGallery";
import { ProductPurchase } from "@/components/store/product/ProductPurchase";
import { ProductGrid } from "@/components/store/ProductCard";
import { Stars } from "@/components/store/Stars";
import { whatsappLink } from "@/components/store/WhatsAppButton";

export async function generateMetadata({ params }: PageProps<"/product/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) return { title: "Not found" };
  return {
    title: p.name,
    description: p.short_description ?? undefined,
    openGraph: { title: p.name, description: p.short_description ?? undefined, images: p.images[0] ? [{ url: p.images[0].url }] : undefined },
  };
}

export default async function ProductPage({ params }: PageProps<"/product/[slug]">) {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) notFound();
  const now = new Date();
  const [reviews, related, settings, origin] = await Promise.all([getApprovedReviews(p.id, 20), getRelatedProducts(p, now), getStoreSettings(), appOrigin()]);
  const base = priceFor(p, null, now);
  const variants = p.variants.map((v) => ({ id: v.id, label: v.name, price: priceFor(p, v, now), stock: v.stock }));
  const realReviews = reviews.filter((r) => !r.is_sample);
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;

  const details: [string, string | null][] = [
    ["Hair origin", p.hair_origin],
    ["Hair type", p.hair_type],
    ["Texture", p.texture],
    ["Lace", p.lace_type],
    ["Density", p.density],
    ["Colour", p.colours.join(", ") || null],
    ["Lengths", p.variants.length ? p.variants.map((v) => v.name).join(", ") : null],
    ["SKU", p.sku],
  ];

  // Structured data. Sample reviews are deliberately left out of the rating.
  const lowest = fromPrice(p, p.variants, now);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.short_description,
    image: p.images.map((i) => (i.url.startsWith("http") ? i.url : `${origin}${i.url}`)),
    sku: p.sku,
    brand: { "@type": "Brand", name: settings.business.store_name },
    offers: {
      "@type": "Offer",
      priceCurrency: "NGN",
      price: lowest.current,
      availability: totalStock(p) > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: `${origin}/product/${p.slug}`,
    },
    ...(realReviews.length
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: (realReviews.reduce((s, r) => s + r.rating, 0) / realReviews.length).toFixed(1), reviewCount: realReviews.length } }
      : {}),
  };

  return (
    <div className="container-x pb-20 pt-6 sm:pt-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Breadcrumb" className="mb-5 text-sm text-muted">
        <ol className="flex flex-wrap gap-1.5">
          <li><Link href="/" className="hover:text-ink">Home</Link> /</li>
          <li><Link href="/shop" className="hover:text-ink">Shop</Link> /</li>
          {p.category && <li><Link href={`/shop/${p.category.slug}`} className="hover:text-ink">{p.category.name}</Link> /</li>}
          <li aria-current="page" className="line-clamp-1 text-ink">{p.name}</li>
        </ol>
      </nav>

      <div className="grid gap-8 md:grid-cols-2 md:gap-12 lg:gap-16">
        <ProductGallery images={p.images.map((i) => ({ url: i.url, alt: i.alt }))} name={p.name} />

        <div>
          {p.category && <p className="text-sm text-muted">{p.category.name}</p>}
          <h1 className="mt-1 font-heading text-[2.1rem] leading-tight sm:text-5xl">{p.name}</h1>
          {reviews.length > 0 && (
            <a href="#reviews" className="mt-3 inline-flex items-center gap-2 text-sm text-muted hover:text-ink">
              <Stars rating={avg} /> {avg.toFixed(1)} from {reviews.length} {reviews.length === 1 ? "review" : "reviews"}
            </a>
          )}
          {p.short_description && <p className="mt-5 text-[1.05rem] text-muted">{p.short_description}</p>}

          <div className="mt-7 border-t border-line pt-7">
            <ProductPurchase
              productId={p.id}
              name={p.name}
              basePrice={base}
              baseStock={p.stock}
              variants={variants}
              lowStockThreshold={p.low_stock_threshold}
              whatsappHref={settings.business.whatsapp ? whatsappLink(settings.business.whatsapp, `Hello, I’m interested in ${p.name} (${origin}/product/${p.slug}).`) : null}
            />
          </div>

          <dl className="mt-9 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-7 text-sm">
            {details.filter(([, v]) => v).map(([k, v]) => (
              <div key={k}>
                <dt className="text-muted">{k}</dt>
                <dd className="mt-0.5 font-medium">{v}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-8 divide-y divide-line border-y border-line">
            {p.description && (
              <details className="group py-4" open>
                <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between font-medium">
                  Description <span aria-hidden className="text-xl transition-transform group-open:rotate-45">+</span>
                </summary>
                <div className="mt-3 space-y-3 text-[0.95rem] text-muted">
                  {p.description.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)}
                </div>
              </details>
            )}
            <details className="group py-4">
              <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between font-medium">
                Delivery and returns <span aria-hidden className="text-xl transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-[0.95rem] text-muted">
                Lagos delivery in 1–2 working days (express same or next day); 2–7 working days elsewhere in Nigeria. Unworn units with uncut lace can be returned within 7 days.{" "}
                <Link href="/shipping" className="underline underline-offset-4">Shipping</Link> and <Link href="/returns" className="underline underline-offset-4">returns</Link> details.
              </p>
            </details>
            <details className="group py-4">
              <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between font-medium">
                Caring for your unit <span aria-hidden className="text-xl transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-[0.95rem] text-muted">
                Wash every 10–14 wears with sulphate-free shampoo, condition from mid-length down and air-dry on a stand. Detangle from the ends up with a wide-tooth comb and use heat protectant below 180°C.
              </p>
            </details>
          </div>
        </div>
      </div>

      <section id="reviews" className="mt-16 scroll-mt-28 sm:mt-24">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-heading text-3xl sm:text-4xl">Reviews</h2>
          {reviews.length > 0 && <p className="flex items-center gap-2 text-sm text-muted"><Stars rating={avg} size={16} /> {avg.toFixed(1)} out of 5</p>}
        </div>
        {reviews.some((r) => r.is_sample) && <p className="mt-2 text-sm text-muted">Reviews marked “Sample” are demo content, not real customer feedback.</p>}
        {reviews.length === 0 ? (
          <p className="mt-6 text-muted">No reviews yet. Bought this unit? Reviews open from your account once your order is delivered.</p>
        ) : (
          <ul className="mt-7 grid gap-4 md:grid-cols-2">
            {reviews.map((r) => (
              <li key={r.id} className="rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <Stars rating={r.rating} />
                  {r.is_sample ? <span className="rounded-full bg-surface-alt px-2.5 py-0.5 text-xs text-muted">Sample</span> : r.verified_purchase ? <span className="text-xs text-muted">Verified purchase</span> : null}
                </div>
                {r.title && <p className="mt-3 font-heading text-lg">{r.title}</p>}
                <p className="mt-1.5 text-[0.95rem] text-muted">{r.body}</p>
                <p className="mt-4 text-sm">
                  <span className="font-medium">{r.author_name}</span>{" "}
                  <span className="text-muted">{new Date(r.created_at).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}</span>
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {related.length > 0 && (
        <section className="mt-16 sm:mt-24">
          <h2 className="mb-8 font-heading text-3xl sm:text-4xl">You may also like</h2>
          <ProductGrid items={related} />
        </section>
      )}
    </div>
  );
}
