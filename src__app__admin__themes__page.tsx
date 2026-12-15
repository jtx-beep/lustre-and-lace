import Link from "next/link";
import { getStoreSettings } from "@/lib/data/settings";
import { getPublishedThemes, getStorefrontTheme, listSchedules } from "@/lib/data/theme";
import { serviceDb, f } from "@/lib/db";
import { deleteScheduleAction } from "@/lib/admin/theme-actions";
import { findOverlaps, isScheduleLive } from "@/lib/themes/resolve";
import { THEME_KEYS, THEME_NAMES } from "@/lib/themes/definitions";
import { Badge, Card, PageHeader } from "@/components/admin/ui";
import { PreviewAtForm, ScheduleForm, ThemeControlForm } from "@/components/admin/ThemeControls";
import { ConfirmButton } from "@/components/admin/FormBits";
import type { DraftRow, ScheduledTheme } from "@/lib/types";

export const metadata = { title: "Themes" };

const dt = (s: string) => new Date(s).toLocaleString("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });

export default async function AdminThemes() {
  const now = new Date();
  const [settings, active, themes, schedules, drafts] = await Promise.all([
    getStoreSettings(),
    getStorefrontTheme(),
    getPublishedThemes(),
    listSchedules(),
    serviceDb().select<DraftRow>("drafts", { filters: [f.eq("scope", "theme")] }).then((r) => r.rows),
  ]);
  const opts = THEME_KEYS.map((k) => ({ key: k, name: THEME_NAMES[k] }));
  const overlaps = findOverlaps(schedules.filter((s) => s.auto_activate && Date.parse(s.ends_at) > now.getTime()));
  const winner = (a: ScheduledTheme, b: ScheduledTheme) => (b.priority > a.priority || (b.priority === a.priority && Date.parse(b.starts_at) > Date.parse(a.starts_at)) ? b : a);
  const current = schedules.filter((s) => Date.parse(s.ends_at) > now.getTime()).sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const past = schedules.filter((s) => Date.parse(s.ends_at) <= now.getTime()).sort((a, b) => Date.parse(b.ends_at) - Date.parse(a.ends_at));

  return (
    <>
      <PageHeader title="Themes" description="Seven looks for the storefront. Edit a theme, preview it, then publish. Schedules switch seasonal themes on and off by date." />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
        <Card title="Live now">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <span className="flex gap-1">
              {(["heroBackground", "primary", "secondary", "background"] as const).map((c) => <span key={c} className="size-6 rounded-full border border-black/10" style={{ background: active.config.colors[c] }} />)}
            </span>
            <span className="text-xl font-medium">{THEME_NAMES[active.key]}</span>
            <Badge tone={active.source === "manual" ? "warn" : active.source === "schedule" ? "brand" : "neutral"}>
              {active.source === "manual" ? "Manual override" : active.source === "schedule" ? `Scheduled: ${active.schedule?.name}` : "Everyday theme"}
            </Badge>
          </div>
          {active.campaign.live && active.campaign.endsAt && <p className="mb-4 text-sm text-ad-muted">Campaign countdown ends {dt(active.campaign.endsAt)}.</p>}
          <ThemeControlForm control={settings.theme_control} themes={opts} />
        </Card>
        <Card title="Preview the store on a date" description="See which theme and campaign visitors will get at a future moment.">
          <PreviewAtForm />
        </Card>
      </div>

      <h2 className="mb-3 mt-8 font-heading text-xl">Theme designs</h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {THEME_KEYS.map((k) => {
          const c = themes[k].colors;
          return (
            <li key={k}>
              <Link href={`/admin/themes/${k}`} className="ad-card block overflow-hidden transition-shadow hover:shadow-md">
                <div className="flex h-20" style={{ background: c.heroBackground }}>
                  <div className="m-auto flex gap-1.5">
                    {[c.primary, c.secondary, c.accent, c.background].map((x, i) => <span key={i} className="size-5 rounded-full border border-white/30" style={{ background: x }} />)}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 p-3">
                  <span className="mr-auto font-medium">{THEME_NAMES[k]}</span>
                  {active.key === k && <Badge tone="ok">Live</Badge>}
                  {drafts.some((d) => d.key === k) && <Badge tone="info">Draft</Badge>}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>

      <h2 className="mb-3 mt-8 font-heading text-xl">Schedule</h2>
      {overlaps.length > 0 && (
        <div className="mb-3 rounded-lg bg-[#fbf3e3] px-4 py-3 text-sm text-[#5e4614]">
          <p className="font-medium">Overlapping schedules</p>
          <ul className="mt-1 list-disc pl-5">
            {overlaps.map(([a, b]) => <li key={a.id + b.id}>{a.name} and {b.name} overlap. {winner(a, b).name} wins while both are live (priority {Math.max(a.priority, b.priority)}).</li>)}
          </ul>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
        <Card title="Upcoming and live">
          {current.length === 0 ? <p className="text-sm text-ad-muted">Nothing scheduled.</p> : (
            <ul className="space-y-3">
              {current.map((s) => (
                <li key={s.id} className="rounded-xl border border-ad-line">
                  <details>
                    <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 p-3 [&::-webkit-details-marker]:hidden">
                      <span className="min-w-0 flex-1 basis-full sm:basis-auto">
                        <span className="block font-medium">{s.name}</span>
                        <span className="block text-xs text-ad-muted">{THEME_NAMES[s.theme_key]}, {dt(s.starts_at)} to {dt(s.ends_at)}</span>
                      </span>
                      <span className="text-xs text-ad-muted">Priority {s.priority}</span>
                      {!s.auto_activate ? <Badge>Paused</Badge> : isScheduleLive(s, now) ? <Badge tone="ok">Live</Badge> : <Badge tone="info">Upcoming</Badge>}
                      <span className="text-sm text-ad-brand">Edit</span>
                    </summary>
                    <div className="border-t border-ad-line p-3">
                      <ScheduleForm s={s} themes={opts} />
                      <form action={deleteScheduleAction} className="mt-3 border-t border-ad-line pt-3">
                        <input type="hidden" name="id" value={s.id} />
                        <ConfirmButton message={`Delete the schedule “${s.name}”?`}>Delete schedule</ConfirmButton>
                      </form>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          )}
          {past.length > 0 && (
            <details className="mt-4 text-sm">
              <summary className="cursor-pointer text-ad-muted">{past.length} finished</summary>
              <ul className="mt-2 space-y-1 text-ad-muted">{past.map((s) => <li key={s.id}>{s.name} ({THEME_NAMES[s.theme_key]}), ended {dt(s.ends_at)}</li>)}</ul>
            </details>
          )}
        </Card>
        <Card title="Add a schedule"><ScheduleForm themes={opts} /></Card>
      </div>
    </>
  );
}
