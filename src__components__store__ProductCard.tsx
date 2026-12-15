import Link from "next/link";
import Image from "next/image";
import type { CardProduct } from "@/lib/data/catalog";
import { Price } from "./Price";
import { WishlistButton } from "./WishlistButton";

export function ProductCard({ p, priority = false }: { p: CardProduct; priority?: boolean }) {
  const lengths = p.lengths.length > 1 ? `${p.lengths[0]}–${p.lengths[p.lengths.length - 1]}"` : p.lengths[0] ? `${p.lengths[0]}"` : null;
  return (
    <article className="group relative flex flex-col">
      <div className="relative overflow-hidden rounded-[var(--radius-card)] bg-surface-alt">
        <Link href={`/product/${p.slug}`} className="block aspect-[4/5]" tabIndex={-1} aria-hidden>
          {p.image ? (
            <>
              <Image
                src={p.image}
                alt=""
                fill
                priority={priority}
                sizes="(min-width: 1024px) 23vw, (min-width: 640px) 31vw, 48vw"
                quality={70}
                className={`object-cover transition-opacity duration-500 ${p.hoverImage ? "group-hover:opacity-0" : ""} ${p.inStock ? "" : "opacity-70"}`}
              />
              {p.hoverImage && (
                <Image src={p.hoverImage} alt="" fill sizes="(min-width: 1024px) 23vw, 31vw" quality={70} className="object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
              )}
            </>
          ) : (
            <span className="grid h-full place-items-center text-sm text-muted">No photo yet</span>
          )}
        </Link>
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-col items-start gap-1.5">
          {p.price.onSale && p.price.savingsPercent > 0 && (
            <span className="rounded-full bg-sale px-2.5 py-1 text-xs font-medium text-white">−{p.price.savingsPercent}%</span>
          )}
          {!p.inStock && <span className="rounded-full bg-ink px-2.5 py-1 text-xs font-medium text-bg">Sold out</span>}
          {p.inStock && p.isNew && !p.price.onSale && <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-medium">New</span>}
        </div>
        <div className="absolute right-2 top-2">
          <WishlistButton id={p.id} name={p.name} />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1 pt-3">
        {p.category && <p className="text-xs text-muted">{p.category}{lengths ? `, ${lengths}` : ""}</p>}
        <h3 className="font-heading text-[1.05rem] leading-snug sm:text-lg">
          <Link href={`/product/${p.slug}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
            {p.name}
          </Link>
        </h3>
        <Price price={p.price} from={p.price.hasRange} />
        {p.lowStock && <p className="text-xs text-sale">Only a few left</p>}
      </div>
    </article>
  );
}

export function ProductGrid({ items, priorityCount = 0 }: { items: CardProduct[]; priorityCount?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">
      {items.map((p, i) => (
        <ProductCard key={p.id} p={p} priority={i < priorityCount} />
      ))}
    </div>
  );
}
