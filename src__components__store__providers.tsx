"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";

// ---------------------------------------------------------------------------
// Toasts
// ---------------------------------------------------------------------------
type Toast = { id: number; kind: "success" | "error"; text: string };
const ToastCtx = createContext<(kind: Toast["kind"], text: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

function ToastViewport({ toasts, dismiss }: { toasts: Toast[]; dismiss: (id: number) => void }) {
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[80] flex flex-col items-center gap-2 px-4 sm:bottom-6">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-bg shadow-lg"
          style={{ animation: "ll-rise 220ms var(--ease-soft) both" }}
        >
          {t.kind === "success" ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden /> : <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />}
          <p className="flex-1">{t.text}</p>
          <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="-m-1 p-1 opacity-70 hover:opacity-100">
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Cart (persisted in localStorage; prices are always recalculated by the server)
// ---------------------------------------------------------------------------
export interface CartLine {
  productId: string;
  variantId: string | null;
  quantity: number;
}
interface CartApi {
  lines: CartLine[];
  count: number;
  ready: boolean;
  add: (line: CartLine) => void;
  setQuantity: (productId: string, variantId: string | null, quantity: number) => void;
  remove: (productId: string, variantId: string | null) => void;
  clear: () => void;
  discountCode: string | null;
  setDiscountCode: (code: string | null) => void;
}
const CartCtx = createContext<CartApi | null>(null);
export function useCart() {
  const c = useContext(CartCtx);
  if (!c) throw new Error("useCart outside provider");
  return c;
}

// ---------------------------------------------------------------------------
// Wishlist (localStorage for guests; synced to the account when signed in)
// ---------------------------------------------------------------------------
interface WishlistApi {
  ids: string[];
  has: (id: string) => boolean;
  toggle: (id: string, name?: string) => void;
}
const WishCtx = createContext<WishlistApi | null>(null);
export function useWishlist() {
  const c = useContext(WishCtx);
  if (!c) throw new Error("useWishlist outside provider");
  return c;
}

const CART_KEY = "ll-cart-v1";
const CODE_KEY = "ll-code-v1";
const WISH_KEY = "ll-wishlist-v1";
const MAX_QTY = 10;

const same = (a: CartLine, productId: string, variantId: string | null) => a.productId === productId && (a.variantId ?? null) === (variantId ?? null);

export function StoreProviders({ children, signedIn }: { children: React.ReactNode; signedIn: boolean }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const toast = useCallback((kind: Toast["kind"], text: string) => {
    const id = nextId.current++;
    setToasts((t) => [...t.slice(-2), { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  }, []);

  const [lines, setLines] = useState<CartLine[]>([]);
  const [discountCode, setCode] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [wish, setWish] = useState<string[]>([]);

  useEffect(() => {
    try {
      setLines(JSON.parse(localStorage.getItem(CART_KEY) ?? "[]"));
      setCode(localStorage.getItem(CODE_KEY));
      setWish(JSON.parse(localStorage.getItem(WISH_KEY) ?? "[]"));
    } catch {
      /* corrupted storage: start empty */
    }
    setReady(true);
    const sync = (e: StorageEvent) => {
      if (e.key === CART_KEY) setLines(JSON.parse(e.newValue ?? "[]"));
      if (e.key === WISH_KEY) setWish(JSON.parse(e.newValue ?? "[]"));
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(CART_KEY, JSON.stringify(lines));
  }, [lines, ready]);
  useEffect(() => {
    if (!ready) return;
    if (discountCode) localStorage.setItem(CODE_KEY, discountCode);
    else localStorage.removeItem(CODE_KEY);
  }, [discountCode, ready]);

  // Signed-in wishlist: load from the account and merge anything saved as a guest.
  useEffect(() => {
    if (!signedIn || !ready) return;
    let cancelled = false;
    const local: string[] = JSON.parse(localStorage.getItem(WISH_KEY) ?? "[]");
    fetch("/api/wishlist", { method: local.length ? "POST" : "GET", headers: { "content-type": "application/json" }, body: local.length ? JSON.stringify({ add: local }) : undefined })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d?.ids) {
          setWish(d.ids);
          localStorage.setItem(WISH_KEY, JSON.stringify(d.ids));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [signedIn, ready]);

  const cart = useMemo<CartApi>(
    () => ({
      lines,
      ready,
      count: lines.reduce((s, l) => s + l.quantity, 0),
      add: (line) =>
        setLines((cur) => {
          const hit = cur.find((l) => same(l, line.productId, line.variantId));
          if (hit) return cur.map((l) => (l === hit ? { ...l, quantity: Math.min(MAX_QTY, l.quantity + line.quantity) } : l));
          return [...cur, { ...line, quantity: Math.min(MAX_QTY, line.quantity) }];
        }),
      setQuantity: (productId, variantId, quantity) =>
        setLines((cur) =>
          quantity <= 0
            ? cur.filter((l) => !same(l, productId, variantId))
            : cur.map((l) => (same(l, productId, variantId) ? { ...l, quantity: Math.min(MAX_QTY, quantity) } : l)),
        ),
      remove: (productId, variantId) => setLines((cur) => cur.filter((l) => !same(l, productId, variantId))),
      clear: () => {
        setLines([]);
        setCode(null);
      },
      discountCode,
      setDiscountCode: setCode,
    }),
    [lines, ready, discountCode],
  );

  const wishlist = useMemo<WishlistApi>(
    () => ({
      ids: wish,
      has: (id) => wish.includes(id),
      toggle: (id, name) => {
        const adding = !wish.includes(id);
        const next = adding ? [...wish, id] : wish.filter((x) => x !== id);
        setWish(next);
        localStorage.setItem(WISH_KEY, JSON.stringify(next));
        toast("success", adding ? `${name ?? "Item"} saved to your wishlist` : `${name ?? "Item"} removed from your wishlist`);
        if (signedIn) {
          fetch("/api/wishlist", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(adding ? { add: [id] } : { remove: [id] }),
          }).catch(() => toast("error", "We couldn’t update your wishlist. Check your connection."));
        }
      },
    }),
    [wish, signedIn, toast],
  );

  return (
    <ToastCtx.Provider value={toast}>
      <CartCtx.Provider value={cart}>
        <WishCtx.Provider value={wishlist}>{children}</WishCtx.Provider>
      </CartCtx.Provider>
      <ToastViewport toasts={toasts} dismiss={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
    </ToastCtx.Provider>
  );
}
