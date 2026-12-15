"use client";

import { useState } from "react";
import { saveSettingsAction } from "@/lib/admin/settings-actions";
import { FONT_OPTIONS } from "@/lib/themes/definitions";
import { contrastRatio } from "@/lib/themes/css";
import { useActionForm } from "./useActionForm";
import { ResultMessage, SubmitButton } from "./FormBits";
import { MediaPickerButton } from "./MediaPicker";
import type { Branding, BusinessInfo } from "@/lib/types";

function ImageField({ label, name, value, onChange, hint }: { label: string; name: string; value: string; onChange: (v: string) => void; hint: string }) {
  return (
    <div>
      <p className="ad-label">{label}</p>
      <input type="hidden" name={name} value={value} />
      <div className="flex items-center gap-3">
        <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-lg border border-ad-line bg-[repeating-conic-gradient(#f1ede8_0%_25%,#fff_0%_50%)] bg-[length:12px_12px]">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="" className="max-h-full max-w-full object-contain" />
          ) : <span className="text-[0.65rem] text-ad-muted">None</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          <MediaPickerButton label={value ? "Change" : "Choose"} onPick={onChange} />
          {value && <button type="button" className="text-sm text-ad-muted underline" onClick={() => onChange("")}>Remove</button>}
        </div>
      </div>
      <p className="mt-1 text-xs text-ad-muted">{hint}</p>
    </div>
  );
}

function ColourField({ label, name, value, onChange, error }: { label: string; name: string; value: string; onChange: (v: string) => void; error?: string }) {
  const valid = /^#[0-9a-fA-F]{6}$/.test(value);
  const onWhite = valid ? contrastRatio(value, "#ffffff") : 0;
  const onCream = valid ? contrastRatio(value, "#1e1511") : 0;
  return (
    <div>
      <label className="ad-label" htmlFor={`col-${name}`}>{label}</label>
      <div className="flex items-center gap-2">
        <input type="color" aria-label={`${label} picker`} value={valid ? value : "#000000"} onChange={(e) => onChange(e.target.value.toUpperCase())} className="h-10 w-12 cursor-pointer rounded-lg border border-ad-line bg-white p-1" />
        <input id={`col-${name}`} name={name} className="ad-input font-mono uppercase" value={value} onChange={(e) => onChange(e.target.value)} maxLength={7} />
      </div>
      {error ? <p className="mt-1 text-xs text-ad-bad">{error}</p> : valid && (
        <p className={`mt-1 text-xs ${Math.max(onWhite, onCream) < 3 ? "text-ad-warn" : "text-ad-muted"}`}>
          Contrast {onWhite.toFixed(1)}:1 with white, {onCream.toFixed(1)}:1 with espresso{Math.max(onWhite, onCream) < 3 ? ". Too faint for text or buttons." : ""}
        </p>
      )}
    </div>
  );
}

export function SettingsForm({ business, branding }: { business: BusinessInfo; branding: Branding }) {
  const { state, pending, onSubmit } = useActionForm(saveSettingsAction);
  const [logo, setLogo] = useState(branding.logo_url ?? "");
  const [logoDark, setLogoDark] = useState(branding.logo_dark_url ?? "");
  const [favicon, setFavicon] = useState(branding.favicon_url ?? "");
  const [colours, setColours] = useState({ primary: branding.primary, secondary: branding.secondary, accent: branding.accent });
  const fe = state.fieldErrors ?? {};
  const E = ({ k }: { k: string }) => (fe[k] ? <p className="mt-1 text-xs text-ad-bad">{fe[k]}</p> : null);
  const text = (k: keyof BusinessInfo, label: string, opts: { type?: string; hint?: string; placeholder?: string } = {}) => (
    <div>
      <label className="ad-label" htmlFor={`s-${k}`}>{label}</label>
      <input id={`s-${k}`} name={k} type={opts.type ?? "text"} className="ad-input" defaultValue={String(business[k] ?? "")} placeholder={opts.placeholder} />
      {fe[`business.${k}`] ? <E k={`business.${k}`} /> : opts.hint && <p className="mt-1 text-xs text-ad-muted">{opts.hint}</p>}
    </div>
  );
  const fonts = (role: "display" | "text") => Object.entries(FONT_OPTIONS).filter(([, v]) => v.role === role);

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <section className="ad-card p-4 sm:p-5">
        <h2 className="mb-4 font-medium">Business details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {text("store_name", "Store name")}
          {text("tagline", "Tagline", { hint: "Shown in browser tabs and search results." })}
          <div className="sm:col-span-2">
            <label className="ad-label" htmlFor="s-description">Short description</label>
            <textarea id="s-description" name="description" rows={2} className="ad-input" defaultValue={business.description} maxLength={300} />
          </div>
          {text("contact_email", "Customer email", { type: "email" })}
          {text("whatsapp", "WhatsApp number", { hint: "Used for the WhatsApp button and order help links.", placeholder: "0803 123 4567 or +234…" })}
          {text("phone", "Phone (as shown)")}
          {text("service_hours", "Opening hours")}
          <div className="sm:col-span-2">{text("address", "Studio address")}</div>
        </div>
        <h3 className="mb-3 mt-6 text-sm font-medium">Social links</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          {(["instagram", "tiktok", "facebook", "x", "youtube"] as const).map((k) => (
            <div key={k}>
              <label className="ad-label" htmlFor={`so-${k}`}>{k === "x" ? "X" : k[0].toUpperCase() + k.slice(1)}</label>
              <input id={`so-${k}`} name={k} className="ad-input" defaultValue={business.social[k] ?? ""} placeholder={`https://${k === "x" ? "x" : k}.com/…`} />
              <E k={`business.social.${k}`} />
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-ad-muted">Leave a link empty to hide that icon.</p>
      </section>

      <section className="ad-card p-4 sm:p-5">
        <h2 className="mb-1 font-medium">Logo and icon</h2>
        <p className="mb-4 text-sm text-ad-muted">Without a logo, the store name is set in the heading font.</p>
        <div className="grid gap-5 sm:grid-cols-3">
          <ImageField label="Logo" name="logo_url" value={logo} onChange={setLogo} hint="For light backgrounds. PNG or WebP with transparency." />
          <ImageField label="Logo for dark backgrounds" name="logo_dark_url" value={logoDark} onChange={setLogoDark} hint="Used by the Dark and Black Friday themes." />
          <ImageField label="Browser tab icon" name="favicon_url" value={favicon} onChange={setFavicon} hint="Square PNG, at least 64×64." />
        </div>
        <E k="branding.logo_url" />
      </section>

      <section className="ad-card p-4 sm:p-5">
        <h2 className="mb-1 font-medium">Brand colours and fonts</h2>
        <p className="mb-4 text-sm text-ad-muted">Themes set to “use brand colours” (Light and Dark by default) pick these up. Seasonal themes keep their own palettes.</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <ColourField label="Primary (buttons)" name="primary" value={colours.primary} onChange={(v) => setColours((c) => ({ ...c, primary: v }))} error={fe["branding.primary"]} />
          <ColourField label="Secondary (bands)" name="secondary" value={colours.secondary} onChange={(v) => setColours((c) => ({ ...c, secondary: v }))} error={fe["branding.secondary"]} />
          <ColourField label="Accent (prices, badges)" name="accent" value={colours.accent} onChange={(v) => setColours((c) => ({ ...c, accent: v }))} error={fe["branding.accent"]} />
          <div>
            <label className="ad-label" htmlFor="s-hf">Heading font</label>
            <select id="s-hf" name="heading_font" className="ad-input" defaultValue={branding.heading_font}>
              {fonts("display").map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
          <div>
            <label className="ad-label" htmlFor="s-bf">Body font</label>
            <select id="s-bf" name="body_font" className="ad-input" defaultValue={branding.body_font}>
              {fonts("text").map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
        </div>
      </section>

      <section className="ad-card p-4 sm:p-5">
        <h2 className="mb-3 font-medium">Announcement bar</h2>
        <label className="mb-3 flex items-center gap-2 text-sm"><input type="checkbox" name="ann_enabled" defaultChecked={branding.announcement.enabled} className="size-4 accent-[#8a6a3b]" /> Show the announcement bar</label>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div>
            <label className="ad-label" htmlFor="s-ann">Message</label>
            <input id="s-ann" name="ann_text" className="ad-input" defaultValue={branding.announcement.text} maxLength={140} />
            <E k="branding.announcement.text" />
          </div>
          <div>
            <label className="ad-label" htmlFor="s-annl">Link (optional)</label>
            <input id="s-annl" name="ann_link" className="ad-input" defaultValue={branding.announcement.link ?? ""} placeholder="/shipping" />
            <E k="branding.announcement.link" />
          </div>
        </div>
        <p className="mt-2 text-xs text-ad-muted">A live seasonal theme can show its own message instead.</p>
      </section>

      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t border-ad-line bg-ad-bg/95 px-4 py-3 backdrop-blur sm:-mx-8 sm:px-8">
        <SubmitButton pending={pending}>Save settings</SubmitButton>
        <ResultMessage state={state} />
      </div>
    </form>
  );
}
