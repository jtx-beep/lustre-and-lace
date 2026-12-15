"use client";

import { useEffect } from "react";

/**
 * Inside the admin's live-preview iframe: applies unsaved colour/font/text changes sent by the theme
 * editor (same-origin postMessage only) and keeps preview parameters on in-frame navigation.
 */
export function PreviewBridge() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-store-theme]");
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || !root) return;
      const msg = e.data as { type?: string; vars?: Record<string, string>; texts?: Record<string, string>; images?: Record<string, string>; decorations?: boolean };
      if (msg?.type !== "ll-theme-preview") return;
      for (const [k, v] of Object.entries(msg.vars ?? {})) root.style.setProperty(k, v);
      for (const [k, v] of Object.entries(msg.texts ?? {})) {
        document.querySelectorAll<HTMLElement>(`[data-preview="${k}"]`).forEach((el) => {
          el.textContent = v;
        });
      }
      for (const [k, v] of Object.entries(msg.images ?? {})) {
        // Same-origin paths or this project's storage only (the editor already restricts the picker).
        if (!v.startsWith("/") && !v.startsWith("https://")) continue;
        document.querySelectorAll<HTMLImageElement>(`img[data-preview-img="${k}"]`).forEach((img) => {
          img.removeAttribute("srcset");
          img.src = v;
        });
      }
      if (typeof msg.decorations === "boolean") {
        document.querySelectorAll<HTMLElement>("[data-deco]").forEach((el) => {
          el.style.display = msg.decorations ? "" : "none";
        });
      }
    };
    window.addEventListener("message", onMessage);
    window.parent?.postMessage({ type: "ll-preview-ready" }, window.location.origin);

    const keep = new URLSearchParams(window.location.search);
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest("a");
      if (!a || a.origin !== window.location.origin) return;
      const url = new URL(a.href);
      for (const k of ["__preview", "draft", "__at", "__content"]) {
        const v = keep.get(k);
        if (v && !url.searchParams.has(k)) url.searchParams.set(k, v);
      }
      a.href = url.toString();
    };
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("message", onMessage);
      document.removeEventListener("click", onClick, true);
    };
  }, []);
  return null;
}
