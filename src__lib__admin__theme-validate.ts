import { isAllowedImageUrl } from "./validate.ts";
import { isSafeLink } from "./content-sanitize.ts";
import { DEFAULT_THEMES, FONT_OPTIONS, normaliseThemeConfig, SALE_THEMES, type ThemeConfig } from "../themes/definitions.ts";
export { SALE_THEMES };
import { saleWindowOpen } from "../pricing.ts";
import type { Product, ProductVariant, ThemeKey } from "../types.ts";

const HEX = /^#[0-9a-fA-F]{6}$/;
const UUID = /^[0-9a-f-]{36}$/i;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const iso = (v: unknown): string | null => (typeof v === "string" && v && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null);


export function validateThemeConfig(key: ThemeKey, input: unknown): { config: ThemeConfig; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const raw = (input && typeof input === "object" ? input : {}) as Partial<ThemeConfig>;
  const base = DEFAULT_THEMES[key];
  const c = normaliseThemeConfig(key, raw);

  for (const [k, v] of Object.entries(c.colors)) {
    if (!HEX.test(v)) {
      errors[`colors.${k}`] = "Use a colour like #B8925A";
      (c.colors as unknown as Record<string, string>)[k] = (base.colors as unknown as Record<string, string>)[k];
    }
  }
  if (!(c.fonts.heading in FONT_OPTIONS) || !(c.fonts.body in FONT_OPTIONS)) errors.fonts = "Pick fonts from the list";

  c.banner = {
    enabled: c.banner.enabled === true,
    kicker: str(c.banner.kicker, 60),
    title: str(c.banner.title, 90),
    message: str(c.banner.message, 240),
    imageUrl: c.banner.imageUrl ? str(c.banner.imageUrl, 500) : null,
    ctaLabel: str(c.banner.ctaLabel, 40),
    ctaHref: str(c.banner.ctaHref, 300),
  };
  if (c.banner.imageUrl && !isAllowedImageUrl(c.banner.imageUrl)) errors["banner.imageUrl"] = "Use an uploaded image";
  if (c.banner.ctaHref && !isSafeLink(c.banner.ctaHref)) errors["banner.ctaHref"] = "Use a link on this site, like /shop";
  if (c.banner.enabled && !c.banner.title) errors["banner.title"] = "Give the banner a title or switch it off";

  c.hero = {
    enabled: c.hero.enabled === true,
    imageUrl: c.hero.imageUrl ? str(c.hero.imageUrl, 500) : null,
    kicker: str(c.hero.kicker, 60),
    title: str(c.hero.title, 90),
    subtitle: str(c.hero.subtitle, 240),
  };
  if (c.hero.imageUrl && !isAllowedImageUrl(c.hero.imageUrl)) errors["hero.imageUrl"] = "Use an uploaded image";
  if (c.hero.enabled && !c.hero.imageUrl && !c.hero.title) errors["hero.imageUrl"] = "Add a picture or a title, or switch the seasonal hero off";

  c.announcement = { enabled: c.announcement.enabled === true, text: str(c.announcement.text, 140), link: c.announcement.link ? str(c.announcement.link, 200) : null };
  if (c.announcement.link && !isSafeLink(c.announcement.link)) errors["announcement.link"] = "Use a link on this site";
  if (c.announcement.enabled && !c.announcement.text) errors["announcement.text"] = "Write the announcement or switch it off";

  const camp = c.campaign;
  c.campaign = {
    enabled: camp.enabled === true,
    title: str(camp.title, 90),
    message: str(camp.message, 300),
    productIds: (Array.isArray(camp.productIds) ? camp.productIds : []).filter((x) => typeof x === "string" && UUID.test(x)).slice(0, 24),
    startsAt: iso(camp.startsAt),
    endsAt: iso(camp.endsAt),
    showCountdown: camp.showCountdown === true,
    discountCode: camp.discountCode ? str(camp.discountCode, 32).toUpperCase() || null : null,
    flashSale: {
      enabled: camp.flashSale?.enabled === true,
      title: str(camp.flashSale?.title, 60) || "Flash sale",
      endsAt: iso(camp.flashSale?.endsAt),
      productIds: (Array.isArray(camp.flashSale?.productIds) ? camp.flashSale.productIds : []).filter((x) => typeof x === "string" && UUID.test(x)).slice(0, 12),
    },
  };
  if (c.campaign.enabled && !c.campaign.title) errors["campaign.title"] = "Give the campaign a title";
  if (c.campaign.startsAt && c.campaign.endsAt && Date.parse(c.campaign.endsAt) <= Date.parse(c.campaign.startsAt)) errors["campaign.endsAt"] = "The campaign must end after it starts";
  if (c.campaign.flashSale.enabled && !c.campaign.flashSale.endsAt) errors["campaign.flashSale.endsAt"] = "A flash sale needs an end time";
  if (c.campaign.flashSale.enabled && c.campaign.flashSale.productIds.length === 0) errors["campaign.flashSale.productIds"] = "Pick the flash sale products";
  return { config: c, errors };
}

/**
 * Genuine discounts only: products in a sale campaign (or any flash sale) must have a sale price below
 * their regular price, and the sale must still be running when the campaign ends.
 */
export function genuineDiscountProblems(key: ThemeKey, c: ThemeConfig, products: Product[], variants: ProductVariant[]): Record<string, string> {
  const errors: Record<string, string> = {};
  const check = (ids: string[], until: string | null) => {
    const bad: string[] = [];
    for (const id of ids) {
      const p = products.find((x) => x.id === id);
      if (!p) { bad.push("a deleted product"); continue; }
      const vs = variants.filter((v) => v.product_id === id && v.is_active);
      const reduced = (p.sale_price != null && Number(p.sale_price) < Number(p.price)) || vs.some((v) => v.sale_price != null && Number(v.sale_price) < Number(v.price ?? p.price));
      const at = until ? new Date(Date.parse(until) - 1000) : new Date();
      const windowOk = saleWindowOpen(p, new Date()) || saleWindowOpen(p, at);
      if (!reduced || !windowOk) bad.push(p.name);
    }
    return bad;
  };
  if (c.campaign.enabled && SALE_THEMES.includes(key)) {
    const bad = check(c.campaign.productIds, c.campaign.endsAt);
    if (bad.length) errors["campaign.productIds"] = `These have no real sale price during the campaign: ${bad.join(", ")}. Set a sale price on the product first, or remove them.`;
  }
  if (c.campaign.enabled && c.campaign.flashSale.enabled) {
    const bad = check(c.campaign.flashSale.productIds, c.campaign.flashSale.endsAt);
    if (bad.length) errors["campaign.flashSale.productIds"] = `Flash sale items need a real sale price: ${bad.join(", ")}.`;
  }
  return errors;
}
