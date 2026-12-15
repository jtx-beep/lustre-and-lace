"use client";

import { useState } from "react";
import { updateOrderAction } from "@/lib/admin/orders";
import { useActionForm } from "./useActionForm";
import { ResultMessage, SubmitButton } from "./FormBits";
import type { Order } from "@/lib/types";

export function OrderEditor({ order }: { order: Order }) {
  const { state, pending, onSubmit } = useActionForm(updateOrderAction);
  const [status, setStatus] = useState(order.fulfilment_status);
  const paid = order.payment_status === "paid";
  const locked = order.fulfilment_status === "cancelled";
  const opts: [Order["fulfilment_status"], string, boolean][] = [
    ["pending", "Unfulfilled", true],
    ["processing", "Processing", paid],
    ["shipped", "Shipped", paid],
    ["delivered", "Delivered", paid],
    ["cancelled", "Cancelled", order.fulfilment_status !== "delivered"],
  ];
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <input type="hidden" name="id" value={order.id} />
      <div>
        <label htmlFor="fs" className="ad-label">Fulfilment status</label>
        <select id="fs" name="fulfilment_status" className="ad-input" value={status} onChange={(e) => setStatus(e.target.value as Order["fulfilment_status"])} disabled={locked}>
          {opts.map(([v, l, ok]) => <option key={v} value={v} disabled={!ok && v !== order.fulfilment_status}>{l}{!ok && v !== "cancelled" ? " (needs payment)" : ""}</option>)}
        </select>
        {locked && <input type="hidden" name="fulfilment_status" value="cancelled" />}
        {!paid && !locked && <p className="mt-1 text-xs text-ad-muted">Unpaid orders can only stay unfulfilled or be cancelled.</p>}
      </div>
      {status === "cancelled" && order.fulfilment_status !== "cancelled" && paid && (
        <label className="flex items-start gap-2 rounded-lg bg-ad-bg p-3 text-sm">
          <input type="checkbox" name="restock" defaultChecked className="mt-0.5 size-4 accent-[#8a6a3b]" />
          <span>Return the items to stock. Refund the customer in your Paystack dashboard separately.</span>
        </label>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="tn" className="ad-label">Tracking number or rider</label>
          <input id="tn" name="tracking_number" className="ad-input" defaultValue={order.tracking_number ?? ""} placeholder="e.g. GIG-123456 or rider name + phone" />
        </div>
        <div>
          <label htmlFor="carrier" className="ad-label">Carrier</label>
          <input id="carrier" name="carrier" className="ad-input" defaultValue={order.carrier ?? ""} placeholder="GIG Logistics, in-house rider…" />
        </div>
      </div>
      <div>
        <label htmlFor="notes" className="ad-label">Internal notes</label>
        <textarea id="notes" name="admin_notes" rows={3} className="ad-input" defaultValue={order.admin_notes ?? ""} />
        <p className="mt-1 text-xs text-ad-muted">Only admins see these.</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton pending={pending}>{status === "cancelled" && order.fulfilment_status !== "cancelled" ? "Cancel order" : "Save changes"}</SubmitButton>
        <ResultMessage state={state} />
      </div>
    </form>
  );
}
