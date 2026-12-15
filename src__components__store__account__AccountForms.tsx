"use client";

import { useActionState, useState } from "react";
import { NIGERIAN_STATES } from "@/lib/nigeria";
import { deleteAddressAction, saveAddressAction, updateProfileAction, type ActionState } from "@/lib/account-actions";
import type { Address } from "@/lib/types";

const init: ActionState = { ok: false, error: null };

export function ProfileForm({ fullName, phone, email }: { fullName: string; phone: string; email: string }) {
  const [state, action, pending] = useActionState(updateProfileAction, init);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <div>
        <label className="label" htmlFor="p-name">Full name</label>
        <input id="p-name" name="full_name" className="field" defaultValue={fullName} autoComplete="name" required />
      </div>
      <div>
        <label className="label" htmlFor="p-phone">Phone</label>
        <input id="p-phone" name="phone" type="tel" className="field" defaultValue={phone} autoComplete="tel" />
      </div>
      <div className="sm:col-span-2">
        <p className="text-sm text-muted">Email: {email}</p>
      </div>
      <div className="flex items-center gap-4 sm:col-span-2">
        <button className="btn btn-dark" disabled={pending}>{pending ? "Saving…" : "Save profile"}</button>
        {state.error && <p role="alert" className="text-sm text-sale">{state.error}</p>}
        {state.ok && <p role="status" className="text-sm">{state.message}</p>}
      </div>
    </form>
  );
}

function AddressForm({ a, onDone }: { a?: Address; onDone: () => void }) {
  const [state, action, pending] = useActionState(async (s: ActionState, fd: FormData) => {
    const r = await saveAddressAction(s, fd);
    if (r.ok) onDone();
    return r;
  }, init);
  return (
    <form action={action} className="grid gap-4 rounded-2xl border border-line bg-surface p-4 sm:grid-cols-2 sm:p-5">
      <input type="hidden" name="id" value={a?.id ?? ""} />
      <div>
        <label className="label" htmlFor={`a-label-${a?.id}`}>Label <span className="font-normal text-muted">(optional)</span></label>
        <input id={`a-label-${a?.id}`} name="label" className="field" placeholder="Home, Office…" defaultValue={a?.label ?? ""} />
      </div>
      <div>
        <label className="label" htmlFor={`a-name-${a?.id}`}>Recipient</label>
        <input id={`a-name-${a?.id}`} name="full_name" className="field" defaultValue={a?.full_name ?? ""} required />
      </div>
      <div>
        <label className="label" htmlFor={`a-phone-${a?.id}`}>Phone</label>
        <input id={`a-phone-${a?.id}`} name="phone" type="tel" className="field" defaultValue={a?.phone ?? ""} required />
      </div>
      <div>
        <label className="label" htmlFor={`a-state-${a?.id}`}>State</label>
        <select id={`a-state-${a?.id}`} name="state" className="field" defaultValue={a?.state ?? "Lagos"}>
          {NIGERIAN_STATES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor={`a-line-${a?.id}`}>Street address</label>
        <input id={`a-line-${a?.id}`} name="address_line" className="field" defaultValue={a?.address_line ?? ""} required />
      </div>
      <div>
        <label className="label" htmlFor={`a-city-${a?.id}`}>City or area</label>
        <input id={`a-city-${a?.id}`} name="city" className="field" defaultValue={a?.city ?? ""} required />
      </div>
      <label className="flex min-h-11 items-center gap-3 self-end text-sm">
        <input type="checkbox" name="is_default" className="size-4 accent-[var(--c-primary)]" defaultChecked={a?.is_default} /> Default address
      </label>
      {state.error && <p role="alert" className="text-sm text-sale sm:col-span-2">{state.error}</p>}
      <div className="flex gap-3 sm:col-span-2">
        <button className="btn btn-dark" disabled={pending}>{pending ? "Saving…" : "Save address"}</button>
        <button type="button" className="btn btn-outline" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}

export function AddressBook({ addresses }: { addresses: Address[] }) {
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      {addresses.length === 0 && editing !== "new" && <p className="text-muted">No saved addresses yet. Add one to check out faster.</p>}
      <ul className="grid gap-4 md:grid-cols-2">
        {addresses.map((a) =>
          editing === a.id ? (
            <li key={a.id} className="md:col-span-2"><AddressForm a={a} onDone={() => setEditing(null)} /></li>
          ) : (
            <li key={a.id} className="rounded-2xl border border-line bg-surface p-4 text-sm">
              <p className="font-medium">{a.label ?? "Address"}{a.is_default && <span className="ml-2 rounded-full bg-surface-alt px-2 py-0.5 text-xs font-normal text-muted">Default</span>}</p>
              <p className="mt-1">{a.full_name}, {a.phone}</p>
              <p className="text-muted">{a.address_line}, {a.city}, {a.state}</p>
              <div className="mt-3 flex gap-4">
                <button type="button" className="min-h-9 underline underline-offset-4" onClick={() => setEditing(a.id)}>Edit</button>
                <form action={deleteAddressAction}>
                  <input type="hidden" name="id" value={a.id} />
                  <button className="min-h-9 text-muted underline underline-offset-4 hover:text-sale">Remove</button>
                </form>
              </div>
            </li>
          ),
        )}
      </ul>
      {editing === "new" ? <AddressForm onDone={() => setEditing(null)} /> : <button type="button" className="btn btn-outline" onClick={() => setEditing("new")}>Add an address</button>}
    </div>
  );
}
