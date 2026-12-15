"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Monitor, RotateCcw, Smartphone, Tablet } from "lucide-react";
import { saveThemeAction, themeDraftAction } from "@/lib/admin/theme-actions";
import { COLOR_FIELDS, FONT_OPTIONS, type ThemeConfig } from "@/lib/themes/definitions";
import { applyBranding } from "@/lib/themes/resolve";
import { contrastRatio, themeCssVars } from "@/lib/themes/css";
import { useActionForm } from "./useActionForm";
import { ResultMessage } from "./FormBits";
import { MediaPickerButton } from "./MediaPicker";
import { Badge } from "./ui";
import type { Branding, ThemeKey } from "@/lib/types";

type Product = { id: string; name: string; onSale: boolean };
type Tab = "colours" | "type" | "hero" | "banner" | "campaign";
type BaseHero = { kicker: string; title: string; subtitle: string; imageUrl: string };
const toLocal = (iso: string | null) => (iso ? new Date(Date.parse(iso) + 3600000).toISOString().slice(0, 16) : "");
const fromLocal = (v: string) => (v ? new Date(`${v}:00+01:00`).toISOString() : null);

const PAIRS: { fg: keyof ThemeConfig["colors"]; bg: keyof ThemeConfig["colors"]; label: string; min: number }[] = [
  { fg: "text", bg: "background", label: "Body text on background", min: 4.5 },
  { fg: "muted", bg: "background", label: "Muted text on background", min: 4.5 },
  { fg: "text", bg: "surface", label: "Text on cards", min: 4.5 },
  { fg: "primaryText", bg: "primary", label: "Button text on buttons", min: 4.5 },
  { fg: "secondaryText", bg: "secondary", label: "Text on feature bands", min: 4.5 },
  { fg: "heroText", bg: "heroBackground", label: "Hero text", min: 4.5 },
  { fg: "sale", bg: "surface", label: "Sale labels on cards", min: 3 },
];

function ProductPicker({ products, value, onChange, saleOnly, id }: { products: Product[]; value: string[]; onChange: (v: string[]) => void; saleOnly: boolean; id: string }) {
  const [q, setQ] = useState("");
  const set = new Set(value);
  const list = products.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <label className="sr-only" htmlFor={id}>Filter products</label>
      <input id={id} className="ad-input mb-2" placeholder={`Filter ${products.length} products`} value={q} onChange={(e) => setQ(e.target.value)} />
      <p className="mb-1 text-xs text-ad-muted">{set.size} selected{saleOnly ? ". Only products with a real sale price can be featured." : ""}</p>
      <ul className="max-h-60 space-y-0.5 overflow-y-auto rounded-lg border border-ad-line p-1.5">
        {list.map((p) => {
          const blocked = saleOnly && !p.onSale && !set.has(p.id);
          return (
            <li key={p.id}>
              <label className={`flex items-center gap-2 rounded px-2 py-1.5 text-sm ${blocked ? "text-ad-muted" : "hover:bg-ad-bg"}`}>
                <input type="checkbox" className="size-4 accent-[#8a6a3b]" disabled={blocked} checked={set.has(p.id)} onChange={(e) => onChange(e.target.checked ? [...value, p.id] : value.filter((x) => x !== p.id))} />
                <span className="min-w-0 flex-1 truncate">{p.name}</span>
                {p.onSale ? <Badge tone="ok">On sale</Badge> : saleOnly ? <span className="text-xs">No sale price</span> : null}
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function ThemeEditor(props: {
  themeKey: ThemeKey; name: string; initial: ThemeConfig; published: ThemeConfig; hasDraft: boolean; branding: Branding;
  products: Product[]; codes: string[]; saleTheme: boolean; isLive: boolean; baseHero: BaseHero;
}) {
  const { themeKey, branding } = props;
  const [cfg, setCfg] = useState<ThemeConfig>(props.initial);
  const [saved, setSaved] = useState(JSON.stringify(props.initial));
  const dirty = JSON.stringify(cfg) !== saved;
  const serverCopy = JSON.stringify(props.initial);
  const [lastServer, setLastServer] = useState(serverCopy);
  if (serverCopy !== lastServer) {
    setLastServer(serverCopy);
    if (!dirty) { setCfg(props.initial); setSaved(serverCopy); }
  }
  const [tab, setTab] = useState<Tab>("colours");
  const [device, setDevice] = useState<"mobile" | "tablet" | "desktop">("desktop");
  const [frameKey, setFrameKey] = useState(0);
  const frame = useRef<HTMLIFrameElement>(null);
  const save = useActionForm(saveThemeAction, { onSuccess: () => { setSaved(JSON.stringify(cfg)); setFrameKey((k) => k + 1); } });
  const draftOp = useActionForm(themeDraftAction, { onSuccess: () => setFrameKey((k) => k + 1) });
  const fe = save.state.fieldErrors ?? {};
  const E = ({ k }: { k: string }) => (fe[k] ? <p className="mt-1 text-xs text-ad-bad">{fe[k]}</p> : null);

  const effective = useMemo(() => applyBranding(cfg, branding), [cfg, branding]);
  const update = (fn: (c: ThemeConfig) => ThemeConfig) => setCfg((c) => fn(structuredClone(c)));

  // Live preview: push CSS variables and headline text into the same-origin iframe without reloading it.
  const push = useCallback(() => {
    const h = effective.hero, b = props.baseHero;
    const pick = (v: string | null, fallback: string) => (h.enabled && v ? v : fallback);
    frame.current?.contentWindow?.postMessage({
      type: "ll-theme-preview",
      vars: themeCssVars(effective),
      decorations: effective.decorations,
      images: { "hero.image": pick(h.imageUrl, b.imageUrl), ...(effective.banner.imageUrl ? { "banner.image": effective.banner.imageUrl } : {}) },
      texts: {
        "hero.kicker": pick(h.kicker, b.kicker), "hero.title": pick(h.title, b.title), "hero.subtitle": pick(h.subtitle, b.subtitle),
        "banner.kicker": effective.banner.kicker, "banner.title": effective.banner.title, "banner.message": effective.banner.message,
        "banner.ctaLabel": effective.banner.ctaLabel, "campaign.title": effective.campaign.title, "campaign.message": effective.campaign.message,
        announcement: effective.announcement.text,
      },
    }, window.location.origin);
  }, [effective, props.baseHero]);
  useEffect(() => { push(); }, [push]);
  useEffect(() => {
    const onMsg = (e: MessageEvent) => { if (e.origin === window.location.origin && e.data?.type === "ll-preview-ready") push(); };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [push]);
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const contrast = PAIRS.map((p) => ({ ...p, ratio: contrastRatio(effective.colors[p.fg], effective.colors[p.bg]) }));
  const weak = contrast.filter((c) => c.ratio < c.min);
  const brandLocked = cfg.useBrandColors;
  const width = device === "mobile" ? 390 : device === "tablet" ? 768 : 1280;

  const tabs: [Tab, string][] = [["colours", "Colours"], ["type", "Type and shape"], ["hero", "Hero picture"], ["banner", "Banner and announcement"], ["campaign", "Campaign"]];

  return (
    <div className="grid gap-4 xl:grid-cols-[26rem_minmax(0,1fr)] xl:items-start">
      <div className="space-y-4">
        <div className="ad-card p-3">
          <div role="tablist" aria-label="Theme settings" className="flex flex-wrap gap-1">
            {tabs.map(([t, l]) => (
              <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)} className={`rounded-lg px-3 py-2 text-sm ${tab === t ? "bg-ad-ink text-white" : "text-ad-muted hover:bg-ad-bg"}`}>{l}</button>
            ))}
          </div>
        </div>

        <form id="theme-form" onSubmit={save.onSubmit} className="ad-card space-y-4 p-4" noValidate>
          <input type="hidden" name="key" value={themeKey} />
          <input type="hidden" name="config" value={JSON.stringify(cfg)} />

          {tab === "colours" && (
            <>
              {(themeKey === "light" || themeKey === "dark" || cfg.useBrandColors) && (
                <label className="flex items-start gap-2 rounded-lg bg-ad-bg p-3 text-sm">
                  <input type="checkbox" className="mt-0.5 size-4 accent-[#8a6a3b]" checked={cfg.useBrandColors} onChange={(e) => update((c) => ({ ...c, useBrandColors: e.target.checked }))} />
                  <span>Use brand colours and fonts from Store settings<span className="block text-xs text-ad-muted">Primary, secondary, accent and fonts follow your brand.</span></span>
                </label>
              )}
              <div className="grid grid-cols-2 gap-3">
                {COLOR_FIELDS.map(({ key, label, hint }) => {
                  const locked = brandLocked && (key === "primary" || key === "secondary" || key === "accent");
                  const v = effective.colors[key];
                  return (
                    <div key={key} className={locked ? "opacity-60" : ""}>
                      <label className="ad-label" htmlFor={`tc-${key}`}>{label}</label>
                      <div className="flex items-center gap-1.5">
                        <input type="color" aria-label={`${label} picker`} disabled={locked} value={/^#[0-9a-f]{6}$/i.test(v) ? v : "#000000"} onChange={(e) => update((c) => { c.colors[key] = e.target.value.toUpperCase(); return c; })} className="h-9 w-10 shrink-0 cursor-pointer rounded-md border border-ad-line bg-white p-0.5" />
                        <input id={`tc-${key}`} disabled={locked} className="ad-input h-9 min-w-0 font-mono text-xs uppercase" value={v} maxLength={7} onChange={(e) => update((c) => { c.colors[key] = e.target.value; return c; })} />
                      </div>
                      <p className="mt-0.5 text-[0.7rem] text-ad-muted">{locked ? "From Store settings" : hint}</p>
                      <E k={`colors.${key}`} />
                    </div>
                  );
                })}
              </div>
              <div className={`rounded-lg p-3 text-sm ${weak.length ? "bg-[#fbf3e3] text-[#5e4614]" : "bg-[#e4f0e8] text-ad-ok"}`}>
                <p className="font-medium">{weak.length ? `${weak.length} colour pair${weak.length === 1 ? " is" : "s are"} hard to read` : "All text colours are easy to read"}</p>
                <ul className="mt-1 space-y-0.5 text-xs">
                  {contrast.map((c) => <li key={c.label} className="flex justify-between gap-2"><span>{c.label}</span><span className="tabular-nums">{c.ratio.toFixed(1)}:1 {c.ratio < c.min ? `(needs ${c.min})` : ""}</span></li>)}
                </ul>
              </div>
            </>
          )}

          {tab === "type" && (
            <>
              {brandLocked && <p className="rounded-lg bg-ad-bg p-3 text-xs text-ad-muted">Fonts follow Store settings while “use brand colours and fonts” is on.</p>}
              {(["heading", "body"] as const).map((r) => (
                <div key={r}>
                  <label className="ad-label" htmlFor={`tf-${r}`}>{r === "heading" ? "Heading font" : "Body font"}</label>
                  <select id={`tf-${r}`} className="ad-input" disabled={brandLocked} value={effective.fonts[r]} onChange={(e) => update((c) => { c.fonts[r] = e.target.value as ThemeConfig["fonts"]["heading"]; return c; })}>
                    {Object.entries(FONT_OPTIONS).filter(([, o]) => (r === "heading" ? true : o.role === "text")).map(([k, o]) => <option key={k} value={k}>{o.label}</option>)}
                  </select>
                </div>
              ))}
              <fieldset>
                <legend className="ad-label">Corners</legend>
                <div className="grid grid-cols-3 gap-2">
                  {(["sharp", "soft", "rounded"] as const).map((r) => (
                    <label key={r} className={`flex cursor-pointer flex-col items-center gap-1.5 border p-3 text-sm ${cfg.radius === r ? "border-ad-ink" : "border-ad-line"}`} style={{ borderRadius: r === "sharp" ? 2 : r === "soft" ? 8 : 16 }}>
                      <input type="radio" name="radius_ui" className="sr-only" checked={cfg.radius === r} onChange={() => update((c) => ({ ...c, radius: r }))} />
                      {r[0].toUpperCase() + r.slice(1)}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-0.5 size-4 accent-[#8a6a3b]" checked={cfg.decorations} onChange={(e) => update((c) => ({ ...c, decorations: e.target.checked }))} />
                <span>Seasonal decorations<span className="block text-xs text-ad-muted">Light touches like falling snow. Hidden for visitors who turn off motion.</span></span>
              </label>
            </>
          )}

          {tab === "hero" && (
            <>
              <label className="flex items-start gap-2 rounded-lg bg-ad-bg p-3 text-sm">
                <input type="checkbox" className="mt-0.5 size-4 accent-[#8a6a3b]" checked={cfg.hero.enabled} onChange={(e) => update((c) => { c.hero.enabled = e.target.checked; return c; })} />
                <span>Use a seasonal hero while this theme is live<span className="block text-xs text-ad-muted">Swaps the big picture and headline at the top of the homepage. Anything left blank keeps the everyday hero from Content → Homepage.</span></span>
              </label>
              <div className={cfg.hero.enabled ? "space-y-4" : "pointer-events-none space-y-4 opacity-50"} aria-disabled={!cfg.hero.enabled}>
                <div>
                  <p className="ad-label">Picture</p>
                  <div className="flex flex-wrap items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={cfg.hero.imageUrl ?? props.baseHero.imageUrl} alt="" className="h-28 w-[5.6rem] rounded-lg object-cover ring-1 ring-ad-line" />
                    <div className="space-y-2">
                      <MediaPickerButton label={cfg.hero.imageUrl ? "Change picture" : "Choose picture"} onPick={(u) => update((c) => { c.hero.imageUrl = u; return c; })} />
                      {cfg.hero.imageUrl ? (
                        <button type="button" className="block text-sm text-ad-muted underline" onClick={() => update((c) => { c.hero.imageUrl = null; return c; })}>Use the everyday picture</button>
                      ) : (
                        <p className="text-xs text-ad-muted">Showing the everyday picture.</p>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-ad-muted">Portrait photos work best (about 4:5). Upload your own in Media.</p>
                  <E k="hero.imageUrl" />
                </div>
                {(["kicker", "title", "subtitle"] as const).map((k) => (
                  <div key={k}>
                    <label className="ad-label" htmlFor={`th-${k}`}>{k === "kicker" ? "Small line above the title" : k === "title" ? "Title" : "Text under the title"}</label>
                    {k === "subtitle" ? (
                      <textarea id={`th-${k}`} rows={3} className="ad-input" placeholder={props.baseHero[k]} value={cfg.hero[k]} onChange={(e) => update((c) => { c.hero[k] = e.target.value; return c; })} />
                    ) : (
                      <input id={`th-${k}`} className="ad-input" placeholder={props.baseHero[k]} value={cfg.hero[k]} onChange={(e) => update((c) => { c.hero[k] = e.target.value; return c; })} />
                    )}
                  </div>
                ))}
                <p className="text-xs text-ad-muted">The buttons always come from Content → Homepage.</p>
              </div>
            </>
          )}

          {tab === "banner" && (
            <>
              <fieldset className="space-y-3">
                <legend className="mb-1 font-medium">Homepage theme banner</legend>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[#8a6a3b]" checked={cfg.banner.enabled} onChange={(e) => update((c) => { c.banner.enabled = e.target.checked; return c; })} /> Show the banner</label>
                {(["kicker", "title", "message"] as const).map((k) => (
                  <div key={k}>
                    <label className="ad-label" htmlFor={`tb-${k}`}>{k === "kicker" ? "Small line above" : k === "title" ? "Title" : "Message"}</label>
                    {k === "message" ? (
                      <textarea id={`tb-${k}`} rows={3} className="ad-input" value={cfg.banner[k]} onChange={(e) => update((c) => { c.banner[k] = e.target.value; return c; })} />
                    ) : (
                      <input id={`tb-${k}`} className="ad-input" value={cfg.banner[k]} onChange={(e) => update((c) => { c.banner[k] = e.target.value; return c; })} />
                    )}
                    <E k={`banner.${k}`} />
                  </div>
                ))}
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="ad-label" htmlFor="tb-cl">Button text</label><input id="tb-cl" className="ad-input" value={cfg.banner.ctaLabel} onChange={(e) => update((c) => { c.banner.ctaLabel = e.target.value; return c; })} /></div>
                  <div><label className="ad-label" htmlFor="tb-ch">Button link</label><input id="tb-ch" className="ad-input" value={cfg.banner.ctaHref} onChange={(e) => update((c) => { c.banner.ctaHref = e.target.value; return c; })} /><E k="banner.ctaHref" /></div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {cfg.banner.imageUrl && <img src={cfg.banner.imageUrl} alt="" className="h-16 w-14 rounded-md object-cover" />}
                  <MediaPickerButton label={cfg.banner.imageUrl ? "Change image" : "Add image"} onPick={(u) => update((c) => { c.banner.imageUrl = u; return c; })} />
                  {cfg.banner.imageUrl && <button type="button" className="text-sm text-ad-muted underline" onClick={() => update((c) => { c.banner.imageUrl = null; return c; })}>Remove</button>}
                </div>
              </fieldset>
              <fieldset className="space-y-3 border-t border-ad-line pt-4">
                <legend className="mb-1 font-medium">Announcement bar</legend>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[#8a6a3b]" checked={cfg.announcement.enabled} onChange={(e) => update((c) => { c.announcement.enabled = e.target.checked; return c; })} /> Replace the store’s announcement while this theme is live</label>
                <div><label className="ad-label" htmlFor="ta-t">Message</label><input id="ta-t" className="ad-input" value={cfg.announcement.text} onChange={(e) => update((c) => { c.announcement.text = e.target.value; return c; })} /><E k="announcement.text" /></div>
                <div><label className="ad-label" htmlFor="ta-l">Link</label><input id="ta-l" className="ad-input" value={cfg.announcement.link ?? ""} onChange={(e) => update((c) => { c.announcement.link = e.target.value || null; return c; })} /><E k="announcement.link" /></div>
              </fieldset>
            </>
          )}

          {tab === "campaign" && (
            <>
              <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" className="size-4 accent-[#8a6a3b]" checked={cfg.campaign.enabled} onChange={(e) => update((c) => { c.campaign.enabled = e.target.checked; return c; })} /> Show a campaign section on the homepage</label>
              {props.saleTheme && <p className="rounded-lg bg-ad-bg p-3 text-xs text-ad-muted">{props.name} is a sale campaign: every featured product must have a real sale price that lasts until the campaign ends. Publishing is blocked otherwise.</p>}
              <div><label className="ad-label" htmlFor="tcp-t">Title</label><input id="tcp-t" className="ad-input" value={cfg.campaign.title} onChange={(e) => update((c) => { c.campaign.title = e.target.value; return c; })} /><E k="campaign.title" /></div>
              <div><label className="ad-label" htmlFor="tcp-m">Message</label><textarea id="tcp-m" rows={2} className="ad-input" value={cfg.campaign.message} onChange={(e) => update((c) => { c.campaign.message = e.target.value; return c; })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="ad-label" htmlFor="tcp-s">Starts (Lagos)</label><input id="tcp-s" type="datetime-local" className="ad-input" value={toLocal(cfg.campaign.startsAt)} onChange={(e) => update((c) => { c.campaign.startsAt = fromLocal(e.target.value); return c; })} /></div>
                <div><label className="ad-label" htmlFor="tcp-e">Ends (Lagos)</label><input id="tcp-e" type="datetime-local" className="ad-input" value={toLocal(cfg.campaign.endsAt)} onChange={(e) => update((c) => { c.campaign.endsAt = fromLocal(e.target.value); return c; })} /><E k="campaign.endsAt" /></div>
              </div>
              <p className="text-xs text-ad-muted">Leave dates empty to follow the schedule that turns this theme on. Expired campaigns are never shown as live.</p>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[#8a6a3b]" checked={cfg.campaign.showCountdown} onChange={(e) => update((c) => { c.campaign.showCountdown = e.target.checked; return c; })} /> Show a countdown to the end</label>
              <div>
                <label className="ad-label" htmlFor="tcp-code">Discount code to feature</label>
                <select id="tcp-code" className="ad-input" value={cfg.campaign.discountCode ?? ""} onChange={(e) => update((c) => { c.campaign.discountCode = e.target.value || null; return c; })}>
                  <option value="">None</option>
                  {props.codes.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <E k="campaign.discountCode" />
              </div>
              <div>
                <p className="ad-label">Featured products</p>
                <ProductPicker id="tcp-p" products={props.products} value={cfg.campaign.productIds} saleOnly={props.saleTheme} onChange={(v) => update((c) => { c.campaign.productIds = v; return c; })} />
                <E k="campaign.productIds" />
              </div>
              <fieldset className="space-y-3 rounded-xl border border-ad-line p-3">
                <legend className="px-1 text-sm font-medium">Flash sale</legend>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[#8a6a3b]" checked={cfg.campaign.flashSale.enabled} onChange={(e) => update((c) => { c.campaign.flashSale.enabled = e.target.checked; return c; })} /> Run a flash sale strip</label>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="ad-label" htmlFor="tfs-t">Title</label><input id="tfs-t" className="ad-input" value={cfg.campaign.flashSale.title} onChange={(e) => update((c) => { c.campaign.flashSale.title = e.target.value; return c; })} /></div>
                  <div><label className="ad-label" htmlFor="tfs-e">Ends (Lagos)</label><input id="tfs-e" type="datetime-local" className="ad-input" value={toLocal(cfg.campaign.flashSale.endsAt)} onChange={(e) => update((c) => { c.campaign.flashSale.endsAt = fromLocal(e.target.value); return c; })} /><E k="campaign.flashSale.endsAt" /></div>
                </div>
                <ProductPicker id="tfs-p" products={props.products} value={cfg.campaign.flashSale.productIds} saleOnly onChange={(v) => update((c) => { c.campaign.flashSale.productIds = v; return c; })} />
                <E k="campaign.flashSale.productIds" />
              </fieldset>
            </>
          )}
        </form>

        <div className="ad-card space-y-3 p-4 xl:sticky xl:bottom-4">
          <div className="flex flex-wrap gap-1.5">
            {dirty ? <Badge tone="warn">Unsaved changes</Badge> : props.hasDraft ? <Badge tone="info">Draft saved</Badge> : <Badge tone="ok">Matches published</Badge>}
            {props.isLive && <Badge tone="brand">Live on the store</Badge>}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button form="theme-form" name="intent" value="draft" className="ad-btn ad-btn-outline" disabled={save.pending}>{save.pending ? "Saving…" : "Save draft"}</button>
            <button form="theme-form" name="intent" value="publish" className="ad-btn ad-btn-primary" disabled={save.pending} onClick={(e) => { if (!window.confirm(props.isLive ? `Publish? ${props.name} is live, so visitors see this straight away.` : `Publish ${props.name}? Visitors see it whenever this theme is live.`)) e.preventDefault(); }}>Publish</button>
          </div>
          <ResultMessage state={save.state} />
          <form onSubmit={(e) => { const op = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement)?.value; if (!window.confirm(op === "reset" ? "Load the original design as a draft? Your published theme stays live until you publish." : "Discard the draft?")) return e.preventDefault(); draftOp.onSubmit(e); }} className="flex flex-wrap gap-3 border-t border-ad-line pt-3 text-sm">
            <input type="hidden" name="key" value={themeKey} />
            <button name="op" value="reset" className="inline-flex items-center gap-1 text-ad-muted underline-offset-2 hover:underline"><RotateCcw className="size-3.5" /> Reset to original</button>
            {props.hasDraft && <button name="op" value="discard" className="text-ad-bad underline-offset-2 hover:underline">Discard draft</button>}
          </form>
          <ResultMessage state={draftOp.state} />
        </div>
      </div>

      <div className="ad-card overflow-hidden xl:sticky xl:top-4">
        <div className="flex flex-wrap items-center gap-2 border-b border-ad-line px-3 py-2">
          <p className="mr-auto text-sm text-ad-muted">Live preview{dirty ? ": unsaved edits shown instantly; save a draft to see products and sections" : ""}</p>
          <div className="flex gap-1" role="group" aria-label="Preview size">
            {([["mobile", Smartphone], ["tablet", Tablet], ["desktop", Monitor]] as const).map(([d, Icon]) => (
              <button key={d} type="button" aria-pressed={device === d} aria-label={`${d} preview`} onClick={() => setDevice(d)} className={`ad-icon-btn ${device === d ? "border-ad-ink bg-ad-ink text-white hover:bg-ad-ink" : ""}`}><Icon className="size-4" /></button>
            ))}
          </div>
        </div>
        <div className="flex justify-center bg-[#e9e4de] p-3">
          <div className="w-full overflow-hidden rounded-lg bg-white shadow" style={{ maxWidth: width, height: "min(78vh, 900px)" }}>
            <PreviewFrame key={frameKey} ref={frame} src={`/?__preview=${themeKey}&draft=1`} width={width} title={`${props.name} preview`} onLoad={push} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Scales a fixed-width storefront into the available space so the desktop layout shows as desktop. */
function PreviewFrame({ src, width, title, onLoad, ref }: { src: string; width: number; title: string; onLoad: () => void; ref: React.Ref<HTMLIFrameElement> }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setScale(Math.min(1, e.contentRect.width / width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);
  return (
    <div ref={box} className="relative size-full overflow-hidden">
      <iframe ref={ref} src={src} title={title} onLoad={onLoad} className="absolute left-0 top-0 origin-top-left border-0" style={{ width, height: `${100 / scale}%`, transform: `scale(${scale})` }} />
    </div>
  );
}
