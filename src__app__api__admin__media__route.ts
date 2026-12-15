import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { deleteUpload, listMedia, saveUpload } from "@/lib/media";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

async function admin() {
  const u = await getSessionUser();
  return u?.role === "admin" ? u : null;
}
// Session cookies are SameSite=Lax, and this also refuses cross-site requests outright.
function sameOrigin(req: Request) {
  const o = req.headers.get("origin");
  return !o || o === new URL(req.url).origin || o === `${req.headers.get("x-forwarded-proto") ?? "http"}://${req.headers.get("host")}`;
}
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET() {
  if (!(await admin())) return json({ error: "Not authorised" }, 403);
  return json({ items: await listMedia() });
}

export async function POST(req: Request) {
  const u = await admin();
  if (!u) return json({ error: "Not authorised" }, 403);
  if (!sameOrigin(req)) return json({ error: "Bad origin" }, 403);
  if (!rateLimit(`media:${u.id}`, 40, 10 * 60_000)) return json({ error: "Too many uploads. Wait a few minutes." }, 429);
  const fd = await req.formData().catch(() => null);
  const file = fd?.get("file");
  if (!(file instanceof File)) return json({ error: "Choose an image to upload." }, 400);
  try {
    return json({ item: await saveUpload(file) });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Upload failed." }, 400);
  }
}

export async function DELETE(req: Request) {
  if (!(await admin())) return json({ error: "Not authorised" }, 403);
  if (!sameOrigin(req)) return json({ error: "Bad origin" }, 403);
  const p = new URL(req.url).searchParams.get("path") ?? "";
  try {
    await deleteUpload(p);
    return json({ ok: true });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Delete failed." }, 400);
  }
}
