"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { Lock, ChevronDown } from "lucide-react";
import { formatNaira } from "@/lib/pricing";
import { NIGERIAN_STATES } from "@/lib/nigeria";
import { useCart, useToast } from "../providers";
import { useQuote } from "./useQuote";

interface SavedAddress { id: string; label: string | null; full_name: string; phone: string; address_line: string; city: string; state: string; is_default: boolean }

const KEY_STORE = "ll-checkout-key";

/** One idempotency key per bag: a double tap or retry reuses it, a changed bag gets a new one. */
function idempotencyKey(signature: string): string {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY_STORE) ?? "null") as { sig: string; key: string } | null;
    if (saved?.sig === signature) return saved.key;
    const key = crypto.randomUUID();
    sessionStorage.setItem(KEY_STORE, JSON.stringify({ sig: signature, key }));
    return key;
  } catch {
    return crypto.randomUUID();
  }
}

export function CheckoutForm({
  user,
  addresses,
  paystackReady,
  cancelled,
}: {
  user: { fullName: string | null; email: string; phone: string | null } | null;
  addresses: SavedAddress[];
  paystackReady: boolean;
  cancelled: boolean;
}) {
  const cart = useCart();
  const toast = useToast();
  const def = addresses.find((a) => a.is_default) ?? addresses[0] ?? null;
  const [form, setForm] = useState({
    fullName: user?.fullName ?? def?.full_name ?? "",
    email: user?.email ?? "",
    phone: user?.phone ?? def?.phone ?? "",
    addressLine: def?.address_line ?? "",
    city: def?.city ?? "",
    state: def?.state ?? "Lagos",
    instructions: "",
  });
  const [method, setMethod] = useState<"standard" | "express" | "pickup">("standard");
  const [saveAddress, setSaveAddress] = useState(!!user && addresses.length === 0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const { quote, loading } = useQuote({ lines: cart.lines, code: cart.discountCode, ready: cart.ready, state: method === "pickup" ? undefined : form.state, city: form.city, method });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const signature = useMemo(() => JSON.stringify([cart.lines, cart.discountCode, method, form]), [cart.lines, cart.discountCode, method, form]);

  useEffect(() => {
    if (cancelled) toast("error", "Payment wasn’t completed, so nothing was charged. Your bag is still here when you’re ready.");
  }, [cancelled, toast]);

  // If the chosen delivery method stops being available (e.g. express outside Lagos), fall back to standard.
  useEffect(() => {
    const opt = quote?.delivery.find((d) => d.method === method);
    if (opt && !opt.available && method !== "standard") setMethod("standard");
  }, [quote, method]);

  if (cart.ready && cart.lines.length === 0 && !submitting) {
    return (
      <div className="py-16 text-center">
        <h2 className="font-heading text-3xl">Your bag is empty</h2>
        <Link href="/shop" className="btn btn-primary mt-6">Browse the shop</Link>
      </div>
    );
  }

  const fieldErr = (name: string) => (error?.field === name ? error.message : null);
  const blocked = !quote || quote.problems.length > 0 || (!quote.shipping && !loading);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || !quote) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: idempotencyKey(signature),
          lines: cart.lines,
          code: cart.discountCode,
          method,
          payment: paystackReady ? "paystack" : "demo",
          saveAddress,
          contact: { fullName: form.fullName, email: form.email, phone: form.phone },
          address: { addressLine: form.addressLine, city: form.city, state: form.state, instructions: form.instructions },
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (d.authorizationUrl) {
        window.location.assign(d.authorizationUrl); // Paystack hosted checkout; the bag is cleared once payment is confirmed
        return;
      }
      if (res.ok && d.redirect) {
        cart.clear();
        sessionStorage.removeItem(KEY_STORE);
        window.location.assign(d.redirect);
        return;
      }
      if (d.redirect) {
        setError({ message: d.error });
        return;
      }
      setError({ message: d.error ?? "Something went wrong. Nothing was charged. Please try again.", field: d.field });
      setSubmitting(false);
    } catch {
      setError({ message: "We couldn’t reach the store. Check your connection; nothing was charged." });
      setSubmitting(false);
    }
  }

  const summary = (
    <div>
      <ul className="space-y-4">
        {(quote?.lines ?? []).map((l) => (
          <li key={l.productId + l.variantId} className="flex gap-3">
            <div className="relative aspect-[4/5] w-16 shrink-0 overflow-hidden rounded-xl bg-surface-alt">
              {l.image && <Image src={l.image} alt="" fill sizes="64px" quality={70} className="object-cover" />}
              <span className="absolute -right-0 top-0 grid size-5 place-items-center rounded-bl-lg bg-ink text-[0.7rem] text-bg">{l.quantity}</span>
            </div>
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-medium leading-snug">{l.name}</p>
              {l.variantName && <p className="text-muted">Length {l.variantName}</p>}
              {l.issue && <p className="text-sale">{l.issue}</p>}
            </div>
            <p className="text-sm tabular-nums">{formatNaira(l.lineTotal)}</p>
          </li>
        ))}
      </ul>
      <dl className="mt-5 space-y-2 border-t border-line pt-4 text-[0.95rem]">
        <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="tabular-nums">{quote ? formatNaira(quote.totals.subtotal) : "…"}</dd></div>
        {quote?.discount && <div className="flex justify-between text-sale"><dt>Discount ({quote.discount.code})</dt><dd className="tabular-nums">−{formatNaira(quote.totals.discount)}</dd></div>}
        <div className="flex justify-between">
          <dt className="text-muted">Delivery</dt>
          <dd className="tabular-nums">{quote?.shipping ? (quote.shipping.fee === 0 ? "Free" : formatNaira(quote.shipping.fee)) : "—"}</dd>
        </div>
        <div className="flex justify-between border-t border-line pt-3 text-lg font-medium"><dt>Total</dt><dd className="tabular-nums">{quote ? formatNaira(quote.totals.total) : "…"}</dd></div>
      </dl>
      {quote?.discountError && cart.discountCode && (
        <p className="mt-3 text-sm text-sale">
          {cart.discountCode}: {quote.discountError}{" "}
          <button type="button" className="underline" onClick={() => cart.setDiscountCode(null)}>Remove code</button>
        </p>
      )}
    </div>
  );

  return (
    <form onSubmit={submit} noValidate className="grid gap-8 lg:grid-cols-[1fr_24rem] lg:gap-14">
      {/* Mobile: collapsible summary at the top */}
      <div className="rounded-[var(--radius-card)] border border-line bg-surface lg:hidden">
        <button type="button" onClick={() => setSummaryOpen((o) => !o)} aria-expanded={summaryOpen} className="flex w-full items-center justify-between px-4 py-3.5 text-sm">
          <span className="flex items-center gap-1.5">{summaryOpen ? "Hide" : "Show"} order summary <ChevronDown className={`size-4 transition-transform ${summaryOpen ? "rotate-180" : ""}`} aria-hidden /></span>
          <span className="font-medium tabular-nums">{quote ? formatNaira(quote.totals.total) : "…"}</span>
        </button>
        {summaryOpen && <div className="border-t border-line p-4">{summary}</div>}
      </div>

      <div className="space-y-10">
        <fieldset>
          <legend className="mb-4 font-heading text-2xl">Contact</legend>
          {!user && <p className="mb-4 text-sm text-muted">Have an account? <Link href="/login?next=/checkout" className="text-ink underline underline-offset-4">Sign in</Link> for faster checkout.</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="fullName">Full name</label>
              <input id="fullName" className="field" autoComplete="name" value={form.fullName} onChange={set("fullName")} required aria-invalid={!!fieldErr("contact.fullName")} />
            </div>
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input id="email" type="email" className="field" autoComplete="email" value={form.email} onChange={set("email")} required aria-invalid={!!fieldErr("contact.email")} />
              <p className="mt-1 text-xs text-muted">So we can reach you about this order</p>
            </div>
            <div>
              <label className="label" htmlFor="phone">Phone</label>
              <input id="phone" type="tel" inputMode="tel" className="field" autoComplete="tel" placeholder="0803 123 4567" value={form.phone} onChange={set("phone")} required aria-invalid={!!fieldErr("contact.phone")} />
              <p className="mt-1 text-xs text-muted">The rider calls this number</p>
            </div>
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-4 font-heading text-2xl">Delivery</legend>
          <div className="space-y-2.5" role="radiogroup">
            {(quote?.delivery ?? []).filter((d) => d.available || d.method === "standard" || d.note).map((d) => (
              <label key={d.method} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors ${method === d.method ? "border-ink bg-surface" : "border-line"} ${!d.available ? "cursor-not-allowed opacity-55" : ""}`}>
                <input type="radio" name="method" className="mt-1 size-4 accent-[var(--c-primary)]" checked={method === d.method} disabled={!d.available} onChange={() => setMethod(d.method)} />
                <span className="flex-1">
                  <span className="flex justify-between gap-3 font-medium">
                    {d.label}
                    <span className="tabular-nums">{d.fee == null ? "" : d.fee === 0 ? "Free" : formatNaira(d.fee)}</span>
                  </span>
                  <span className="block text-sm text-muted">{[d.eta, d.note].filter(Boolean).join(". ")}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {method !== "pickup" && (
          <fieldset>
            <legend className="mb-4 font-heading text-2xl">Delivery address</legend>
            {addresses.length > 0 && (
              <div className="mb-5">
                <label className="label" htmlFor="saved">Saved addresses</label>
                <select
                  id="saved"
                  className="field"
                  defaultValue={def?.id}
                  onChange={(e) => {
                    const a = addresses.find((x) => x.id === e.target.value);
                    if (a) setForm((f) => ({ ...f, fullName: f.fullName || a.full_name, phone: f.phone || a.phone, addressLine: a.address_line, city: a.city, state: a.state }));
                  }}
                >
                  {addresses.map((a) => <option key={a.id} value={a.id}>{a.label ? `${a.label}: ` : ""}{a.address_line}, {a.city}</option>)}
                </select>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="addressLine">Street address</label>
                <input id="addressLine" className="field" autoComplete="street-address" placeholder="House number, street, estate or landmark" value={form.addressLine} onChange={set("addressLine")} aria-invalid={!!fieldErr("address.addressLine")} />
              </div>
              <div>
                <label className="label" htmlFor="state">State</label>
                <select id="state" className="field" autoComplete="address-level1" value={form.state} onChange={set("state")} aria-invalid={!!fieldErr("address.state")}>
                  {NIGERIAN_STATES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="city">City or area</label>
                <input id="city" className="field" autoComplete="address-level2" placeholder={form.state === "Lagos" ? "e.g. Lekki, Ikeja, Yaba" : "City or area"} value={form.city} onChange={set("city")} aria-invalid={!!fieldErr("address.city")} />
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="instructions">Delivery notes <span className="font-normal text-muted">(optional)</span></label>
                <textarea id="instructions" rows={2} className="field" placeholder="Gate code, best time to call…" value={form.instructions} onChange={set("instructions")} />
              </div>
            </div>
            {user && (
              <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                <input type="checkbox" className="size-4 accent-[var(--c-primary)]" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} />
                Save this address to my account
              </label>
            )}
            {quote?.shippingError && <p role="alert" className="mt-3 text-sm text-sale">{quote.shippingError}</p>}
          </fieldset>
        )}

        <section aria-labelledby="pay-h">
          <h2 id="pay-h" className="mb-4 font-heading text-2xl">Payment</h2>
          {paystackReady ? (
            <p className="flex items-start gap-2 text-sm text-muted">
              <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
              You’ll pay on Paystack’s secure page (card, bank transfer or USSD). Your order is confirmed only after Paystack confirms the payment with our server.
            </p>
          ) : (
            <div className="rounded-2xl border border-dashed border-sale/60 bg-surface p-4 text-sm">
              <p className="font-medium">Demo mode: no payment will be taken</p>
              <p className="mt-1 text-muted">Paystack isn’t configured on this store, so this places a demo order marked “unpaid” for testing. Add Paystack test keys to take real test payments.</p>
            </div>
          )}
        </section>

        {error && (
          <div role="alert" className="rounded-2xl bg-surface-alt px-4 py-3 text-sm text-sale">
            {error.message}
          </div>
        )}

        <button type="submit" disabled={submitting || blocked} className="btn btn-primary w-full !min-h-13 text-base lg:hidden">
          {submitting ? "Working…" : paystackReady ? `Pay ${quote ? formatNaira(quote.totals.total) : ""}` : "Place demo order (no payment)"}
        </button>
      </div>

      <aside className="hidden h-fit rounded-[var(--radius-card)] border border-line bg-surface p-6 lg:sticky lg:top-24 lg:block" aria-label="Order summary">
        <h2 className="mb-5 font-heading text-2xl">Order summary</h2>
        {summary}
        <button type="submit" disabled={submitting || blocked} className="btn btn-primary mt-6 w-full">
          {submitting ? "Working…" : paystackReady ? `Pay ${quote ? formatNaira(quote.totals.total) : ""}` : "Place demo order (no payment)"}
        </button>
        <Link href="/cart" className="mt-3 block text-center text-sm underline underline-offset-4">Edit bag</Link>
      </aside>
    </form>
  );
}
