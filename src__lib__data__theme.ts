import "server-only";
import { cache } from "react";
import { publicDb, serviceDb, f } from "../db";
import { normaliseThemeConfig, type ThemeConfig } from "../themes/definitions";
import { applyBranding, campaignWindow, flashSaleLive, resolveActiveTheme, type ActiveThemeResult } from "../themes/resolve";
import { getStoreSettings } from "./settings";
import type { ScheduledTheme, ThemeKey, ThemeSettingsRow } from "../types";

export const listSchedules = cache(async (): Promise<ScheduledTheme[]> => {
  // scheduled_themes is admin-only under RLS; the server reads it with the service role to decide the theme.
  const { rows } = await serviceDb().select<ScheduledTheme>("scheduled_themes", { order: [{ col: "starts_at" }] });
  return rows;
});

export const getPublishedThemes = cache(async (): Promise<Record<ThemeKey, ThemeConfig>> => {
  const { rows } = await publicDb().select<ThemeSettingsRow>("theme_settings");
  const out = {} as Record<ThemeKey, ThemeConfig>;
  for (const key of ["light", "dark", "christmas", "eid", "easter", "independence", "black_friday"] as ThemeKey[]) {
    out[key] = normaliseThemeConfig(key, rows.find((r) => r.key === key)?.published);
  }
  return out;
});

export interface StorefrontTheme extends ActiveThemeResult {
  config: ThemeConfig;
  campaign: { live: boolean; endsAt: string | null; flashLive: boolean };
}

/** The theme every storefront request renders with. Computed from published data only. */
export const getStorefrontTheme = cache(async (nowIso?: string): Promise<StorefrontTheme> => {
  const now = nowIso ? new Date(nowIso) : new Date();
  const [settings, schedules, themes] = await Promise.all([getStoreSettings(), listSchedules(), getPublishedThemes()]);
  const active = resolveActiveTheme(settings.theme_control, schedules, now);
  const config = applyBranding(themes[active.key], settings.branding);
  const win = campaignWindow(config.campaign, active.schedule, now);
  return { ...active, config, campaign: { ...win, flashLive: flashSaleLive(config.campaign, now) } };
});
