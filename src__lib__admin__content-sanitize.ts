import { isAllowedImageUrl } from "./validate.ts";

/**
 * Coerces untrusted editor input into the exact shape of a content default: unknown keys are dropped,
 * types are forced, strings are length-capped, image and link fields are checked. Returns the clean
 * value plus readable errors keyed by path (e.g. "hero.imageUrl").
 */
const LIMITS: Record<string, number> = { body: 12000, paragraphs: 2000, answer: 1500, subtitle: 400, intro: 400, studioNote: 400, blurb: 160, note: 300 };
const isImageKey = (k: string) => /image(url)?s?$/i.test(k) || k === "images";
const isLinkKey = (k: string) => k === "href" || k === "link";

export function isSafeLink(v: string): boolean {
  if (v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\")) return true;
  if (/^mailto:[^\s@]+@[^\s@]+$/.test(v) || /^tel:\+?[\d ]{6,20}$/.test(v)) return true;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && /(^|\.)(instagram\.com|tiktok\.com|wa\.me|facebook\.com|youtube\.com|x\.com)$/.test(u.hostname);
  } catch {
    return false;
  }
}

export function sanitizeContent(base: unknown, input: unknown, path = "", key = "", errors: Record<string, string> = {}): { value: unknown; errors: Record<string, string> } {
  const at = path || "(root)";
  if (typeof base === "string") {
    let s = typeof input === "string" ? input : input == null ? "" : String(input);
    s = s.replace(/\r\n/g, "\n").trim().slice(0, LIMITS[key] ?? 300);
    if (isImageKey(key)) {
      if (!s) errors[at] = "Choose an image";
      else if (!isAllowedImageUrl(s)) errors[at] = "Use an uploaded image or a path like /images/…";
    } else if (isLinkKey(key) && s && !isSafeLink(s)) {
      errors[at] = "Use a link on this site (like /shop) or a WhatsApp/Instagram link";
    }
    return { value: s, errors };
  }
  if (typeof base === "boolean") return { value: input === true, errors };
  if (typeof base === "number") {
    const n = Number(input);
    return { value: Number.isFinite(n) ? n : base, errors };
  }
  if (Array.isArray(base)) {
    const template = base[0] ?? "";
    const list = Array.isArray(input) ? input.slice(0, 40) : [];
    const value = list.map((item, i) => sanitizeContent(template, item, `${path}.${i}`.replace(/^\./, ""), isImageKey(key) ? "imageUrl" : key, errors).value);
    // Drop empty strings in plain string lists (e.g. a blank paragraph).
    return { value: typeof template === "string" && !isImageKey(key) ? (value as string[]).filter(Boolean) : value, errors };
  }
  if (base && typeof base === "object") {
    const src = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
    const out: Record<string, unknown> = {};
    for (const [k, b] of Object.entries(base)) out[k] = sanitizeContent(b, src[k], path ? `${path}.${k}` : k, k, errors).value;
    // Buttons need both a label and a link, or neither.
    if ("label" in out && "href" in out && Boolean(out.label) !== Boolean(out.href)) errors[path ? `${path}.href` : "href"] = "A button needs both text and a link";
    return { value: out, errors };
  }
  return { value: base, errors };
}
