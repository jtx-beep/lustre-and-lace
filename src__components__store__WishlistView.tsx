"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import type { CardProduct } from "@/lib/data/catalog";
import { ProductGrid } from "./ProductCard";
import { useWishlist } from "./providers";

export function WishlistView({ signedIn }: { signedIn: boolean }) {
  const w = useWishlist();
  const [items, setItems] = useState<CardProduct[] | null>(null);
  const key = w.ids.join(",");
  useEffect(() => {
    if (!key) { setItems([]); return; }
    let live = true;
    fetch(`/api/products/cards?ids=${key}`).then((r) => r.json()).then((d) => live && setItems(d.items ?? [])).catch(() => live && setItems([]));
    return () => { live = false; };
  }, [key]);

  if (items === null) return <p className="text-muted">Loading your wishlist…</p>;
  if (!items.length) {
    return (
      <div className="flex flex-col items-center py-16 text-center">
        <Heart className="size-10 text-muted" aria-hidden />
        <h2 className="mt-5 font-heading text-3xl">Nothing saved yet</h2>
        <p className="mt-2 max-w-sm text-muted">Tap the heart on any unit to keep it here{signedIn ? "" : ". Sign in to keep your wishlist across devices"}.</p>
        <Link href="/shop" className="btn btn-primary mt-7">Browse the shop</Link>
      </div>
    );
  }
  return (
    <>
      {!signedIn && <p className="mb-6 text-sm text-muted">Saved on this device. <Link href="/login?next=/wishlist" className="text-ink underline underline-offset-4">Sign in</Link> to keep it across devices.</p>}
      <ProductGrid items={items} />
    </>
  );
}
