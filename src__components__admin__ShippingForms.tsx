"use client";

import { useState } from "react";
import { saveShippingSettingsAction, saveZoneAction } from "@/lib/admin/shipping-actions";
import { NIGERIAN_STATES } from "@/lib/nigeria";
import { useActionForm } from "./useActionForm";
import { ResultMessage, SubmitButton } from "./FormBits";
import type { ShippingSettings, ShippingZone } from "@/lib/types";

function StatePicker({ name, initial, taken = {} }: { name: string; initial: string[]; taken?: Record<string, string> }) {
  const [sel, setSel] = useState(new Set(initial));
  return (
    <div>
      <div className="mb-2 flex gap-3 text-xs">
        <span className="text-ad-muted">{sel.size} selected</span>
        <button type="button" className="text-ad-brand underline" onClick={() => setSel(new Set())}>Clear</button>
      </div>
      <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
        {NIGERIAN_STATES.map((s) => {
          const owner = taken[s];
          return (
            <label key={s} className={`flex items-center gap-2 rounded px-1.5 py-1 text-sm ${owner && !sel.has(s) ? "text-ad-muted" : ""}`} title={owner ? `In ${owner}` : undefined}>
              <input type="checkbox" name={name} value={s} className="size-4 accent-[#8a6a3b]" checked={sel.has(s)} onChange={(e) => setSel((x) => { const n = new Set(x); if (e.target.checked) n.add(s); else n.delete(s); return n; })} />
              <span className="truncate">{s}{owner && !sel.has(s) ? "*" : ""}</span>
            </label>
          );
        })}
      </div>
      {Object.keys(taken).length > 0 && <p className="mt-1 text-xs text-ad-muted">* already in another active zone</p>}
    </div>
  );
}

export function ZoneForm({ zone, taken }: { zone?: ShippingZone; taken: Record<string, string> }) {
  const [resetKey, setResetKey] = useState(0);
  const { state, pending, onSubmit } = useActionForm(saveZoneAction, {
    onSuccess: (form) => {
      if (zone) return;
      form?.reset();
      setResetKey((k) => k + 1);
    },
  });
  const k = zone?.id ?? "new";
  const fe = state.fieldErrors ?? {};
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-4" noValidate>
      {zone && <input type="hidden" name="id" value={zone.id} />}
      <div className="sm:col-span-2">
        <label className="ad-label" htmlFor={`z-name-${k}`}>Zone name</label>
        <input id={`z-name-${k}`} name="name" className="ad-input" defaultValue={zone?.name} placeholder="South-West" />
      </div>
      <div>
        <label className="ad-label" htmlFor={`z-fee-${k}`}>Delivery fee ₦</label>
        <input id={`z-fee-${k}`} name="base_fee" inputMode="numeric" className="ad-input" defaultValue={zone?.base_fee ?? ""} />
      </div>
      <div>
        <label className="ad-label" htmlFor={`z-sort-${k}`}>Position</label>
        <input id={`z-sort-${k}`} name="sort_order" inputMode="numeric" className="ad-input" defaultValue={zone?.sort_order ?? 0} />
      </div>
      <div>
        <label className="ad-label" htmlFor={`z-min-${k}`}>Fastest (days)</label>
        <input id={`z-min-${k}`} name="eta_min_days" inputMode="numeric" className="ad-input" defaultValue={zone?.eta_min_days ?? 1} />
      </div>
      <div>
        <label className="ad-label" htmlFor={`z-max-${k}`}>Slowest (days)</label>
        <input id={`z-max-${k}`} name="eta_max_days" inputMode="numeric" className="ad-input" defaultValue={zone?.eta_max_days ?? 3} />
        {fe.eta_max_days && <p className="mt-1 text-xs text-ad-bad">{fe.eta_max_days}</p>}
      </div>
      <label className="flex items-center gap-2 self-end pb-2 text-sm sm:col-span-2"><input type="checkbox" name="is_active" defaultChecked={zone?.is_active ?? true} className="size-4 accent-[#8a6a3b]" /> Active</label>
      <fieldset className="sm:col-span-4">
        <legend className="ad-label">States in this zone</legend>
        <StatePicker key={resetKey} name="states" initial={zone?.states ?? []} taken={taken} />
        {fe.states && <p className="mt-1 text-xs text-ad-bad">{fe.states}</p>}
      </fieldset>
      <div className="sm:col-span-4">
        <label className="ad-label" htmlFor={`z-city-${k}`}>Different fees for some cities</label>
        <textarea id={`z-city-${k}`} name="city_fees" rows={3} className="ad-input font-mono text-sm" defaultValue={(zone?.city_fees ?? []).map((c) => `${c.city}: ${c.fee}`).join("\n")} placeholder={"Lekki: 5000\nIkorodu: 6500"} />
        {fe.city_fees ? <p className="mt-1 text-xs text-ad-bad">{fe.city_fees}</p> : <p className="mt-1 text-xs text-ad-muted">One city per line. Other cities pay the zone fee.</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-4">
        <SubmitButton pending={pending}>{zone ? "Save zone" : "Add zone"}</SubmitButton>
        <ResultMessage state={state} />
      </div>
    </form>
  );
}

export function ShippingSettingsForm({ s }: { s: ShippingSettings }) {
  const { state, pending, onSubmit } = useActionForm(saveShippingSettingsAction);
  const fe = state.fieldErrors ?? {};
  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="ad-label" htmlFor="s-free">Free delivery over ₦</label>
          <input id="s-free" name="free_shipping_threshold" inputMode="numeric" className="ad-input" defaultValue={s.free_shipping_threshold ?? ""} placeholder="No free delivery" />
        </div>
        <div>
          <label className="ad-label" htmlFor="s-fb">Fee for states without a zone ₦</label>
          <input id="s-fb" name="fallback_fee" inputMode="numeric" className="ad-input" defaultValue={s.fallback_fee ?? ""} placeholder="Don’t deliver there" />
        </div>
        <div>
          <label className="ad-label" htmlFor="s-fbeta">Their delivery time</label>
          <input id="s-fbeta" name="fallback_eta" className="ad-input" defaultValue={s.fallback_eta} />
        </div>
      </div>
      <fieldset className="rounded-xl border border-ad-line p-4">
        <legend className="px-1 text-sm font-medium">Express delivery</legend>
        <label className="mb-3 flex items-center gap-2 text-sm"><input type="checkbox" name="express_enabled" defaultChecked={s.express.enabled} className="size-4 accent-[#8a6a3b]" /> Offer express</label>
        <div className="grid gap-3 sm:grid-cols-3">
          <div><label className="ad-label" htmlFor="s-exl">Label</label><input id="s-exl" name="express_label" className="ad-input" defaultValue={s.express.label} /></div>
          <div><label className="ad-label" htmlFor="s-exf">Extra fee ₦</label><input id="s-exf" name="express_fee" inputMode="numeric" className="ad-input" defaultValue={s.express.extra_fee} /></div>
          <div><label className="ad-label" htmlFor="s-exe">Delivery time</label><input id="s-exe" name="express_eta" className="ad-input" defaultValue={s.express.eta} /></div>
        </div>
        <p className="ad-label mt-3">States with express</p>
        <StatePicker name="express_states" initial={s.express.states} />
        {fe["express.states"] && <p className="mt-1 text-xs text-ad-bad">{fe["express.states"]}</p>}
      </fieldset>
      <fieldset className="rounded-xl border border-ad-line p-4">
        <legend className="px-1 text-sm font-medium">Store pickup</legend>
        <label className="mb-3 flex items-center gap-2 text-sm"><input type="checkbox" name="pickup_enabled" defaultChecked={s.pickup.enabled} className="size-4 accent-[#8a6a3b]" /> Offer pickup (free)</label>
        <div className="grid gap-3 sm:grid-cols-3">
          <div><label className="ad-label" htmlFor="s-pl">Label</label><input id="s-pl" name="pickup_label" className="ad-input" defaultValue={s.pickup.label} /></div>
          <div className="sm:col-span-2"><label className="ad-label" htmlFor="s-pa">Address</label><input id="s-pa" name="pickup_address" className="ad-input" defaultValue={s.pickup.address} />{fe["pickup.address"] && <p className="mt-1 text-xs text-ad-bad">{fe["pickup.address"]}</p>}</div>
          <div><label className="ad-label" htmlFor="s-pe">Ready in</label><input id="s-pe" name="pickup_eta" className="ad-input" defaultValue={s.pickup.eta} /></div>
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton pending={pending}>Save delivery settings</SubmitButton>
        <ResultMessage state={state} />
      </div>
    </form>
  );
}
