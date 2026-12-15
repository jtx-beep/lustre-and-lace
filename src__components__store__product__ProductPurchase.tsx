"use client";

import { useState } from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag } from "lucide-react";
import type { PriceInfo } from "@/lib/pricing";
import { Price } from "../Price";
import { WishlistButton } from "../WishlistButton";
import { useCart, useToast } from "../providers";

export interface PurchaseVariant {
  id: string;
  label: string;
  price: PriceInfo;
  stock: number;
}

export function ProductPurchase({
  productId,
  name,
  basePrice,
  baseStock,
  variants,
  lowStockThreshold,
  whatsappHref,
}: {
  productId: string;
  name: string;
  basePrice: PriceInfo;
  baseStock: number;
  variants: PurchaseVariant[];
  lowStockThreshold: number;
  whatsappHref: string | null;
}) {
  const cart = useCart();
  const toast = useToast();
  const firstAvailable = variants.find((v) => v.stock > 0) ?? variants[0] ?? null;
  const [variantId, setVariantId] = useState<string | null>(firstAvailable?.id ?? null);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const variant = variants.find((v) => v.id === variantId) ?? null;
  const price = variant?.price ?? basePrice;
  const stock = variant ? variant.stock : baseStock;
  const max = Math.max(1, Math.min(10, stock));

  return (
    <div>
      <Price price={price} size="lg" />

      {variants.length > 0 && (
        <fieldset className="mt-7">
          <legend className="mb-3 text-sm font-medium">
            Length{variant ? <span className="font-normal text-muted">: {variant.label}</span> : null}
          </legend>
          <div className="flex flex-wrap gap-2">
            {variants.map((v) => {
              const on = v.id === variantId;
              const out = v.stock <= 0;
              return (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={on}
                  disabled={out}
                  onClick={() => {
                    setVariantId(v.id);
                    setQty(1);
                  }}
                  className={`min-h-11 min-w-[4.25rem] rounded-full border px-4 text-sm transition-colors ${on ? "border-ink bg-ink text-bg" : "border-line bg-surface hover:border-ink"} ${out ? "cursor-not-allowed line-through opacity-45" : ""}`}
                >
                  {v.label}
                  {out && <span className="sr-only"> (sold out)</span>}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <p className={`mt-5 text-sm ${stock <= 0 ? "text-sale" : stock <= lowStockThreshold ? "text-sale" : "text-muted"}`} aria-live="polite">
        {stock <= 0 ? "Sold out in this length" : stock <= lowStockThreshold ? `Only ${stock} left` : "In stock, ready to finish and ship"}
      </p>

      <div className="mt-5 flex items-stretch gap-2.5 sm:gap-3">
        <div className="flex shrink-0 items-center rounded-full border border-line bg-surface">
          <button type="button" className="grid h-12 w-10 place-items-center disabled:opacity-40 sm:w-12" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="Decrease quantity">
            <Minus className="size-4" />
          </button>
          <span className="w-8 text-center tabular-nums" aria-live="polite" aria-label={`Quantity ${qty}`}>{qty}</span>
          <button type="button" className="grid h-12 w-10 place-items-center disabled:opacity-40 sm:w-12" onClick={() => setQty((q) => Math.min(max, q + 1))} disabled={qty >= max || stock <= 0} aria-label="Increase quantity">
            <Plus className="size-4" />
          </button>
        </div>
        <button
          type="button"
          disabled={stock <= 0 || (variants.length > 0 && !variant)}
          onClick={() => {
            cart.add({ productId, variantId: variant?.id ?? null, quantity: qty });
            setAdded(true);
            toast("success", `${name}${variant ? ` (${variant.label})` : ""} added to your bag`);
          }}
          className="btn btn-primary min-w-0 flex-1 !px-4"
        >
          <ShoppingBag className="size-4" aria-hidden />
          {stock <= 0 ? "Sold out" : "Add to bag"}
        </button>
        <WishlistButton id={productId} name={name} variant="inline" />
      </div>
      {added && (
        <div className="mt-3 flex flex-wrap gap-3 text-sm">
          <Link href="/cart" className="underline underline-offset-4">View bag ({cart.count})</Link>
          <Link href="/checkout" className="underline underline-offset-4">Checkout</Link>
        </div>
      )}
      {whatsappHref && (
        <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-sm underline decoration-primary decoration-2 underline-offset-[6px]">
          Ask a stylist about this unit on WhatsApp
        </a>
      )}
    </div>
  );
}
