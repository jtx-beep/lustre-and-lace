import type { Branding, ScheduledTheme, ThemeControl, ThemeKey } from "../types.ts";
import { FONT_OPTIONS, type FontKey, type ThemeCampaign, type ThemeConfig } from "./definitions.ts";

export interface ActiveThemeResult {
  key: ThemeKey;
  source: "manual" | "schedule" | "default";
  schedule: ScheduledTheme | null;
}

/** A schedule entry is live when auto-activation is on and `now` is inside [starts_at, ends_at). */
export function isScheduleLive(s: ScheduledTheme, now: Date): boolean {
  if (!s.auto_activate) return false;
  const start = Date.parse(s.starts_at);
  const end = Date.parse(s.ends_at);
  const t = now.getTime();
  return t >= start && t < end;
}

/**
 * Decide which theme the storefront shows right now.
 * 1. Manual mode: the admin's chosen theme wins over every schedule.
 * 2. Otherwise the live scheduled campaign with the highest priority (ties: the one that
 *    started most recently, then the one created last).
 * 3. Otherwise the default theme (Light unless the admin changed it).
 * Pure function of its inputs, so it gives the same answer on every request and in the cron job.
 */
export function resolveActiveTheme(control: ThemeControl, schedules: ScheduledTheme[], now: Date): ActiveThemeResult {
  if (control.mode === "manual" && control.manual_theme) {
    return { key: control.manual_theme, source: "manual", schedule: null };
  }
  const live = schedules
    .filter((s) => isScheduleLive(s, now))
    .sort(
      (a, b) =>
        b.priority - a.priority ||
        Date.parse(b.starts_at) - Date.parse(a.starts_at) ||
        Date.parse(b.created_at) - Date.parse(a.created_at),
    );
  if (live[0]) return { key: live[0].theme_key, source: "schedule", schedule: live[0] };
  return { key: control.default_theme ?? "light", source: "default", schedule: null };
}

/** Upcoming and live schedule entries, soonest first (for the admin calendar). */
export function upcomingSchedules(schedules: ScheduledTheme[], now: Date): ScheduledTheme[] {
  return schedules
    .filter((s) => Date.parse(s.ends_at) > now.getTime())
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
}

/** Schedules that overlap another schedule (used to explain priority in the admin). */
export function findOverlaps(schedules: ScheduledTheme[]): Array<[ScheduledTheme, ScheduledTheme]> {
  const out: Array<[ScheduledTheme, ScheduledTheme]> = [];
  for (let i = 0; i < schedules.length; i++) {
    for (let j = i + 1; j < schedules.length; j++) {
      const a = schedules[i];
      const b = schedules[j];
      if (Date.parse(a.starts_at) < Date.parse(b.ends_at) && Date.parse(b.starts_at) < Date.parse(a.ends_at)) out.push([a, b]);
    }
  }
  return out;
}

export interface CampaignWindow {
  live: boolean;
  /** The moment the campaign stops; drives the countdown. null = open-ended (no countdown shown). */
  endsAt: string | null;
}

/**
 * Whether a theme's campaign section should be advertised now. The end date is the campaign's own
 * end date if set, otherwise the end of the schedule entry that activated the theme.
 * Expired campaigns are never advertised as active.
 */
export function campaignWindow(campaign: ThemeCampaign, schedule: ScheduledTheme | null, now: Date): CampaignWindow {
  if (!campaign.enabled) return { live: false, endsAt: null };
  const t = now.getTime();
  if (campaign.startsAt && Date.parse(campaign.startsAt) > t) return { live: false, endsAt: null };
  const endsAt = campaign.endsAt ?? schedule?.ends_at ?? null;
  if (endsAt && Date.parse(endsAt) <= t) return { live: false, endsAt: null };
  return { live: true, endsAt };
}

export function flashSaleLive(campaign: ThemeCampaign, now: Date): boolean {
  const f = campaign.flashSale;
  if (!campaign.enabled || !f.enabled || !f.endsAt) return false;
  return Date.parse(f.endsAt) > now.getTime();
}

/** Apply brand colours (Store Settings) to themes that follow the brand. Campaign themes keep their own palette. */
export function applyBranding(
  config: ThemeConfig,
  branding: Pick<Branding, "primary" | "secondary" | "accent" | "heading_font" | "body_font"> | null,
): ThemeConfig {
  if (!config.useBrandColors || !branding) return config;
  const heading = branding.heading_font in FONT_OPTIONS ? (branding.heading_font as FontKey) : config.fonts.heading;
  const body = branding.body_font in FONT_OPTIONS ? (branding.body_font as FontKey) : config.fonts.body;
  return {
    ...config,
    fonts: { heading, body },
    colors: {
      ...config.colors,
      primary: branding.primary || config.colors.primary,
      secondary: branding.secondary || config.colors.secondary,
      accent: branding.accent || config.colors.accent,
    },
  };
}
