"use server";

import { revalidatePath } from "next/cache";
import { adminDb, dbMessage } from "./db";
import type { ActionResult } from "./result";
import { sanitizeContent } from "./content-sanitize";
import { f } from "../db";
import { CONTENT_KEYS, DEFAULT_CONTENT, type ContentKey } from "../content";
import type { DraftRow } from "../types";

function parse(fd: FormData): { key: ContentKey; data: unknown } | null {
  const key = String(fd.get("key") ?? "") as ContentKey;
  if (!CONTENT_KEYS.includes(key)) return null;
  try {
    return { key, data: JSON.parse(String(fd.get("data") ?? "null")) };
  } catch {
    return null;
  }
}

const PATHS: Partial<Record<ContentKey, string>> = { home: "/", about: "/about", contact: "/contact", faq: "/faq", policy_shipping: "/shipping", policy_returns: "/returns", policy_privacy: "/privacy", policy_terms: "/terms" };

/** intent "draft": keep a working copy only admins see. intent "publish": make it live and clear the draft. */
export async function saveContentAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const input = parse(fd);
  if (!input) return { ok: false, error: "This content couldn’t be read. Reload the page and try again." };
  const intent = fd.get("intent") === "publish" ? "publish" : "draft";
  const { value, errors } = sanitizeContent(DEFAULT_CONTENT[input.key], input.data);
  if (Object.keys(errors).length) {
    return { ok: false, error: `${Object.keys(errors).length} field${Object.keys(errors).length === 1 ? " needs" : "s need"} attention: ${Object.values(errors)[0]}.`, fieldErrors: errors };
  }
  try {
    const { db, user } = await adminDb();
    const now = new Date().toISOString();
    if (intent === "draft") {
      await db.upsert("drafts", { scope: "content", key: input.key, data: value, updated_at: now, updated_by: user.id }, "scope,key");
    } else {
      await db.upsert("website_content", { key: input.key, data: value, published_at: now, updated_at: now }, "key");
      await db.remove("drafts", [f.eq("scope", "content"), f.eq("key", input.key)]);
    }
  } catch (e) {
    return { ok: false, error: dbMessage(e) };
  }
  revalidatePath(`/admin/content/${input.key}`);
  revalidatePath("/admin/content");
  if (intent === "publish") revalidatePath(PATHS[input.key] ?? "/", input.key === "footer" ? "layout" : "page");
  return { ok: true, error: null, message: intent === "publish" ? "Published. It’s live on the store now." : "Draft saved. Only admins can see it in preview." };
}

export async function discardDraftAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const key = String(fd.get("key") ?? "") as ContentKey;
  if (!CONTENT_KEYS.includes(key)) return { ok: false, error: "Unknown page." };
  try {
    const { db } = await adminDb();
    const draft = await db.first<DraftRow>("drafts", [f.eq("scope", "content"), f.eq("key", key)]);
    if (draft) await db.remove("drafts", [f.eq("scope", "content"), f.eq("key", key)]);
  } catch (e) {
    return { ok: false, error: dbMessage(e) };
  }
  revalidatePath(`/admin/content/${key}`);
  revalidatePath("/admin/content");
  return { ok: true, error: null, message: "Draft discarded." };
}
