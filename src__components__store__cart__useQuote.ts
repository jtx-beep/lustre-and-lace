"use client";

import { useEffect, useRef, useState } from "react";
import type { Quote } from "@/lib/checkout";
import type { CartLine } from "../providers";

/** Asks the server to price the bag whenever it (or the delivery details) change. */
export function useQuote(args: { lines: CartLine[]; code: string | null; ready: boolean; state?: string; city?: string; method?: string }) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);
  const body = JSON.stringify({ lines: args.lines, code: args.code, state: args.state || undefined, city: args.city || undefined, method: args.method || undefined });

  useEffect(() => {
    if (!args.ready) return;
    const id = ++seq.current;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await fetch("/api/cart/quote", { method: "POST", headers: { "content-type": "application/json" }, body });
        const d = await r.json();
        if (id !== seq.current) return;
        if (!r.ok) throw new Error(d.error ?? "Couldn’t price your bag.");
        setQuote(d);
        setError(null);
      } catch (e) {
        if (id === seq.current) setError((e as Error).message || "Check your connection and try again.");
      } finally {
        if (id === seq.current) setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [body, args.ready]);

  return { quote, loading, error };
}
