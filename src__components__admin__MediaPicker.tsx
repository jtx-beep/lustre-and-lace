"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, Upload, X } from "lucide-react";

export interface MediaItem { url: string; path: string | null; size: number | null; createdAt: string | null; source: "upload" | "store" }

export async function uploadImage(file: File): Promise<MediaItem> {
  const fd = new FormData();
  fd.set("file", file);
  const r = await fetch("/api/admin/media", { method: "POST", body: fd });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error ?? "Upload failed.");
  return j.item;
}

/** Button that opens the media library: pick an existing image or upload a new one. */
export function MediaPickerButton({ onPick, label = "Add image" }: { onPick: (url: string, alt?: string) => void; label?: string }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const load = async () => {
    setError(null);
    const r = await fetch("/api/admin/media", { cache: "no-store" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) setError(j.error ?? "Couldn’t load images.");
    else setItems(j.items);
  };
  const pick = (url: string) => { onPick(url); setOpen(false); };

  return (
    <>
      <button type="button" className="ad-btn ad-btn-outline" onClick={() => { setOpen(true); load(); }}>
        <ImagePlus className="size-4" /> {label}
      </button>
      <dialog ref={dialog} onClose={() => setOpen(false)} className="m-auto w-[min(56rem,calc(100vw-1.5rem))] rounded-2xl bg-white p-0 text-ad-ink shadow-2xl backdrop:bg-black/50" aria-labelledby="mp-title">
        <div className="flex items-center justify-between border-b border-ad-line px-4 py-3 sm:px-5">
          <h2 id="mp-title" className="font-medium">Choose an image</h2>
          <button type="button" className="ad-icon-btn" aria-label="Close" onClick={() => setOpen(false)}><X className="size-4" /></button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="sr-only"
              id="mp-file"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                setBusy(true);
                setError(null);
                try {
                  const item = await uploadImage(file);
                  pick(item.url);
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Upload failed.");
                } finally {
                  setBusy(false);
                }
              }}
            />
            <button type="button" className="ad-btn ad-btn-primary" disabled={busy} onClick={() => fileRef.current?.click()}>
              <Upload className="size-4" /> {busy ? "Uploading…" : "Upload from device"}
            </button>
            <span className="text-xs text-ad-muted">JPG, PNG, WebP or AVIF, up to 5 MB. Portrait photos (4:5) look best.</span>
          </div>
          {error && <p role="alert" className="mb-3 text-sm text-ad-bad">{error}</p>}
          {items == null ? (
            <p className="text-sm text-ad-muted">Loading images…</p>
          ) : items.length === 0 ? (
            <p className="text-sm text-ad-muted">No images yet. Upload one to start.</p>
          ) : (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {items.map((it) => (
                <li key={it.url}>
                  <button type="button" onClick={() => pick(it.url)} className="block w-full overflow-hidden rounded-lg border border-ad-line focus-visible:outline-2 focus-visible:outline-ad-brand" aria-label={`Use image ${it.url.split("/").pop()}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={it.url} alt="" loading="lazy" className="aspect-[4/5] w-full bg-ad-bg object-cover" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </dialog>
    </>
  );
}
