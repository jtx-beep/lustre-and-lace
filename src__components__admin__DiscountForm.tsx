"use client";

import { useMemo, useState } from "react";
import { saveDiscountAction } from "@/lib/admin/promo-actions";
import { useActionForm } from "./useActionForm";
import { ResultMessage, SubmitButton } from "./FormBits";

export interface DiscountInitial {
  id?: string; code: string; description: string; type: "percentage" | "fixed"; value: string; min_subtotal: string; starts_at: string; expires_at: string;
  usage_limit: string; used_count: number; applies_to: "all" | "products"; product_ids: string[]; campaign_key: string; is_active: boolean;
}

export function DiscountForm({ initial, products, themes }: { initial: DiscountInitial; products: { id: string; name: string }[]; themes: { key: string; name: string }[] }) {
  const { state, pending, onSubmit } = useActionForm(saveDiscountAction);
  const [type, setType] = useState(initial.type);
  const [applies, setApplies] = useState(initial.applies_to);
  const [picked, setPicked] = useState(new Set(initial.product_ids));
  const [filter, setFilter] = useState("");
  const shown = useMemo(() => products.filter((p) => p.name.toLowerCase().includes(filter.toLowerCase())), [products, filter]);
  const fe = state.fieldErrors ?? {};
  const E = ({ k }: { k: string }) => (fe[k] ? <p className="mt-1 text-xs text-ad-bad">{fe[k]}</p> : null);

  return (
    <form onSubmit={onSubmit} className="grid gap-4 lg:grid-cols-3" noValidate>
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <div className="space-y-4 lg:col-span-2">
        <section className="ad-card grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
          <div>
            <label htmlFor="d-code" className="ad-label">Code</label>
            <input id="d-code" name="code" className="ad-input font-medium uppercase placeholder:normal-case" defaultValue={initial.code} placeholder="e.g. BRIDAL15" autoCapitalize="characters" />
            <E k="code" />
            {!fe.code && <p className="mt-1 text-xs text-ad-muted">Customers type this at checkout. Saved in capitals.</p>}
          </div>
          <div>
            <label htmlFor="d-desc" className="ad-label">Internal note</label>
            <input id="d-desc" name="description" className="ad-input" defaultValue={initial.description} placeholder="Who this code is for" />
          </div>
          <fieldset>
            <legend className="ad-label">Discount type</legend>
            <div className="flex gap-2">
              {(["percentage", "fixed"] as const).map((t) => (
                <label key={t} className={`flex flex-1 cursor-pointer items-center justify-center rounded-lg border px-3 py-2 text-sm ${type === t ? "border-ad-ink bg-ad-ink text-white" : "border-ad-line"}`}>
                  <input type="radio" name="type" value={t} checked={type === t} onChange={() => setType(t)} className="sr-only" />
                  {t === "percentage" ? "Percent off" : "Naira off"}
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="d-value" className="ad-label">{type === "percentage" ? "Percent off" : "Amount off (₦)"}</label>
            <input id="d-value" name="value" inputMode="decimal" className="ad-input" defaultValue={initial.value} />
            <E k="value" />
          </div>
          <div>
            <label htmlFor="d-min" className="ad-label">Minimum spend (₦)</label>
            <input id="d-min" name="min_subtotal" inputMode="numeric" className="ad-input" defaultValue={initial.min_subtotal} />
            <p className="mt-1 text-xs text-ad-muted">0 for no minimum. Counted before delivery.</p>
          </div>
          <div>
            <label htmlFor="d-limit" className="ad-label">Total uses allowed</label>
            <input id="d-limit" name="usage_limit" inputMode="numeric" className="ad-input" defaultValue={initial.usage_limit} placeholder="Unlimited" />
            {initial.id && <p className="mt-1 text-xs text-ad-muted">Used {initial.used_count} time{initial.used_count === 1 ? "" : "s"} on paid orders.</p>}
          </div>
        </section>

        <section className="ad-card p-4 sm:p-5">
          <fieldset>
            <legend className="mb-2 font-medium">Applies to</legend>
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2"><input type="radio" name="applies_to" value="all" checked={applies === "all"} onChange={() => setApplies("all")} className="size-4 accent-[#8a6a3b]" /> Every product</label>
              <label className="flex items-center gap-2"><input type="radio" name="applies_to" value="products" checked={applies === "products"} onChange={() => setApplies("products")} className="size-4 accent-[#8a6a3b]" /> Selected products</label>
            </div>
          </fieldset>
          {applies === "products" && (
            <div className="mt-3">
              <label className="sr-only" htmlFor="d-pfilter">Filter products</label>
              <input id="d-pfilter" className="ad-input mb-2" placeholder={`Filter ${products.length} products`} value={filter} onChange={(e) => setFilter(e.target.value)} />
              <p className="mb-2 text-xs text-ad-muted">{picked.size} selected</p>
              <ul className="max-h-72 space-y-1 overflow-y-auto rounded-lg border border-ad-line p-2">
                {shown.map((p) => (
                  <li key={p.id}>
                    <label className="flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-ad-bg">
                      <input type="checkbox" className="size-4 accent-[#8a6a3b]" checked={picked.has(p.id)} onChange={(e) => setPicked((s) => { const n = new Set(s); if (e.target.checked) n.add(p.id); else n.delete(p.id); return n; })} />
                      {p.name}
                    </label>
                  </li>
                ))}
              </ul>
              <E k="product_ids" />
            </div>
          )}
          {applies === "products" && [...picked].map((id) => <input key={id} type="hidden" name="product_ids" value={id} />)}
        </section>
      </div>

      <div className="space-y-4">
        <section className="ad-card space-y-3 p-4 sm:p-5">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_active" defaultChecked={initial.is_active} className="size-4 accent-[#8a6a3b]" /> <span className="font-medium">Active</span></label>
          <div>
            <label htmlFor="d-start" className="ad-label">Starts (Lagos time)</label>
            <input id="d-start" name="starts_at" type="datetime-local" className="ad-input" defaultValue={initial.starts_at} />
          </div>
          <div>
            <label htmlFor="d-end" className="ad-label">Ends (Lagos time)</label>
            <input id="d-end" name="expires_at" type="datetime-local" className="ad-input" defaultValue={initial.expires_at} />
            <E k="expires_at" />
          </div>
          <div>
            <label htmlFor="d-camp" className="ad-label">Show in a theme campaign</label>
            <select id="d-camp" name="campaign_key" className="ad-input" defaultValue={initial.campaign_key}>
              <option value="">None</option>
              {themes.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}
            </select>
            <p className="mt-1 text-xs text-ad-muted">The campaign block shows this code while that theme is live.</p>
          </div>
        </section>
        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton pending={pending}>{initial.id ? "Save code" : "Create code"}</SubmitButton>
          <ResultMessage state={state} />
        </div>
      </div>
    </form>
  );
}
