import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { serviceDb, f } from "../db";
import { getSessionUser } from "../auth/session";
import { getStorefrontTheme, getPublishedThemes, type StorefrontTheme } from "./theme";
import { getStoreSettings } from "./settings";
import { normaliseThemeConfig, THEME_KEYS, THEME_NAMES } from "../themes/definitions";
import { applyBranding, campaignWindow, flashSaleLive } from "../themes/resolve";
import type { DraftRow, ThemeKey } from "../types";

export interface ResolvedTheme extends StorefrontTheme {
  preview: { label: string } | null;
}

/**
 * The theme for this request. Admins can preview any theme (and its unpublished draft) with
 * ?__preview=<theme>&draft=1&at=<iso>; the proxy turns that into the x-ll-preview header.
 * Everyone else always gets the published, schedule-resolved theme.
 */
export const resolveStorefrontTheme = cache(async (): Promise<ResolvedTheme> => {
  const h = await headers();
  const raw = h.get("x-ll-preview");
  if (raw) {
    const user = await getSessionUser();
    if (user?.role === "admin") {
      const params = new URLSearchParams(raw);
      const key = params.get("theme") as ThemeKey | null;
      const at = params.get("at");
      const atDate = at && !Number.isNaN(Date.parse(at)) ? new Date(at) : null;
      if (key && THEME_KEYS.includes(key)) {
        const useDraft = params.get("draft") === "1";
        const [settings, themes, draft] = await Promise.all([
          getStoreSettings(),
          getPublishedThemes(),
          useDraft ? serviceDb().first<DraftRow>("drafts", [f.eq("scope", "theme"), f.eq("key", key)]) : Promise.resolve(null),
        ]);
        const config = applyBranding(draft ? normaliseThemeConfig(key, draft.data) : themes[key], settings.branding);
        const now = atDate ?? new Date();
        const win = campaignWindow(config.campaign, null, now);
        return {
          key,
          source: "manual",
          schedule: null,
          config,
          campaign: { ...win, flashLive: flashSaleLive(config.campaign, now) },
          preview: { label: `${THEME_NAMES[key]}${draft ? " (unpublished draft)" : ""}` },
        };
      }
      if (atDate) {
        return { ...(await getStorefrontTheme(atDate.toISOString())), preview: { label: `the site as it will look on ${atDate.toLocaleString("en-NG", { timeZone: "Africa/Lagos" })}` } };
      }
    }
  }
  return { ...(await getStorefrontTheme()), preview: null };
});
