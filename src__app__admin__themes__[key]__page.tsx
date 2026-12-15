import { notFound } from "next/navigation";
import { serviceDb, f } from "@/lib/db";
import { getContent, getStoreSettings } from "@/lib/data/settings";
import { getPublishedThemes, getStorefrontTheme } from "@/lib/data/theme";
import { normaliseThemeConfig, THEME_KEYS, THEME_NAMES } from "@/lib/themes/definitions";
import { SALE_THEMES } from "@/lib/admin/theme-validate";
import { saleWindowOpen } from "@/lib/pricing";
import { PageHeader } from "@/components/admin/ui";
import { ThemeEditor } from "@/components/admin/ThemeEditor";
import type { DiscountCode, DraftRow, Product, ProductVariant, ThemeKey } from "@/lib/types";

export const metadata = { title: "Edit theme" };

export default async function EditTheme({ params }: PageProps<"/admin/themes/[key]">) {
  const { key } = await params;
  if (!THEME_KEYS.includes(key as ThemeKey)) notFound();
  const k = key as ThemeKey;
  const db = serviceDb();
  const now = new Date();
  const [settings, themes, active, draft, products, variants, codes, home] = await Promise.all([
    getStoreSettings(),
    getPublishedThemes(),
    getStorefrontTheme(),
    db.first<DraftRow>("drafts", [f.eq("scope", "theme"), f.eq("key", k)]),
    db.select<Product>("products", { order: [{ col: "name" }] }).then((r) => r.rows),
    db.select<ProductVariant>("product_variants", {}).then((r) => r.rows),
    db.select<DiscountCode>("discount_codes", { filters: [f.eq("is_active", true)], order: [{ col: "code" }] }).then((r) => r.rows),
    getContent("home"),
  ]);
  const onSale = (p: Product) =>
    saleWindowOpen(p, now) &&
    ((p.sale_price != null && Number(p.sale_price) < Number(p.price)) ||
      variants.some((v) => v.product_id === p.id && v.is_active && v.sale_price != null && Number(v.sale_price) < Number(v.price ?? p.price)));
  const initial = draft ? normaliseThemeConfig(k, draft.data) : themes[k];
  return (
    <>
      <PageHeader back={{ href: "/admin/themes", label: "Themes" }} title={THEME_NAMES[k]} description="Changes show instantly in the preview. Visitors only see them after you publish." />
      <ThemeEditor
        themeKey={k}
        name={THEME_NAMES[k]}
        initial={JSON.parse(JSON.stringify(initial))}
        published={JSON.parse(JSON.stringify(themes[k]))}
        hasDraft={!!draft}
        branding={settings.branding}
        products={products.filter((p) => p.is_published).map((p) => ({ id: p.id, name: p.name, onSale: onSale(p) }))}
        codes={codes.map((c) => c.code)}
        saleTheme={SALE_THEMES.includes(k)}
        isLive={active.key === k}
        baseHero={{ kicker: home.hero.kicker, title: home.hero.title, subtitle: home.hero.subtitle, imageUrl: home.hero.imageUrl }}
      />
    </>
  );
}
