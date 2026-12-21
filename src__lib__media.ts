import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { isSupabaseConfigured, publicEnv } from "./env";
import { supabaseForRequest } from "./supabase/server";
import { serviceDb } from "./db";
import type { Category, ProductImage } from "./types";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const BUCKET = "media";
// Demo uploads live beside the demo data file (writable locally and in /tmp on Vercel).
const DEMO_DIR = path.join(process.env.VERCEL ? "/tmp/lustre-demo-store" : path.join(process.cwd(), ".demo-store"), "media");
export const MEDIA_NAME = /^\d{4}-\d{2}\/[0-9a-f-]{36}\.(jpg|png|webp|avif|ico)$/;

export interface MediaItem { url: string; path: string | null; size: number | null; createdAt: string | null; source: "upload" | "store" }

/** Detects the real file type from its first bytes. SVG and anything unknown are refused (SVG can carry scripts). */
export function sniffImage(buf: Uint8Array): { ext: "jpg" | "png" | "webp" | "avif" | "ico"; mime: string } | null {
  const s = (a: number, b: number) => String.fromCharCode(...buf.slice(a, b));
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (buf[0] === 0x89 && s(1, 4) === "PNG") return { ext: "png", mime: "image/png" };
  if (s(0, 4) === "RIFF" && s(8, 12) === "WEBP") return { ext: "webp", mime: "image/webp" };
  if (s(4, 8) === "ftyp" && /^avi[fs]$/.test(s(8, 12))) return { ext: "avif", mime: "image/avif" };
  if (buf[0] === 0 && buf[1] === 0 && buf[2] === 1 && buf[3] === 0) return { ext: "ico", mime: "image/x-icon" };
  return null;
}

export const MIME_BY_EXT: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif", ico: "image/x-icon" };

export async function saveUpload(file: File): Promise<MediaItem> {
  if (file.size === 0) throw new Error("The file is empty.");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("Images must be 5 MB or smaller.");
  const buf = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(buf);
  if (!kind) throw new Error("Upload a JPG, PNG, WebP or AVIF image.");
  const name = `${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${kind.ext}`;
  if (isSupabaseConfigured()) {
    // Uploads as the signed-in admin: the storage policy only lets admins write to the bucket.
    const sb = await supabaseForRequest();
    const { error } = await sb.storage.from(BUCKET).upload(name, buf, { contentType: kind.mime, cacheControl: "31536000", upsert: false });
    if (error) throw new Error("Upload failed. Check the media bucket exists (run 0004_storage.sql).");
    const { data } = sb.storage.from(BUCKET).getPublicUrl(name);
    return { url: data.publicUrl, path: name, size: file.size, createdAt: new Date().toISOString(), source: "upload" };
  }
  const full = path.join(DEMO_DIR, name);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, buf);
  return { url: `/media/${name}`, path: name, size: file.size, createdAt: new Date().toISOString(), source: "upload" };
}

export async function listMedia(): Promise<MediaItem[]> {
  const uploads: MediaItem[] = [];
  if (isSupabaseConfigured()) {
    const sb = await supabaseForRequest();
    const { data: folders } = await sb.storage.from(BUCKET).list("", { limit: 100, sortBy: { column: "name", order: "desc" } });
    for (const folder of folders ?? []) {
      if (folder.id) continue; // files at the root are not ours
      const { data: files } = await sb.storage.from(BUCKET).list(folder.name, { limit: 500, sortBy: { column: "created_at", order: "desc" } });
      for (const fl of files ?? []) {
        const p = `${folder.name}/${fl.name}`;
        if (!MEDIA_NAME.test(p)) continue;
        uploads.push({ url: sb.storage.from(BUCKET).getPublicUrl(p).data.publicUrl, path: p, size: (fl.metadata as { size?: number } | null)?.size ?? null, createdAt: fl.created_at ?? null, source: "upload" });
      }
    }
  } else {
    try {
      for (const month of (await fs.readdir(DEMO_DIR)).sort().reverse()) {
        for (const file of await fs.readdir(path.join(DEMO_DIR, month))) {
          const p = `${month}/${file}`;
          if (!MEDIA_NAME.test(p)) continue;
          const st = await fs.stat(path.join(DEMO_DIR, p));
          uploads.push({ url: `/media/${p}`, path: p, size: st.size, createdAt: st.mtime.toISOString(), source: "upload" });
        }
      }
    } catch {
      // no uploads yet
    }
  }
  uploads.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));

  // Images already used by products and categories (e.g. the bundled demo photos).
  const db = serviceDb();
  const [imgs, cats] = await Promise.all([db.select<ProductImage>("product_images", {}), db.select<Category>("categories", {})]);
  const seen = new Set(uploads.map((u) => u.url));
  const store: MediaItem[] = [];
  for (const url of [...imgs.rows.map((i) => i.url), ...cats.rows.map((c) => c.image_url ?? "")]) {
    if (!url || seen.has(url)) continue;
    seen.add(url);
    store.push({ url, path: null, size: null, createdAt: null, source: "store" });
  }
  return [...uploads, ...store];
}

export async function deleteUpload(p: string): Promise<void> {
  if (!MEDIA_NAME.test(p)) throw new Error("Unknown file.");
  if (isSupabaseConfigured()) {
    const sb = await supabaseForRequest();
    const { error } = await sb.storage.from(BUCKET).remove([p]);
    if (error) throw new Error("Couldn’t delete the file.");
    return;
  }
  await fs.rm(path.join(DEMO_DIR, p), { force: true });
}

export async function readDemoUpload(p: string): Promise<Buffer | null> {
  if (!MEDIA_NAME.test(p)) return null;
  try {
    return await fs.readFile(path.join(DEMO_DIR, p));
  } catch {
    return null;
  }
}

export const supabaseStorageBase = () => (publicEnv.supabaseUrl ? `${publicEnv.supabaseUrl}/storage/v1/object/public/${BUCKET}/` : null);
