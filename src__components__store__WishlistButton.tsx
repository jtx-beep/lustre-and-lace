"use client";

import { Heart } from "lucide-react";
import { useWishlist } from "./providers";

export function WishlistButton({ id, name, variant = "overlay" }: { id: string; name: string; variant?: "overlay" | "inline" }) {
  const w = useWishlist();
  const on = w.has(id);
  const label = on ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`;
  if (variant === "inline") {
    return (
      <button type="button" onClick={() => w.toggle(id, name)} aria-pressed={on} aria-label={label} className="btn btn-outline size-12 shrink-0 !p-0">
        <Heart className={`size-5 ${on ? "fill-sale text-sale" : ""}`} aria-hidden />
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        w.toggle(id, name);
      }}
      aria-pressed={on}
      aria-label={label}
      className="grid size-11 place-items-center rounded-full bg-surface/90 text-ink shadow-sm backdrop-blur transition-colors hover:bg-surface"
    >
      <Heart className={`size-[1.15rem] ${on ? "fill-sale text-sale" : ""}`} aria-hidden />
    </button>
  );
}
