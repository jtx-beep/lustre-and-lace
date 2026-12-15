"use client";

import { useRef, useState } from "react";
import { Check, Copy, Trash2, Upload } from "lucide-react";
import { uploadImage, type MediaItem } from "./MediaPicker";
import { Badge } from "./ui";

const kb = (n: number | null) => (n == null ? "" : n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);

export function MediaLibrary({ initial, usedBy }: { initial: MediaItem[]; usedBy: Record<string, string[]> }) {
  const [items, setItems] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setMsg(null);
    let done = 0;
    for (const file of Array.from(files).slice(0, 10)) {
      try {
        const item = await uploadImage(file);
        setItems((xs) => [item, ...xs]);
        done++;
      } catch (e) {
        setMsg({ tone: "bad", text: `${file.name}: ${e instanceof Error ? e.message : "upload failed"}` });
      }
    }
    if (done) setMsg((m) => m ?? { tone: "ok", text: `${done} image${done === 1 ? "" : "s"} uploaded.` });
    setBusy(false);
  };

  const remove = async (it: MediaItem) => {
    if (!it.path) return;
    if (!window.confirm("Delete this image? Pages still using it will show a gap.")) return;
    const r = await fetch(`/api/admin/media?path=${encodeURIComponent(it.path)}`, { method: "DELETE" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return setMsg({ tone: "bad", text: j.error ?? "Couldn’t delete." });
    setItems((xs) => xs.filter((x) => x.url !== it.url));
    setMsg({ tone: "ok", text: "Image deleted." });
  };

  return (
    <div>
      <div
        className="mb-4 flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-ad-line bg-white px-4 py-8 text-center"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files); }}
      >
        <Upload className="size-6 text-ad-muted" aria-hidden />
        <p className="text-sm">Drag images here, or</p>
        <input ref={fileRef} id="ml-file" type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" onChange={(e) => { upload(e.target.files); e.target.value = ""; }} />
        <button type="button" className="ad-btn ad-btn-primary" onClick={() => fileRef.current?.click()} disabled={busy}>{busy ? "Uploading…" : "Choose images"}</button>
        <p className="text-xs text-ad-muted">JPG, PNG, WebP or AVIF, up to 5 MB each. Portrait (4:5) for products.</p>
      </div>
      {msg && <p role={msg.tone === "bad" ? "alert" : "status"} className={`mb-4 text-sm ${msg.tone === "bad" ? "text-ad-bad" : "text-ad-ok"}`}>{msg.text}</p>}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {items.map((it) => {
          const uses = usedBy[it.url] ?? [];
          return (
            <li key={it.url} className="ad-card overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={it.url} alt="" loading="lazy" className="aspect-[4/5] w-full bg-ad-bg object-cover" />
              <div className="space-y-2 p-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {it.source === "upload" ? <Badge tone="info">Upload</Badge> : <Badge>Store image</Badge>}
                  {it.size != null && <span className="text-xs text-ad-muted">{kb(it.size)}</span>}
                </div>
                <p className="truncate text-xs text-ad-muted" title={uses.join(", ")}>{uses.length ? `Used by ${uses[0]}${uses.length > 1 ? ` +${uses.length - 1}` : ""}` : "Not used yet"}</p>
                <div className="flex gap-1">
                  <button
                    type="button"
                    className="ad-icon-btn"
                    aria-label="Copy image link"
                    onClick={async () => { await navigator.clipboard.writeText(it.url).catch(() => {}); setCopied(it.url); setTimeout(() => setCopied(null), 1500); }}
                  >
                    {copied === it.url ? <Check className="size-4 text-ad-ok" /> : <Copy className="size-4" />}
                  </button>
                  {it.source === "upload" && (
                    <button type="button" className="ad-icon-btn text-ad-bad" aria-label="Delete image" disabled={uses.length > 0} title={uses.length ? "In use: remove it from those pages first" : undefined} onClick={() => remove(it)}>
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
