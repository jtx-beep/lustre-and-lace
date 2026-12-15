import Link from "next/link";
import { SALE_THEMES } from "@/lib/themes/definitions";
import Image from "next/image";
import { Gem, Scissors, ShieldCheck, Truck, Sparkles } from "lucide-react";
import { getActiveBanners, getContent } from "@/lib/data/settings";
import { getApprovedReviews, getProductsByIds, homeSections, listPublishedProducts, toCard } from "@/lib/data/catalog";
import { resolveStorefrontTheme } from "@/lib/data/preview";
import { ProductCard, ProductGrid } from "@/components/store/ProductCard";
import { SectionHeader } from "@/components/store/SectionHeader";
import { Countdown } from "@/components/store/Countdown";
import { Stars } from "@/components/store/Stars";
import { NewsletterForm } from "@/components/store/NewsletterForm";
import { ThemeDecorations } from "@/components/store/ThemeDecorations";

const WHY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = { gem: Gem, scissors: Scissors, truck: Truck, shield: ShieldCheck };

export default async function HomePage() {
  const now = new Date();
  const [home, theme, sections, reviews, products, strip] = await Promise.all([
    getContent("home"),
    resolveStorefrontTheme(),
    homeSections(now),
    getApprovedReviews(undefined, 6),
    listPublishedProducts(),
    getActiveBanners("home_strip"),
  ]);
  // A live seasonal theme can swap the hero picture and words; blank fields keep the Content → Homepage hero.
  const th = theme.config.hero;
  const hero = th.enabled
    ? {
        ...home.hero,
        kicker: th.kicker || home.hero.kicker,
        title: th.title || home.hero.title,
        subtitle: th.subtitle || home.hero.subtitle,
        imageUrl: th.imageUrl || home.hero.imageUrl,
      }
    : home.hero;
  const banner = theme.config.banner;
  const campaign = theme.config.campaign;
  // Genuine discounts only: a sale campaign or flash sale never lists an item that isn't reduced right now.
  const saleCampaign = SALE_THEMES.includes(theme.key);
  const campaignCards = theme.campaign.live
    ? (await getProductsByIds(campaign.productIds)).map((p) => toCard(p, now)).filter((c) => !saleCampaign || c.price.onSale)
    : [];
  const flashCards = theme.campaign.flashLive
    ? (await getProductsByIds(campaign.flashSale.productIds)).map((p) => toCard(p, now)).filter((c) => c.price.onSale)
    : [];
  const productName = (id: string) => products.find((p) => p.id === id);

  return (
    <>
      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-hero text-on-hero">
        {theme.config.decorations && <ThemeDecorations themeKey={theme.key} placement="hero" />}
        <div className="container-x relative grid items-center gap-10 pb-14 pt-10 sm:pt-14 md:grid-cols-12 md:gap-8 md:pb-20 md:pt-16 lg:pb-24">
          <div className="hero-rise md:col-span-6 lg:col-span-6">
            <p className="flex items-center gap-3 text-sm text-on-hero/80">
              <span aria-hidden className="h-px w-8 bg-accent" />
              <span data-preview="hero.kicker">{hero.kicker}</span>
            </p>
            <h1 data-preview="hero.title" className="mt-4 font-heading text-[2.6rem] leading-[1.04] xs:text-5xl sm:text-6xl lg:text-[4.6rem]">{hero.title}</h1>
            <p data-preview="hero.subtitle" className="mt-5 max-w-md text-[1.05rem] text-on-hero/80">{hero.subtitle}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={hero.primaryCta.href} className="btn btn-primary">{hero.primaryCta.label}</Link>
              <Link href={hero.secondaryCta.href} className="btn btn-ghost-hero">{hero.secondaryCta.label}</Link>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-[22rem] md:col-span-5 md:col-start-8 md:max-w-none">
            <div className="arch relative aspect-[4/5] overflow-hidden bg-white/5 ring-1 ring-accent/40 ring-offset-8 ring-offset-hero">
              <Image data-preview-img="hero.image" src={hero.imageUrl} alt="" fill priority sizes="(min-width: 768px) 40vw, 88vw" quality={80} className="object-cover" />
            </div>
          </div>
        </div>
      </section>

      {strip.length > 0 && (
        <div className="border-b border-line bg-surface">
          {strip.map((b) => (
            <div key={b.id} className="container-x flex flex-wrap items-center justify-center gap-x-4 gap-y-1 py-3 text-center text-sm">
              <span className="font-medium">{b.title}</span>
              {b.message && <span className="text-muted">{b.message}</span>}
              {b.link_url && <Link href={b.link_url} className="underline underline-offset-4">{b.link_label ?? "Learn more"}</Link>}
            </div>
          ))}
        </div>
      )}

      {/* Seasonal banner from the active theme */}
      {banner.enabled && banner.title && (
        <section className="bg-secondary text-on-secondary">
          <div className="container-x grid items-center gap-8 py-12 md:grid-cols-12 md:py-16">
            {banner.imageUrl && (
              <div className="relative mx-auto aspect-[4/5] w-full max-w-[18rem] overflow-hidden arch md:col-span-4 md:max-w-none">
                <Image data-preview-img="banner.image" src={banner.imageUrl} alt="" fill sizes="(min-width: 768px) 30vw, 70vw" quality={70} className="object-cover" />
              </div>
            )}
            <div className={banner.imageUrl ? "md:col-span-7 md:col-start-6" : "md:col-span-8"}>
              {banner.kicker && <p data-preview="banner.kicker" className="text-sm text-on-secondary/80">{banner.kicker}</p>}
              <h2 data-preview="banner.title" className="mt-3 font-heading text-3xl leading-tight sm:text-5xl">{banner.title}</h2>
              {banner.message && <p data-preview="banner.message" className="mt-4 max-w-lg text-on-secondary/85">{banner.message}</p>}
              {banner.ctaLabel && (
                <Link href={banner.ctaHref || "/shop"} className="btn btn-primary mt-7" data-preview="banner.ctaLabel">{banner.ctaLabel}</Link>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Flash sale (only while its end time is in the future) */}
      {flashCards.length > 0 && campaign.flashSale.endsAt && (
        <section className="container-x pt-14 sm:pt-20">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="flex items-center gap-2 text-sm font-medium text-sale"><Sparkles className="size-4" aria-hidden /> Limited time</p>
              <h2 className="mt-1 font-heading text-3xl sm:text-4xl">{campaign.flashSale.title}</h2>
            </div>
            <Countdown endsAt={campaign.flashSale.endsAt} serverNow={now.toISOString()} />
          </div>
          <ProductGrid items={flashCards} />
        </section>
      )}

      {/* Campaign (theme-driven). Products only show savings when genuinely discounted. */}
      {theme.campaign.live && (campaignCards.length > 0 || (campaign.showCountdown && theme.campaign.endsAt)) && (
        <section className="container-x pt-14 sm:pt-20">
          <div className="grid gap-8 rounded-[var(--radius-media)] border border-line bg-surface p-5 sm:p-8 lg:grid-cols-12 lg:gap-10 lg:p-10">
            <div className={campaignCards.length > 0 ? "lg:col-span-4" : "lg:col-span-12 lg:flex lg:items-end lg:justify-between lg:gap-10"}>
              <div className="max-w-xl">
                <h2 data-preview="campaign.title" className="font-heading text-3xl leading-tight sm:text-4xl">{campaign.title}</h2>
                {campaign.message && <p data-preview="campaign.message" className="mt-3 text-muted">{campaign.message}</p>}
                {campaign.discountCode && (
                  <p className="mt-5 text-sm">
                    Use code <span className="rounded-md border border-dashed border-primary px-2 py-1 font-medium tracking-wide">{campaign.discountCode}</span> at checkout.
                  </p>
                )}
              </div>
              <div className={campaignCards.length > 0 ? "" : "lg:flex lg:shrink-0 lg:items-end lg:gap-6"}>
                {campaign.showCountdown && theme.campaign.endsAt && (
                  <div className="mt-6">
                    <Countdown endsAt={theme.campaign.endsAt} serverNow={now.toISOString()} />
                  </div>
                )}
                <Link href="/shop?sale=1" className="btn btn-dark mt-7">Shop all offers</Link>
              </div>
            </div>
            {campaignCards.length > 0 && (
              <div className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 no-scrollbar sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-5 sm:overflow-visible sm:px-0 lg:col-span-8">
                {campaignCards.slice(0, 3).map((p) => (
                  <div key={p.id} className="w-[68%] shrink-0 snap-start sm:w-auto">
                    <ProductCard p={p} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Collections */}
      <section className="container-x pt-16 sm:pt-24">
        <SectionHeader title={home.collections.title} intro={home.collections.intro} href="/shop" linkLabel="Shop everything" />
        <div className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 no-scrollbar md:mx-0 md:grid md:grid-cols-4 md:gap-6 md:overflow-visible md:px-0">
          {home.collections.items.map((c, i) => (
            <Link key={c.href + i} href={c.href} className="group w-[62%] shrink-0 snap-start xs:w-[46%] md:w-auto">
              <div className="arch relative aspect-[3/4] overflow-hidden bg-surface-alt">
                <Image src={c.imageUrl} alt="" fill sizes="(min-width: 768px) 23vw, 60vw" quality={70} className="object-cover transition-transform duration-700 ease-[var(--ease-soft)] group-hover:scale-[1.03]" />
              </div>
              <h3 className="mt-4 font-heading text-xl">{c.title}</h3>
              <p className="text-sm text-muted">{c.blurb}</p>
            </Link>
          ))}
        </div>
      </section>

      {home.bestsellers.enabled && sections.bestsellers.length > 0 && (
        <section className="container-x pt-16 sm:pt-24">
          <SectionHeader title={home.bestsellers.title} intro={home.bestsellers.intro} href="/shop?sort=bestsellers" />
          <ProductGrid items={sections.bestsellers.slice(0, 8)} />
        </section>
      )}

      {/* Story / consultation band */}
      {home.story.enabled && (
        <section className="mt-16 bg-secondary text-on-secondary sm:mt-24">
          <div className="container-x grid items-center gap-10 py-14 md:grid-cols-2 md:py-20">
            <div className="relative order-2 mx-auto w-full max-w-md md:order-1">
              <div className="arch relative aspect-[4/5] w-[78%] overflow-hidden">
                <Image src={home.story.imageUrl} alt="" fill sizes="(min-width: 768px) 32vw, 70vw" quality={70} className="object-cover" />
              </div>
              {home.story.secondaryImageUrl && (
                <div className="absolute bottom-[-8%] right-0 aspect-square w-[44%] overflow-hidden rounded-[var(--radius-media)] border-4 border-secondary">
                  <Image src={home.story.secondaryImageUrl} alt="" fill sizes="20vw" quality={70} className="object-cover" />
                </div>
              )}
            </div>
            <div className="order-1 md:order-2">
              <h2 className="font-heading text-3xl leading-tight sm:text-5xl">{home.story.title}</h2>
              <p className="mt-5 max-w-lg text-on-secondary/85">{home.story.body}</p>
              <Link href={home.story.cta.href} className="btn btn-primary mt-8">{home.story.cta.label}</Link>
            </div>
          </div>
        </section>
      )}

      {home.newArrivals.enabled && sections.newArrivals.length > 0 && (
        <section className="container-x pt-16 sm:pt-24">
          <SectionHeader title={home.newArrivals.title} intro={home.newArrivals.intro} href="/shop?sort=newest" />
          <ProductGrid items={sections.newArrivals.slice(0, 4)} />
        </section>
      )}

      {home.offers.enabled && sections.offers.length > 0 && campaignCards.length === 0 && (
        <section className="container-x pt-16 sm:pt-24">
          <SectionHeader title={home.offers.title} intro={home.offers.intro} href="/shop?sale=1" linkLabel="All offers" />
          <ProductGrid items={sections.offers.slice(0, 4)} />
        </section>
      )}

      {home.whyUs.enabled && (
        <section className="container-x pt-16 sm:pt-24">
          <h2 className="max-w-xl font-heading text-3xl leading-tight sm:text-4xl">{home.whyUs.title}</h2>
          <ul className="mt-8 grid gap-x-8 gap-y-6 sm:mt-9 sm:grid-cols-2 sm:gap-y-9 lg:grid-cols-4">
            {home.whyUs.items.map((w) => {
              const Icon = WHY_ICONS[w.icon] ?? Gem;
              return (
                <li key={w.title} className="flex gap-4 border-t border-line pt-5 sm:block sm:pt-6">
                  <Icon className="mt-1 size-6 shrink-0 text-accent sm:mt-0" aria-hidden />
                  <div><h3 className="font-heading text-xl sm:mt-4">{w.title}</h3>
                  <p className="mt-1.5 text-[0.95rem] text-muted sm:mt-2">{w.body}</p></div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {home.reviews.enabled && reviews.length > 0 && (
        <section className="container-x pt-16 sm:pt-24">
          <SectionHeader title={home.reviews.title} intro={reviews.some((r) => r.is_sample) ? "Sample reviews for this demo store. Real reviews appear once customers start ordering." : undefined} />
          <div className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 no-scrollbar md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0">
            {reviews.slice(0, 3).map((r) => {
              const p = productName(r.product_id);
              return (
                <figure key={r.id} className="flex w-[82%] shrink-0 snap-start flex-col rounded-[var(--radius-card)] border border-line bg-surface p-6 md:w-auto">
                  <div className="flex items-center justify-between gap-3">
                    <Stars rating={r.rating} />
                    {r.is_sample ? (
                      <span className="rounded-full bg-surface-alt px-2.5 py-0.5 text-xs text-muted">Sample review</span>
                    ) : r.verified_purchase ? (
                      <span className="text-xs text-muted">Verified purchase</span>
                    ) : null}
                  </div>
                  {r.title && <p className="mt-4 font-heading text-lg">{r.title}</p>}
                  <blockquote className="mt-2 flex-1 text-[0.95rem] text-muted">{r.body}</blockquote>
                  <figcaption className="mt-5 text-sm">
                    <span className="font-medium">{r.author_name}</span>
                    {p && (
                      <>
                        {" on "}
                        <Link href={`/product/${p.slug}`} className="underline underline-offset-4">{p.name}</Link>
                      </>
                    )}
                  </figcaption>
                </figure>
              );
            })}
          </div>
        </section>
      )}

      {home.gallery.enabled && home.gallery.images.length > 0 && (
        <section className="pt-16 sm:pt-24">
          <div className="container-x mb-7 flex flex-wrap items-end justify-between gap-3">
            <h2 className="font-heading text-3xl sm:text-4xl">{home.gallery.title}</h2>
            <a href={home.gallery.link} target="_blank" rel="noopener noreferrer" className="text-sm font-medium underline decoration-primary decoration-2 underline-offset-[6px]">
              Follow {home.gallery.handle}
            </a>
          </div>
          <div className="grid grid-cols-3 gap-1 sm:grid-cols-6">
            {home.gallery.images.slice(0, 6).map((src, i) => (
              <div key={src + i} className="relative aspect-square overflow-hidden bg-surface-alt">
                <Image src={src} alt="" fill sizes="(min-width: 640px) 17vw, 33vw" quality={70} className="object-cover" />
              </div>
            ))}
          </div>
        </section>
      )}

      {home.newsletter.enabled && (
        <section className="container-x py-16 sm:py-24">
          <div className="grid items-center gap-6 rounded-[var(--radius-media)] bg-hero px-6 py-10 text-on-hero sm:px-10 md:grid-cols-2 md:py-14">
            <div>
              <h2 className="font-heading text-3xl sm:text-4xl">{home.newsletter.title}</h2>
              <p className="mt-3 max-w-md text-on-hero/80">{home.newsletter.body}</p>
            </div>
            <div className="md:justify-self-end">
              <NewsletterForm source="home" tone="dark" />
            </div>
          </div>
        </section>
      )}
    </>
  );
}
