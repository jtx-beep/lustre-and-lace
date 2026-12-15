import "server-only";
import { f, type Db } from "../db";
import { resolveActiveTheme } from "../themes/resolve";
import { mergeContent } from "../content";
import { DEFAULT_THEME_CONTROL } from "../settings-defaults";
import type { ScheduledTheme, StoreSettings } from "../types";

/** Recomputes and stores which theme is live (also run daily by the cron job). Returns the active key. */
export async function recomputeThemeState(db: Db, now = new Date()) {
  const [settings, schedules] = await Promise.all([
    db.first<StoreSettings>("store_settings", [f.eq("id", 1)]),
    db.select<ScheduledTheme>("scheduled_themes", {}).then((r) => r.rows),
  ]);
  const control = mergeContent(DEFAULT_THEME_CONTROL, settings?.theme_control);
  const active = resolveActiveTheme(control, schedules, now);
  const state = { active_key: active.key, source: active.source, schedule_id: active.schedule?.id ?? null, computed_at: now.toISOString() };
  const changed = settings?.theme_state?.active_key !== state.active_key || settings?.theme_state?.schedule_id !== state.schedule_id;
  await db.update("store_settings", [f.eq("id", 1)], { theme_state: state });
  return { ...state, changed };
}

