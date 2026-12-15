"use client";

import { useState } from "react";
import { saveScheduleAction, setThemeControlAction } from "@/lib/admin/theme-actions";
import { useActionForm } from "./useActionForm";
import { ResultMessage, SubmitButton } from "./FormBits";
import type { ScheduledTheme, ThemeControl } from "@/lib/types";

type ThemeOpt = { key: string; name: string };

export function ThemeControlForm({ control, themes }: { control: ThemeControl; themes: ThemeOpt[] }) {
  const { state, pending, onSubmit } = useActionForm(setThemeControlAction);
  const [mode, setMode] = useState(control.mode);
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <fieldset>
        <legend className="ad-label">How the theme is chosen</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {([["auto", "Follow the schedule", "Seasonal themes switch on and off by date."], ["manual", "Manual override", "Show one theme now, ignoring the schedule."]] as const).map(([v, t, d]) => (
            <label key={v} className={`cursor-pointer rounded-xl border p-3 ${mode === v ? "border-ad-ink ring-1 ring-ad-ink" : "border-ad-line"}`}>
              <span className="flex items-center gap-2 font-medium"><input type="radio" name="mode" value={v} checked={mode === v} onChange={() => setMode(v)} className="size-4 accent-[#2a211b]" /> {t}</span>
              <span className="mt-1 block pl-6 text-xs text-ad-muted">{d}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className={mode === "manual" ? "" : "opacity-50"}>
          <label className="ad-label" htmlFor="tc-manual">Theme to show</label>
          <select id="tc-manual" name="manual_theme" className="ad-input" defaultValue={control.manual_theme ?? ""} disabled={mode !== "manual"}>
            <option value="">Choose…</option>
            {themes.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}
          </select>
          {state.fieldErrors?.manual_theme && <p className="mt-1 text-xs text-ad-bad">{state.fieldErrors.manual_theme}</p>}
        </div>
        <div>
          <label className="ad-label" htmlFor="tc-default">Everyday theme</label>
          <select id="tc-default" name="default_theme" className="ad-input" defaultValue={control.default_theme}>
            {themes.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}
          </select>
          <p className="mt-1 text-xs text-ad-muted">Shown when no scheduled theme is live.</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton pending={pending}>Save</SubmitButton>
        <ResultMessage state={state} />
      </div>
    </form>
  );
}

const toLocal = (iso: string | null | undefined) => (iso ? new Date(Date.parse(iso) + 3600000).toISOString().slice(0, 16) : "");

export function ScheduleForm({ s, themes }: { s?: ScheduledTheme; themes: ThemeOpt[] }) {
  const { state, pending, onSubmit } = useActionForm(saveScheduleAction, { onSuccess: (form) => { if (!s) form?.reset(); } });
  const k = s?.id ?? "new";
  const fe = state.fieldErrors ?? {};
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2" noValidate>
      {s && <input type="hidden" name="id" value={s.id} />}
      <div>
        <label className="ad-label" htmlFor={`sc-name-${k}`}>Name</label>
        <input id={`sc-name-${k}`} name="name" className="ad-input" defaultValue={s?.name} placeholder="Christmas 2027" />
        {fe.name && <p className="mt-1 text-xs text-ad-bad">{fe.name}</p>}
      </div>
      <div>
        <label className="ad-label" htmlFor={`sc-theme-${k}`}>Theme</label>
        <select id={`sc-theme-${k}`} name="theme_key" className="ad-input" defaultValue={s?.theme_key ?? "christmas"}>
          {themes.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}
        </select>
      </div>
      <div>
        <label className="ad-label" htmlFor={`sc-start-${k}`}>Starts (Lagos time)</label>
        <input id={`sc-start-${k}`} name="starts_at" type="datetime-local" className="ad-input" defaultValue={toLocal(s?.starts_at)} />
        {fe.starts_at && <p className="mt-1 text-xs text-ad-bad">{fe.starts_at}</p>}
      </div>
      <div>
        <label className="ad-label" htmlFor={`sc-end-${k}`}>Ends (Lagos time)</label>
        <input id={`sc-end-${k}`} name="ends_at" type="datetime-local" className="ad-input" defaultValue={toLocal(s?.ends_at)} />
        {fe.ends_at && <p className="mt-1 text-xs text-ad-bad">{fe.ends_at}</p>}
      </div>
      <div>
        <label className="ad-label" htmlFor={`sc-pri-${k}`}>Priority (0–100)</label>
        <input id={`sc-pri-${k}`} name="priority" inputMode="numeric" className="ad-input" defaultValue={s?.priority ?? 10} />
        <p className="mt-1 text-xs text-ad-muted">When schedules overlap, the higher number wins.</p>
      </div>
      <label className="flex items-center gap-2 self-center text-sm"><input type="checkbox" name="auto_activate" defaultChecked={s?.auto_activate ?? true} className="size-4 accent-[#8a6a3b]" /> Switch on automatically</label>
      <div className="sm:col-span-2">
        <label className="ad-label" htmlFor={`sc-notes-${k}`}>Notes</label>
        <input id={`sc-notes-${k}`} name="notes" className="ad-input" defaultValue={s?.notes ?? ""} />
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <SubmitButton pending={pending}>{s ? "Save schedule" : "Add schedule"}</SubmitButton>
        <ResultMessage state={state} />
      </div>
    </form>
  );
}

/** Opens the storefront as it will look at a chosen Lagos date and time (admin-only ?__at= preview). */
export function PreviewAtForm() {
  const [v, setV] = useState("");
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!v) return;
        window.open(`/?__at=${encodeURIComponent(new Date(`${v}:00+01:00`).toISOString())}`, "_blank", "noopener");
      }}
    >
      <label className="ad-label" htmlFor="at-date">Date and time (Lagos)</label>
      <input id="at-date" type="datetime-local" className="ad-input" value={v} onChange={(e) => setV(e.target.value)} required />
      <button className="ad-btn ad-btn-outline w-full" disabled={!v}>Open preview</button>
    </form>
  );
}
