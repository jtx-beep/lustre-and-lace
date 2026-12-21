import "server-only";
import { cache } from "react";
import { publicDb, serviceDb, f } from "../db";
import { isContentPreview } from "./content-preview";
import { DEFAULT_CONTENT, mergeContent, type ContentKey, type ContentMap } from "../content";
import { DEFAULT_BRANDING, DEFAULT_BUSINESS, DEFAULT_SHIPPING, DEFAULT_THEME_CONTROL } from "../settings-defaults";
import type { DraftRow, PromoBanner, ShippingZone, StoreSettings, WebsiteContentRow } from "../types";

export const getStoreSettings = cache(async (): Promise<StoreSettings> => {
  const row = await publicDb().first<StoreSettings>("store_settings", [f.eq("id", 1)]);
  return {
    id: 1,
    business: mergeContent(DEFAULT_BUSINESS, row?.business),
    branding: mergeContent(DEFAULT_BRANDING, row?.branding),
    shipping: mergeContent(DEFAULT_SHIPPING, row?.shipping),
    theme_control: mergeContent(DEFAULT_THEME_CONTROL, row?.theme_control),
    theme_state: row?.theme_state ?? {},
    updated_at: row?.updated_at ?? new Date(0).toISOString(),
  };
});

/** Published content for the storefront. Drafts are only read for an admin previewing with ?__content=draft. */
export const getContent = cache(async <K extends ContentKey>(key: K): Promise<ContentMap[K]> => {
  if (await isContentPreview()) {
    const draft = await serviceDb().first<DraftRow>("drafts", [f.eq("scope", "content"), f.eq("key", key)]);
    if (draft) return mergeContent(DEFAULT_CONTENT[key], draft.data);
  }
  const row = await publicDb().first<WebsiteContentRow>("website_content", [f.eq("key", key)]);
  return mergeContent(DEFAULT_CONTENT[key], row?.data);
});

/** Admin: the working copy (draft if one exists, else the published version). */
export async function getContentForEditing<K extends ContentKey>(key: K) {
  const db = serviceDb();
  const [draft, published] = await Promise.all([
    db.first<DraftRow>("drafts", [f.eq("scope", "content"), f.eq("key", key)]),
    db.first<WebsiteContentRow>("website_content", [f.eq("key", key)]),
  ]);
  const publishedData = mergeContent(DEFAULT_CONTENT[key], published?.data);
  return {
    data: draft ? mergeContent(DEFAULT_CONTENT[key], draft.data) : publishedData,
    published: publishedData,
    hasDraft: !!draft,
    draftUpdatedAt: draft?.updated_at ?? null,
    publishedAt: published?.published_at ?? null,
  };
}

export const getShippingZones = cache(async (): Promise<ShippingZone[]> => {
  const { rows } = await publicDb().select<ShippingZone>("shipping_zones", { filters: [f.eq("is_active", true)], order: [{ col: "sort_order" }] });
  return rows.map((z) => ({ ...z, base_fee: Number(z.base_fee), city_fees: (z.city_fees ?? []).map((c) => ({ city: c.city, fee: Number(c.fee) })) }));
});

/** Promo banners that are switched on and inside their date window right now. */
export const getActiveBanners = cache(async (placement: PromoBanner["placement"]): Promise<PromoBanner[]> => {
  const { rows } = await publicDb().select<PromoBanner>("promo_banners", {
    filters: [f.eq("is_active", true), f.eq("placement", placement)],
    order: [{ col: "sort_order" }],
  });
  const t = Date.now();
  return rows.filter((b) => (!b.starts_at || Date.parse(b.starts_at) <= t) && (!b.ends_at || Date.parse(b.ends_at) > t));
});
