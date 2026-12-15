"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { Minus, Plus, Trash2, ShoppingBag } from "lucide-react";
import { formatNaira } from "@/lib/pricing";
import { useCart } from "../providers";
import { useQuote } from "./useQuote";

export function CartView() {
  const cart = useCart();
  const { quote, loading, error } = useQuote({ lines: cart.lines, code: cart.discountCode, ready: cart.ready });
  const [codeInput, setCodeInput] = useState("");

  // Drop lines for products that no longer exist, so the bag and the server agree.
  useEffect(() => {
    if (!quote || !quote.removed) return;
    for (const l of cart.lines) {
      if (!quote.lines.some((q) => q.productId === l.productId && q.variantId === (l.variantId ?? null))) cart.remove(l.productId, l.variantId);
    }
  }, [quote, cart]);

  if (cart.ready && cart.lines.length === 0) {
    return (
      <div className="flex flex-col items-center py-16 text-center">
        <ShoppingBag className="size-10 text-muted" aria-hidden />
        <h2 className="mt-5 font-heading text-3xl">Your bag is empty</h2>
        <p className="mt-2 max-w-sm text-muted">Find a unit you love, or ask a stylist on WhatsApp to help you choose.</p>
        <Link href="/shop" className="btn btn-primary mt-7">Start shopping</Link>
      </div>
    );
  }

  const lines = quote?.lines ?? [];
  const threshold = quote?.freeShippingThreshold ?? null;
  const afterDiscount = quote ? quote.totals.subtotal - quote.totals.discount : 0;
  const toFree = threshold != null ? Math.max(0, threshold - afterDiscount) : null;

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_24rem] lg:gap-14">
      <section aria-label="Items in your bag">
        {quote?.removed ? <p className="mb-4 rounded-xl bg-surface-alt px-4 py-3 text-sm">Some items were removed because they’re no longer available.</p> : null}
        {error && <p role="alert" className="mb-4 rounded-xl bg-surface-alt px-4 py-3 text-sm text-sale">{error}</p>}
        <ul className="divide-y divide-line border-y border-line" aria-busy={loading}>
          {!quote && cart.lines.map((l) => (
            <li key={l.productId + l.variantId} className="flex gap-4 py-5">
              <div className="aspect-[4/5] w-24 animate-pulse rounded-2xl bg-surface-alt" />
              <div className="flex-1 space-y-2 py-1"><div className="h-4 w-2/3 rounded bg-surface-alt" /><div className="h-4 w-1/3 rounded bg-surface-alt" /></div>
            </li>
          ))}
          {lines.map((l) => (
            <li key={l.productId + l.variantId} className="flex gap-4 py-5">
              <Link href={`/product/${l.slug}`} className="relative aspect-[4/5] w-24 shrink-0 overflow-hidden rounded-2xl bg-surface-alt sm:w-28">
                {l.image && <Image src={l.image} alt="" fill sizes="112px" quality={70} className="object-cover" />}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/product/${l.slug}`} className="font-heading text-lg leading-snug hover:underline">{l.name}</Link>
                    {l.variantName && <p className="text-sm text-muted">Length {l.variantName}</p>}
                  </div>
                  <p className="shrink-0 text-right font-medium tabular-nums">{formatNaira(l.lineTotal)}</p>
                </div>
                <p className="mt-1 text-sm tabular-nums">
                  <span className={l.onSale ? "text-sale" : "text-muted"}>{formatNaira(l.unitPrice)}</span>
                  {l.onSale && <span className="ml-2 text-muted line-through">{formatNaira(l.regularPrice)}</span>}
                  <span className="text-muted"> each</span>
                </p>
                {l.issue && <p className="mt-1 text-sm text-sale">{l.issue}</p>}
                <div className="mt-auto flex items-center justify-between gap-3 pt-3">
                  <div className="flex items-center rounded-full border border-line bg-surface">
                    <button type="button" className="grid size-10 place-items-center disabled:opacity-40" aria-label={`Decrease quantity of ${l.name}`} disabled={l.quantity <= 1} onClick={() => cart.setQuantity(l.productId, l.variantId, l.quantity - 1)}>
                      <Minus className="size-4" />
                    </button>
                    <span className="w-7 text-center text-sm tabular-nums">{l.quantity}</span>
                    <button type="button" className="grid size-10 place-items-center disabled:opacity-40" aria-label={`Increase quantity of ${l.name}`} disabled={l.quantity >= Math.min(10, l.stock)} onClick={() => cart.setQuantity(l.productId, l.variantId, l.quantity + 1)}>
                      <Plus className="size-4" />
                    </button>
                  </div>
                  <button type="button" onClick={() => cart.remove(l.productId, l.variantId)} className="inline-flex min-h-10 items-center gap-1.5 px-1 text-sm text-muted hover:text-ink">
                    <Trash2 className="size-4" aria-hidden /> Remove
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <Link href="/shop" className="mt-6 inline-block text-sm underline underline-offset-4">Continue shopping</Link>
      </section>

      <aside className="h-fit rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-6 lg:sticky lg:top-24" aria-label="Order summary">
        <h2 className="font-heading text-2xl">Summary</h2>
        <form
          className="mt-5"
          onSubmit={(e) => {
            e.preventDefault();
            const c = codeInput.trim().toUpperCase();
            if (c) cart.setDiscountCode(c);
            setCodeInput("");
          }}
        >
          <label htmlFor="code" className="label">Discount code</label>
          {cart.discountCode ? (
            <div className="flex items-center justify-between rounded-xl border border-dashed border-primary px-3 py-2 text-sm">
              <span><span className="font-medium">{cart.discountCode}</span>{quote?.discount && <span className="text-muted">: {quote.discount.label}</span>}</span>
              <button type="button" onClick={() => cart.setDiscountCode(null)} className="underline underline-offset-4">Remove</button>
            </div>
          ) : (
            <div className="flex gap-2">
              <input id="code" value={codeInput} onChange={(e) => setCodeInput(e.target.value)} className="field flex-1 uppercase placeholder:normal-case" autoComplete="off" placeholder="e.g. WELCOME10" />
              <button className="btn btn-outline !px-4">Apply</button>
            </div>
          )}
          {quote?.discountError && cart.discountCode && <p role="alert" className="mt-2 text-sm text-sale">{quote.discountError}</p>}
        </form>

        <dl className="mt-6 space-y-2.5 text-[0.95rem]">
          <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="tabular-nums">{quote ? formatNaira(quote.totals.subtotal) : "…"}</dd></div>
          {quote?.discount && <div className="flex justify-between text-sale"><dt>Discount ({quote.discount.code})</dt><dd className="tabular-nums">−{formatNaira(quote.totals.discount)}</dd></div>}
          <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd className="text-muted">Calculated at checkout</dd></div>
          <div className="flex justify-between border-t border-line pt-3 text-lg font-medium"><dt>Total so far</dt><dd className="tabular-nums">{quote ? formatNaira(quote.totals.subtotal - quote.totals.discount) : "…"}</dd></div>
        </dl>
        {toFree != null && quote && (
          <p className="mt-4 rounded-xl bg-surface-alt px-3 py-2.5 text-sm">
            {toFree > 0 ? <>Add <span className="font-medium">{formatNaira(toFree)}</span> more for free standard delivery.</> : "Your order qualifies for free standard delivery."}
          </p>
        )}
        {quote && quote.problems.length > 0 && <p role="alert" className="mt-4 text-sm text-sale">{quote.problems.join(" ")}</p>}
        <Link
          href="/checkout"
          aria-disabled={!quote || quote.problems.length > 0}
          className={`btn btn-primary mt-5 w-full ${!quote || quote.problems.length > 0 ? "pointer-events-none opacity-55" : ""}`}
        >
          Checkout
        </Link>
        <p className="mt-3 text-center text-xs text-muted">Secure payment with Paystack: card, transfer or USSD.</p>
      </aside>
    </div>
  );
}
