"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ExternalLink, Plus, Trash2 } from "lucide-react";
import { discardDraftAction, saveContentAction } from "@/lib/admin/content-actions";
import { useActionForm } from "./useActionForm";
import { ResultMessage } from "./FormBits";
import { MediaPickerButton } from "./MediaPicker";
import { Badge } from "./ui";

type Json = string | number | boolean | null | Json[] | { [k: string]: Json };
type Path = (string | number)[];

const LABELS: Record<string, string> = {
  kicker: "Small line above the title", title: "Title", subtitle: "Text under the title", imageUrl: "Image", secondaryImageUrl: "Second image",
  primaryCta: "Main button", secondaryCta: "Second button", cta: "Button", label: "Button text", href: "Link", intro: "Intro", blurb: "Short text",
  enabled: "Show this section", body: "Text", items: "Items", icon: "Icon", handle: "Instagram handle", link: "Link", images: "Photos",
  paragraphs: "Paragraphs", values: "Values", question: "Question", answer: "Answer", studioNote: "Studio note", note: "Small print", updated: "Last updated (shown on the page)",
  hero: "Hero", collections: "Collections", bestsellers: "Bestsellers", newArrivals: "New arrivals", offers: "Special offers", story: "Story band",
  whyUs: "Why choose us", reviews: "Reviews", gallery: "Photo gallery", newsletter: "Newsletter",
};
const ICONS = ["gem", "scissors", "truck", "shield"];
const LONG = new Set(["subtitle", "intro", "body", "answer", "blurb", "studioNote", "note", "paragraphs"]);
const label = (k: string | number) => (typeof k === "number" ? `Item ${k + 1}` : LABELS[k] ?? k.replace(/([A-Z])/g, " $1").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()));
const isImage = (k: string) => /image(url)?$/i.test(k);

function setAt(obj: Json, path: Path, value: Json): Json {
  if (!path.length) return value;
  const [h, ...rest] = path;
  if (Array.isArray(obj)) return obj.map((x, i) => (i === h ? setAt(x, rest, value) : x));
  const o = (obj ?? {}) as Record<string, Json>;
  return { ...o, [h]: setAt(o[h as string], rest, value) };
}
const blank = (t: Json): Json => (typeof t === "string" ? "" : typeof t === "boolean" ? false : typeof t === "number" ? 0 : Array.isArray(t) ? [] : t && typeof t === "object" ? Object.fromEntries(Object.entries(t).map(([k, v]) => [k, k === "icon" ? "gem" : blank(v)])) : null);

interface Ctx { errors: Record<string, string>; update: (p: Path, v: Json) => void; template: Json }

function Field({ k, path, value, template, ctx }: { k: string | number; path: Path; value: Json; template: Json; ctx: Ctx }) {
  const id = `f-${path.join("-")}`;
  const err = ctx.errors[path.join(".")];
  const key = typeof k === "string" ? k : String(path[path.length - 2] ?? "");

  if (typeof template === "boolean") {
    return (
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" className="size-4 accent-[#8a6a3b]" checked={value === true} onChange={(e) => ctx.update(path, e.target.checked)} /> {label(k)}
      </label>
    );
  }
  if (typeof template === "string") {
    const v = typeof value === "string" ? value : "";
    const imgKey = typeof k === "string" ? isImage(k) : key === "images";
    if (imgKey) {
      return (
        <div>
          <p className="ad-label">{label(k)}</p>
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {v ? <img src={v} alt="" className="h-20 w-16 rounded-md bg-ad-bg object-cover" /> : <div className="grid h-20 w-16 place-items-center rounded-md bg-ad-bg text-[0.65rem] text-ad-muted">None</div>}
            <MediaPickerButton label={v ? "Change image" : "Choose image"} onPick={(u) => ctx.update(path, u)} />
          </div>
          {err && <p className="mt-1 text-xs text-ad-bad">{err}</p>}
        </div>
      );
    }
    if (k === "icon") {
      return (
        <div>
          <label className="ad-label" htmlFor={id}>Icon</label>
          <select id={id} className="ad-input" value={v} onChange={(e) => ctx.update(path, e.target.value)}>
            {ICONS.map((i) => <option key={i} value={i}>{i[0].toUpperCase() + i.slice(1)}</option>)}
          </select>
        </div>
      );
    }
    const policyBody = path.length === 1 && k === "body";
    const long = LONG.has(String(k)) || LONG.has(key) || v.length > 90;
    return (
      <div>
        <label className="ad-label" htmlFor={id}>{label(k)}</label>
        {long ? (
          <textarea id={id} rows={policyBody ? 22 : Math.min(8, Math.max(2, Math.ceil(v.length / 70)))} className={`ad-input ${policyBody ? "font-mono text-sm leading-relaxed" : ""}`} value={v} onChange={(e) => ctx.update(path, e.target.value)} />
        ) : (
          <input id={id} className="ad-input" value={v} onChange={(e) => ctx.update(path, e.target.value)} />
        )}
        {err ? <p className="mt-1 text-xs text-ad-bad">{err}</p> : policyBody ? <p className="mt-1 text-xs text-ad-muted">Start a line with “## ” for a heading. Leave a blank line between paragraphs.</p> : null}
      </div>
    );
  }
  if (Array.isArray(template)) {
    const list = Array.isArray(value) ? value : [];
    const itemT = template[0] ?? "";
    const simple = typeof itemT === "string";
    return (
      <fieldset className="rounded-xl border border-ad-line p-3 sm:p-4">
        <legend className="px-1 text-sm font-medium">{label(k)}</legend>
        <ol className={simple ? "space-y-2" : "space-y-3"}>
          {list.map((item, i) => (
            <li key={i} className={simple ? "flex items-start gap-2" : "rounded-lg bg-ad-bg/60 p-3"}>
              <div className={simple ? "min-w-0 flex-1" : "space-y-3"}>
                {simple ? (
                  <Field k={i} path={[...path, i]} value={item} template={itemT} ctx={ctx} />
                ) : (
                  <Group path={[...path, i]} value={item} template={itemT} ctx={ctx} />
                )}
              </div>
              <div className={simple ? "flex shrink-0 gap-1 pt-6" : "mt-3 flex gap-1 border-t border-ad-line pt-3"}>
                <button type="button" className="ad-icon-btn" aria-label={`Move ${label(i)} up`} disabled={i === 0} onClick={() => { const n = [...list]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; ctx.update(path, n); }}><ArrowUp className="size-4" /></button>
                <button type="button" className="ad-icon-btn" aria-label={`Move ${label(i)} down`} disabled={i === list.length - 1} onClick={() => { const n = [...list]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; ctx.update(path, n); }}><ArrowDown className="size-4" /></button>
                <button type="button" className="ad-icon-btn text-ad-bad" aria-label={`Remove ${label(i)}`} onClick={() => ctx.update(path, list.filter((_, j) => j !== i))}><Trash2 className="size-4" /></button>
              </div>
            </li>
          ))}
        </ol>
        {list.length < 40 && (
          <button type="button" className="ad-btn ad-btn-outline mt-3" onClick={() => ctx.update(path, [...list, blank(itemT)])}>
            <Plus className="size-4" /> Add {key === "images" ? "photo" : key === "paragraphs" ? "paragraph" : "item"}
          </button>
        )}
      </fieldset>
    );
  }
  if (template && typeof template === "object") {
    return (
      <fieldset className="rounded-xl border border-ad-line p-3 sm:p-4">
        <legend className="px-1 text-sm font-medium">{label(k)}</legend>
        <div className="space-y-3"><Group path={path} value={value} template={template} ctx={ctx} /></div>
      </fieldset>
    );
  }
  return null;
}

function Group({ path, value, template, ctx }: { path: Path; value: Json; template: Json; ctx: Ctx }) {
  const obj = (value && typeof value === "object" && !Array.isArray(value) ? value : {}) as Record<string, Json>;
  const entries = Object.entries(template as Record<string, Json>);
  // Short sibling text fields (button text + link) sit side by side.
  const pairs = entries.every(([, t]) => typeof t === "string") && entries.length <= 2;
  return (
    <div className={pairs ? "grid gap-3 sm:grid-cols-2" : "space-y-3"}>
      {entries.map(([k, t]) => <Field key={k} k={k} path={[...path, k]} value={obj[k]} template={t} ctx={ctx} />)}
    </div>
  );
}

export function ContentEditor({ contentKey, initial, template, hasDraft, previewPath, publishedAt }: { contentKey: string; initial: Json; template: Json; hasDraft: boolean; previewPath: string | null; publishedAt: string | null }) {
  const [data, setData] = useState<Json>(initial);
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const dirty = JSON.stringify(data) !== saved;
  // When the server copy changes (e.g. a draft was discarded), load it unless there are unsaved edits.
  const serverCopy = JSON.stringify(initial);
  const [lastServer, setLastServer] = useState(serverCopy);
  if (serverCopy !== lastServer) {
    setLastServer(serverCopy);
    if (!dirty) {
      setData(initial);
      setSaved(serverCopy);
    }
  }
  const save = useActionForm(saveContentAction, { onSuccess: () => setSaved(JSON.stringify(data)) });
  const discard = useActionForm(discardDraftAction);
  const errors = useMemo(() => save.state.fieldErrors ?? {}, [save.state]);
  const ctx: Ctx = { errors, update: (p, v) => setData((d) => setAt(d, p, v)), template };

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const top = Object.entries(template as Record<string, Json>);
  const sectioned = top.every(([, t]) => t && typeof t === "object" && !Array.isArray(t));

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
      <form id="content-form" onSubmit={save.onSubmit} className="space-y-4" noValidate>
        <input type="hidden" name="key" value={contentKey} />
        <input type="hidden" name="data" value={JSON.stringify(data)} />
        {sectioned ? (
          top.map(([k, t]) => (
            <details key={k} className="ad-card" open={k === "hero" || top.length <= 3}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 font-medium [&::-webkit-details-marker]:hidden">
                <span>{label(k)}</span>
                {typeof (data as Record<string, Record<string, Json>>)[k]?.enabled === "boolean" && !(data as Record<string, Record<string, Json>>)[k].enabled && <Badge>Hidden</Badge>}
              </summary>
              <div className="space-y-3 border-t border-ad-line p-4">
                <Group path={[k]} value={(data as Record<string, Json>)[k]} template={t} ctx={ctx} />
              </div>
            </details>
          ))
        ) : (
          <section className="ad-card space-y-4 p-4 sm:p-5"><Group path={[]} value={data} template={template} ctx={ctx} /></section>
        )}
      </form>

      <aside className="space-y-3 lg:sticky lg:top-6">
        <div className="ad-card space-y-3 p-4">
          <div className="flex flex-wrap gap-1.5">
            {dirty ? <Badge tone="warn">Unsaved changes</Badge> : hasDraft ? <Badge tone="info">Draft saved</Badge> : <Badge tone="ok">Matches live site</Badge>}
          </div>
          <p className="text-xs text-ad-muted">{publishedAt ? `Last published ${new Date(publishedAt).toLocaleString("en-NG", { timeZone: "Africa/Lagos", dateStyle: "medium", timeStyle: "short" })}` : "Showing the built-in starter content."}</p>
          <button form="content-form" name="intent" value="draft" className="ad-btn ad-btn-outline w-full" disabled={save.pending}>{save.pending ? "Saving…" : "Save draft"}</button>
          <button form="content-form" name="intent" value="publish" className="ad-btn ad-btn-primary w-full" disabled={save.pending} onClick={(e) => { if (!window.confirm("Publish these changes to the live store?")) e.preventDefault(); }}>Publish</button>
          {previewPath && (
            <a href={`${previewPath}${previewPath.includes("?") ? "&" : "?"}__content=draft`} target="_blank" className={`ad-btn w-full ${dirty ? "pointer-events-none opacity-50" : "ad-btn-outline"}`} aria-disabled={dirty}>
              <ExternalLink className="size-4" /> Preview draft
            </a>
          )}
          {dirty && previewPath && <p className="text-xs text-ad-muted">Save a draft to preview it.</p>}
          <ResultMessage state={save.state} />
        </div>
        {hasDraft && (
          <form
            onSubmit={(e) => {
              if (!window.confirm("Throw away the draft and go back to the live version?")) return e.preventDefault();
              discard.onSubmit(e);
            }}
            className="ad-card space-y-2 p-4"
          >
            <input type="hidden" name="key" value={contentKey} />
            <p className="text-xs text-ad-muted">There’s an unpublished draft.</p>
            <button className="ad-btn ad-btn-danger w-full" disabled={discard.pending}>Discard draft</button>
            <ResultMessage state={discard.state} />
          </form>
        )}
      </aside>
    </div>
  );
}
