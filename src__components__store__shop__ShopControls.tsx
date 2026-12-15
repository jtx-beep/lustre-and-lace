"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SlidersHorizontal, X } from "lucide-react";
import type { Facets, SortKey } from "@/lib/data/catalog";
import { SORT_LABELS } from "@/lib/shop-params";

const GROUPS = [
  { param: "texture", label: "Texture", key: "textures" },
  { param: "lace", label: "Lace", key: "laces" },
  { param: "origin", label: "Hair origin", key: "origins" },
  { param: "colour", label: "Colour", key: "colours" },
  { param: "length", label: "Length", key: "lengths" },
] as const;

const PRICE_BANDS: [string, number | null, number | null][] = [
  ["Under ₦150,000", null, 150000],
  ["₦150,000 – ₦250,000", 150000, 250000],
  ["₦250,000 – ₦400,000", 250000, 400000],
  ["Over ₦400,000", 400000, null],
];

export function ShopControls({ facets, total, part }: { facets: Facets; total: number; part: "sidebar" | "toolbar" }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  const push = (mut: (p: URLSearchParams) => void) => {
    const p = new URLSearchParams(sp.toString());
    mut(p);
    p.delete("page");
    start(() => router.replace(`${pathname}${p.size ? `?${p}` : ""}`, { scroll: false }));
  };
  const values = (param: string) => (sp.get(param) ?? "").split(",").filter(Boolean);
  const toggle = (param: string, value: string) =>
    push((p) => {
      const cur = values(param);
      const next = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
      if (next.length) p.set(param, next.join(","));
      else p.delete(param);
    });

  const chips: { label: string; clear: () => void }[] = [];
  for (const g of GROUPS) for (const v of values(g.param)) chips.push({ label: g.param === "length" ? `${v}"` : v, clear: () => toggle(g.param, v) });
  if (sp.get("sale") === "1") chips.push({ label: "On sale", clear: () => push((p) => p.delete("sale")) });
  if (sp.get("instock") === "1") chips.push({ label: "In stock", clear: () => push((p) => p.delete("instock")) });
  if (sp.get("min") || sp.get("max")) chips.push({ label: "Price", clear: () => push((p) => { p.delete("min"); p.delete("max"); }) });
  if (sp.get("q")) chips.push({ label: `“${sp.get("q")}”`, clear: () => push((p) => p.delete("q")) });

  const sort = (sp.get("sort") as SortKey) ?? "featured";
  const priceActive = (min: number | null, max: number | null) => (sp.get("min") ?? "") === (min?.toString() ?? "") && (sp.get("max") ?? "") === (max?.toString() ?? "");

  const panel = (
    <div className="space-y-7">
      <fieldset>
        <legend className="mb-3 font-medium">Availability</legend>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" className="size-5 accent-[var(--c-primary)]" checked={sp.get("sale") === "1"} onChange={() => push((p) => (p.get("sale") ? p.delete("sale") : p.set("sale", "1")))} />
          On sale
        </label>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" className="size-5 accent-[var(--c-primary)]" checked={sp.get("instock") === "1"} onChange={() => push((p) => (p.get("instock") ? p.delete("instock") : p.set("instock", "1")))} />
          In stock only
        </label>
      </fieldset>
      <fieldset>
        <legend className="mb-3 font-medium">Price</legend>
        <div className="flex flex-wrap gap-2">
          {PRICE_BANDS.filter(([, min, max]) => (max == null || max > facets.priceMin) && (min == null || min < facets.priceMax)).map(([label, min, max]) => {
            const on = priceActive(min, max);
            return (
              <button
                key={label}
                type="button"
                aria-pressed={on}
                onClick={() => push((p) => {
                  p.delete("min"); p.delete("max");
                  if (!on) { if (min != null) p.set("min", String(min)); if (max != null) p.set("max", String(max)); }
                })}
                className={`min-h-10 rounded-full border px-3.5 text-sm ${on ? "border-ink bg-ink text-bg" : "border-line hover:border-ink"}`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </fieldset>
      {GROUPS.map((g) => {
        const opts = (facets[g.key] as (string | number)[]).map(String);
        if (opts.length < 2 && !values(g.param).length) return null;
        return (
          <fieldset key={g.param}>
            <legend className="mb-3 font-medium">{g.label}</legend>
            <div className="flex flex-wrap gap-2">
              {opts.map((o) => {
                const on = values(g.param).includes(o);
                return (
                  <button key={o} type="button" aria-pressed={on} onClick={() => toggle(g.param, o)} className={`min-h-10 rounded-full border px-3.5 text-sm ${on ? "border-ink bg-ink text-bg" : "border-line hover:border-ink"}`}>
                    {g.param === "length" ? `${o}"` : o}
                  </button>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </div>
  );

  if (part === "sidebar") {
    return (
      <aside className="hidden lg:block" aria-label="Filters">
        <h2 className="mb-6 font-heading text-2xl">Refine</h2>
        {panel}
      </aside>
    );
  }

  return (
    <>
      <div className="sticky top-[4.25rem] z-30 -mx-5 mb-6 flex items-center justify-between gap-3 border-y border-line bg-bg/95 px-5 py-2.5 backdrop-blur md:static md:mx-0 md:border-0 md:bg-transparent md:px-0 md:py-0">
        <button type="button" onClick={() => setOpen(true)} className="btn btn-outline min-h-10 !px-4 !py-2 lg:hidden">
          <SlidersHorizontal className="size-4" aria-hidden /> Filters{chips.length ? ` (${chips.length})` : ""}
        </button>
        <p className="hidden text-sm text-muted lg:block" aria-live="polite">{pending ? "Updating…" : `${total} ${total === 1 ? "piece" : "pieces"}`}</p>
        <label className="flex items-center gap-2 text-sm">
          <span className="hidden text-muted xs:inline">Sort by</span>
          <select
            value={sort}
            onChange={(e) => push((p) => (e.target.value === "featured" ? p.delete("sort") : p.set("sort", e.target.value)))}
            className="field !min-h-10 !w-auto !py-1.5 !pr-8 text-sm"
          >
            {Object.entries(SORT_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
      </div>

      {chips.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-2">
          {chips.map((c) => (
            <button key={c.label} type="button" onClick={c.clear} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-surface-alt px-3 text-sm hover:bg-line">
              {c.label} <X className="size-3.5" aria-label="Remove filter" />
            </button>
          ))}
          <button type="button" onClick={() => start(() => router.replace(pathname, { scroll: false }))} className="min-h-9 px-2 text-sm underline underline-offset-4">Clear all</button>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <button type="button" aria-label="Close filters" className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[88%] max-w-sm flex-col bg-bg shadow-xl" style={{ animation: "ll-rise 220ms var(--ease-soft) both" }}>
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="font-heading text-2xl">Filters</h2>
              <button type="button" onClick={() => setOpen(false)} className="grid size-11 place-items-center rounded-full hover:bg-surface-alt" aria-label="Close filters"><X className="size-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-6">{panel}</div>
            <div className="border-t border-line p-4">
              <button type="button" onClick={() => setOpen(false)} className="btn btn-dark w-full">{pending ? "Updating…" : `Show ${total} ${total === 1 ? "piece" : "pieces"}`}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
