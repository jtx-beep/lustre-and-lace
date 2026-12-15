// Unit tests for the pure business rules: theme scheduling, campaigns, genuine discounts, pricing,
// shipping and input safety. Run: npm run test:unit
import { test } from "node:test";
import assert from "node:assert/strict";
import { campaignWindow, findOverlaps, flashSaleLive, isScheduleLive, resolveActiveTheme } from "../src/lib/themes/resolve.ts";
import { DEFAULT_THEMES, normaliseThemeConfig } from "../src/lib/themes/definitions.ts";
import { contrastRatio } from "../src/lib/themes/css.ts";
import { evaluateDiscount, orderTotals, priceFor, saleWindowOpen, shippingQuote } from "../src/lib/pricing.ts";
import { genuineDiscountProblems, validateThemeConfig } from "../src/lib/admin/theme-validate.ts";
import { isSafeLink, sanitizeContent } from "../src/lib/admin/content-sanitize.ts";
import { isAllowedImageUrl, isoToLagosLocal, lagosLocalToIso, slugify } from "../src/lib/admin/validate.ts";
import type { DiscountCode, Product, ProductVariant, ScheduledTheme, ShippingSettings, ShippingZone, ThemeControl } from "../src/lib/types.ts";

const at = (s: string) => new Date(s);
const sched = (over: Partial<ScheduledTheme>): ScheduledTheme =>
  ({
    id: crypto.randomUUID(), name: "s", theme_key: "christmas", starts_at: "2026-12-01T00:00:00Z", ends_at: "2027-01-01T00:00:00Z",
    priority: 10, auto_activate: true, notes: null, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z", ...over,
  }) as ScheduledTheme;
const auto: ThemeControl = { mode: "auto", manual_theme: null, default_theme: "light" };

// ---------------------------------------------------------------- scheduler
test("schedule window is start-inclusive and end-exclusive", () => {
  const s = sched({});
  assert.equal(isScheduleLive(s, at("2026-11-30T23:59:59Z")), false);
  assert.equal(isScheduleLive(s, at("2026-12-01T00:00:00Z")), true);
  assert.equal(isScheduleLive(s, at("2027-01-01T00:00:00Z")), false);
  assert.equal(isScheduleLive({ ...s, auto_activate: false }, at("2026-12-10T00:00:00Z")), false);
});

test("default theme when nothing is scheduled", () => {
  assert.deepEqual(resolveActiveTheme(auto, [], at("2026-06-01T00:00:00Z")), { key: "light", source: "default", schedule: null });
  assert.equal(resolveActiveTheme({ ...auto, default_theme: "dark" }, [], at("2026-06-01T00:00:00Z")).key, "dark");
});

test("higher priority wins when schedules overlap", () => {
  const xmas = sched({ theme_key: "christmas", priority: 50 });
  const bf = sched({ theme_key: "black_friday", priority: 80, starts_at: "2026-12-05T00:00:00Z", ends_at: "2026-12-08T00:00:00Z" });
  assert.equal(resolveActiveTheme(auto, [xmas, bf], at("2026-12-06T00:00:00Z")).key, "black_friday");
  assert.equal(resolveActiveTheme(auto, [xmas, bf], at("2026-12-09T00:00:00Z")).key, "christmas");
  assert.equal(findOverlaps([xmas, bf]).length, 1);
});

test("equal priority: the one that started later wins", () => {
  const a = sched({ theme_key: "christmas", priority: 50 });
  const b = sched({ theme_key: "dark", priority: 50, starts_at: "2026-12-20T00:00:00Z", ends_at: "2026-12-22T00:00:00Z" });
  assert.equal(resolveActiveTheme(auto, [a, b], at("2026-12-21T00:00:00Z")).key, "dark");
});

test("manual override beats every schedule", () => {
  const r = resolveActiveTheme({ mode: "manual", manual_theme: "eid", default_theme: "light" }, [sched({ priority: 100 })], at("2026-12-10T00:00:00Z"));
  assert.deepEqual([r.key, r.source], ["eid", "manual"]);
});

// ---------------------------------------------------------------- campaigns
test("expired or not-yet-started campaigns are never live", () => {
  const c = { ...DEFAULT_THEMES.black_friday.campaign, enabled: true, startsAt: "2026-11-27T00:00:00Z", endsAt: "2026-11-30T23:00:00Z" };
  assert.equal(campaignWindow(c, null, at("2026-11-26T00:00:00Z")).live, false);
  assert.deepEqual(campaignWindow(c, null, at("2026-11-28T00:00:00Z")), { live: true, endsAt: "2026-11-30T23:00:00Z" });
  assert.equal(campaignWindow(c, null, at("2026-12-01T00:00:00Z")).live, false);
  assert.equal(campaignWindow({ ...c, enabled: false }, null, at("2026-11-28T00:00:00Z")).live, false);
});

test("campaign without its own end date counts down to its schedule's end", () => {
  const c = { ...DEFAULT_THEMES.christmas.campaign, enabled: true, startsAt: null, endsAt: null };
  assert.equal(campaignWindow(c, sched({}), at("2026-12-10T00:00:00Z")).endsAt, "2027-01-01T00:00:00Z");
});

test("flash sale needs an end time in the future", () => {
  const c = { ...DEFAULT_THEMES.black_friday.campaign, enabled: true, flashSale: { enabled: true, title: "f", endsAt: "2026-11-28T12:00:00Z", productIds: [] } };
  assert.equal(flashSaleLive(c, at("2026-11-28T11:00:00Z")), true);
  assert.equal(flashSaleLive(c, at("2026-11-28T12:00:00Z")), false);
  assert.equal(flashSaleLive({ ...c, flashSale: { ...c.flashSale, endsAt: null } }, at("2026-11-28T11:00:00Z")), false);
});

// ---------------------------------------------------------------- genuine discounts
const product = (over: Partial<Product>): Product =>
  ({ id: crypto.randomUUID(), name: "Wig", price: 200000, sale_price: null, sale_starts_at: null, sale_ends_at: null, is_published: true, ...over }) as Product;

test("Black Friday cannot feature products without a real sale price", () => {
  const real = product({ name: "Real", sale_price: 150000 });
  const fake = product({ name: "Fake", sale_price: 200000 });
  const none = product({ name: "None" });
  const cfg = structuredClone(DEFAULT_THEMES.black_friday);
  cfg.campaign = { ...cfg.campaign, enabled: true, productIds: [real.id, fake.id, none.id], endsAt: null };
  const errs = genuineDiscountProblems("black_friday", cfg, [real, fake, none], []);
  assert.match(errs["campaign.productIds"], /Fake, None/);
  assert.doesNotMatch(errs["campaign.productIds"], /Real/);
  cfg.campaign.productIds = [real.id];
  assert.deepEqual(genuineDiscountProblems("black_friday", cfg, [real], []), {});
});

test("a sale that ends before the campaign starts is not genuine", () => {
  const p = product({ sale_price: 100000, sale_ends_at: "2026-01-01T00:00:00Z" });
  const cfg = structuredClone(DEFAULT_THEMES.black_friday);
  cfg.campaign = { ...cfg.campaign, enabled: true, productIds: [p.id], endsAt: "2026-11-30T00:00:00Z" };
  assert.ok(genuineDiscountProblems("black_friday", cfg, [p], [])["campaign.productIds"]);
});

test("a variant-level reduction counts as genuine", () => {
  const p = product({});
  const v = { id: "v", product_id: p.id, price: 220000, sale_price: 180000, is_active: true } as ProductVariant;
  const cfg = structuredClone(DEFAULT_THEMES.black_friday);
  cfg.campaign = { ...cfg.campaign, enabled: true, productIds: [p.id] };
  assert.deepEqual(genuineDiscountProblems("black_friday", cfg, [p], [v]), {});
});

test("theme validation rejects bad colours, unsafe links and outside images", () => {
  const bad = structuredClone(DEFAULT_THEMES.light) as unknown as Record<string, any>;
  bad.colors.primary = "red;}body{display:none";
  bad.banner = { ...bad.banner, ctaHref: "javascript:alert(1)", imageUrl: "https://evil.example/x.jpg" };
  const { config, errors } = validateThemeConfig("light", bad);
  assert.ok(errors["colors.primary"] && errors["banner.ctaHref"] && errors["banner.imageUrl"]);
  assert.equal(config.colors.primary, DEFAULT_THEMES.light.colors.primary, "an invalid colour falls back to the default");
});

test("stored theme configs missing new fields are filled from defaults", () => {
  const c = normaliseThemeConfig("eid", { colors: { primary: "#123456" } });
  assert.equal(c.colors.primary, "#123456");
  assert.equal(c.colors.background, DEFAULT_THEMES.eid.colors.background);
  assert.deepEqual(c.campaign.flashSale, DEFAULT_THEMES.eid.campaign.flashSale);
});

test("every default theme keeps body and button text readable", () => {
  for (const [key, t] of Object.entries(DEFAULT_THEMES)) {
    assert.ok(contrastRatio(t.colors.text, t.colors.background) >= 4.5, `${key}: text on background`);
    assert.ok(contrastRatio(t.colors.primaryText, t.colors.primary) >= 4.5, `${key}: button text`);
    assert.ok(contrastRatio(t.colors.heroText, t.colors.heroBackground) >= 4.5, `${key}: hero text`);
  }
});

// ---------------------------------------------------------------- pricing
test("sale price only applies inside its window and below the regular price", () => {
  const p = product({ sale_price: 150000, sale_starts_at: "2026-12-01T00:00:00Z", sale_ends_at: "2026-12-31T00:00:00Z" });
  assert.equal(saleWindowOpen(p, at("2026-11-30T00:00:00Z")), false);
  assert.equal(priceFor(p, null, at("2026-12-10T00:00:00Z")).current, 150000);
  assert.equal(priceFor(p, null, at("2027-01-02T00:00:00Z")).current, 200000);
  assert.equal(priceFor({ ...p, sale_price: 250000 }, null, at("2026-12-10T00:00:00Z")).onSale, false);
});

const code = (over: Partial<DiscountCode>): DiscountCode =>
  ({ code: "TEST", type: "percentage", value: 10, is_active: true, starts_at: null, expires_at: null, usage_limit: null, used_count: 0, min_subtotal: 0, applies_to: "all", product_ids: [], ...over }) as DiscountCode;
const lines = [{ productId: "a", variantId: null, quantity: 2, unitPrice: 50000 }, { productId: "b", variantId: null, quantity: 1, unitPrice: 100000 }];

test("discount codes respect expiry, limits, minimum spend and product scope", () => {
  const now = at("2026-12-10T00:00:00Z");
  assert.deepEqual(evaluateDiscount(code({}), lines, 200000, now), { ok: true, amount: 20000, code: "TEST", label: "10% off" });
  assert.equal(evaluateDiscount(code({ expires_at: "2026-12-01T00:00:00Z" }), lines, 200000, now).ok, false);
  assert.equal(evaluateDiscount(code({ usage_limit: 5, used_count: 5 }), lines, 200000, now).ok, false);
  assert.equal(evaluateDiscount(code({ min_subtotal: 300000 }), lines, 200000, now).ok, false);
  const scoped = evaluateDiscount(code({ applies_to: "products", product_ids: ["b"] }), lines, 200000, now);
  assert.ok(scoped.ok && scoped.amount === 10000);
  const fixed = evaluateDiscount(code({ type: "fixed", value: 999999 }), lines, 200000, now);
  assert.ok(fixed.ok && fixed.amount === 200000, "a fixed discount never exceeds the bag");
});

test("order totals never go negative", () => {
  assert.deepEqual(orderTotals(100000, 150000, 5000), { subtotal: 100000, discount: 100000, shipping: 5000, total: 5000 });
});

// ---------------------------------------------------------------- shipping
const zones = [
  { id: "z1", name: "Lagos", states: ["Lagos"], base_fee: 3500, city_fees: [{ city: "Ikorodu", fee: 5000 }], eta_min_days: 1, eta_max_days: 2, is_active: true, sort_order: 1 },
  { id: "z2", name: "South West", states: ["Ogun", "Oyo"], base_fee: 6000, city_fees: [], eta_min_days: 2, eta_max_days: 4, is_active: true, sort_order: 2 },
] as ShippingZone[];
const ship = {
  free_shipping_threshold: 500000, fallback_fee: null, fallback_eta: "",
  pickup: { enabled: true, address: "Lekki", eta: "Same day" },
  express: { enabled: true, extra_fee: 4000, eta: "Same day", states: ["Lagos"] },
} as unknown as ShippingSettings;

test("shipping uses zone, city override, free threshold and express rules", () => {
  const q = (state: string, city: string, method: "standard" | "express" | "pickup", amount = 100000) => shippingQuote({ state, city, method, amount, zones, settings: ship });
  assert.deepEqual(q("Lagos", "Ikeja", "standard"), { ok: true, fee: 3500, eta: "1–2 working days", freeShippingApplied: false, zoneName: "Lagos" });
  assert.equal((q("lagos", "ikorodu", "standard") as { fee: number }).fee, 5000);
  assert.equal((q("Lagos", "", "standard", 600000) as { fee: number }).fee, 0);
  assert.equal((q("Lagos", "", "express") as { fee: number }).fee, 7500);
  assert.equal(q("Oyo", "", "express").ok, false);
  assert.equal(q("Kano", "", "standard").ok, false);
  assert.equal((q("Kano", "", "pickup") as { fee: number }).fee, 0);
});

// ---------------------------------------------------------------- input safety
test("links: internal paths and known social hosts only", () => {
  for (const ok of ["/shop", "https://wa.me/2348031234567", "https://www.instagram.com/x", "mailto:hi@example.com", "tel:+2348031234567"]) assert.ok(isSafeLink(ok), ok);
  for (const bad of ["javascript:alert(1)", "//evil.com", "/\\evil.com", "https://evil.com", "http://instagram.com/x", "https://instagram.com.evil.com"]) assert.equal(isSafeLink(bad), false, bad);
});

test("images: site paths only, no traversal or other hosts", () => {
  assert.ok(isAllowedImageUrl("/images/products/a.jpg"));
  assert.ok(isAllowedImageUrl("/media/2026-12/abc.png"));
  for (const bad of ["//evil.com/a.jpg", "/images/../../etc/passwd", "https://evil.com/a.jpg", "/a.jpg?x=<script>"]) assert.equal(isAllowedImageUrl(bad), false, bad);
});

test("content sanitiser drops unknown keys and flags half-filled buttons", () => {
  const base = { title: "", cta: { label: "", href: "" }, items: [{ q: "" }] };
  const { value, errors } = sanitizeContent(base, { title: "Hi", evil: "<script>", cta: { label: "Shop", href: "" }, items: [{ q: "A", x: 1 }] });
  assert.deepEqual(Object.keys(value as object).sort(), ["cta", "items", "title"]);
  assert.deepEqual((value as { items: unknown[] }).items, [{ q: "A" }]);
  assert.ok(Object.keys(errors).some((k) => k.startsWith("cta")));
});

test("Lagos time conversions round-trip and reject junk", () => {
  assert.equal(lagosLocalToIso("2026-12-24T09:00"), "2026-12-24T08:00:00.000Z");
  assert.equal(isoToLagosLocal("2026-12-24T08:00:00.000Z"), "2026-12-24T09:00");
  assert.equal(lagosLocalToIso("tomorrow"), null);
  assert.equal(slugify("Adaeze Silk-Press Bob 12\""), "adaeze-silk-press-bob-12");
});

test("seasonal hero: outside images refused, old stored themes get the default hero", () => {
  const bad = structuredClone(DEFAULT_THEMES.christmas);
  bad.hero.imageUrl = "https://evil.example/x.jpg";
  assert.ok(validateThemeConfig("christmas", bad).errors["hero.imageUrl"]);
  const empty = structuredClone(DEFAULT_THEMES.eid);
  empty.hero = { enabled: true, imageUrl: null, kicker: "", title: "", subtitle: "" };
  assert.ok(validateThemeConfig("eid", empty).errors["hero.imageUrl"], "an enabled hero needs a picture or a title");
  const old = normaliseThemeConfig("easter", { colors: {} });
  assert.equal(old.hero.imageUrl, "/images/seasonal/easter-hero.jpg");
  assert.equal(normaliseThemeConfig("light", {}).hero.enabled, false);
});
