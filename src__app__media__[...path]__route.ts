import { MIME_BY_EXT, readDemoUpload } from "@/lib/media";

// Serves images uploaded in demo mode (with Supabase, uploads are served from Storage instead).
export async function GET(_: Request, ctx: RouteContext<"/media/[...path]">) {
  const { path } = await ctx.params;
  const p = path.join("/");
  const buf = await readDemoUpload(p);
  if (!buf) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": MIME_BY_EXT[p.split(".").pop()!] ?? "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
