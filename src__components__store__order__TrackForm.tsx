"use client";

import { useActionState } from "react";
import { trackOrderAction, type TrackState } from "@/lib/track-actions";

export function TrackForm() {
  const [state, action, pending] = useActionState<TrackState, FormData>(trackOrderAction, { error: null });
  return (
    <form action={action} className="space-y-5">
      <div>
        <label className="label" htmlFor="number">Order number</label>
        <input id="number" name="number" className="field uppercase placeholder:normal-case" placeholder="LL-1024" defaultValue={state.fields?.number} required autoComplete="off" />
      </div>
      <div>
        <label className="label" htmlFor="email">Email used at checkout</label>
        <input id="email" name="email" type="email" className="field" defaultValue={state.fields?.email} required autoComplete="email" />
      </div>
      {state.error && <p role="alert" className="text-sm text-sale">{state.error}</p>}
      <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Finding your order…" : "Track order"}</button>
    </form>
  );
}
