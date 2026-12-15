"use client";

import { useEffect } from "react";
import { useCart } from "../providers";

/** Empties the bag once a payment has been confirmed (the bag survives failed or cancelled payments). */
export function ClearCart() {
  const cart = useCart();
  useEffect(() => {
    if (cart.ready && cart.lines.length) {
      cart.clear();
      try { sessionStorage.removeItem("ll-checkout-key"); } catch { /* ignore */ }
    }
  }, [cart]);
  return null;
}
