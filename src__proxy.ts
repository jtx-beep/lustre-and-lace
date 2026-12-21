import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * Runs before matching routes:
 * - With Supabase: refreshes the auth session cookies so server components see a valid session.
 * - Sends signed-out visitors away from /admin and /account early (optimistic check only;
 *   every admin page and action re-checks the role on the server).
 */
// Admin theme preview: ?__preview=<theme>&draft=1&__at=<iso> becomes a request header the storefront
// layout honours only for signed-in admins. ?__content=draft shows unpublished content drafts the same way. Any client-supplied copy of the header is discarded.
function forwardHeaders(request: NextRequest): Headers {
  const h = new Headers(request.headers);
  h.delete("x-ll-preview");
  const sp = request.nextUrl.searchParams;
  if (sp.has("__preview") || sp.has("__at") || sp.get("__content") === "draft") {
    const p = new URLSearchParams();
    const theme = sp.get("__preview");
    const at = sp.get("__at");
    if (theme) p.set("theme", theme);
    if (sp.get("draft") === "1") p.set("draft", "1");
    if (at) p.set("at", at);
    if (sp.get("__content") === "draft") p.set("content", "1");
    h.set("x-ll-preview", p.toString());
  }
  return h;
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request: { headers: forwardHeaders(request) } });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const supabaseOn = Boolean(url && key && process.env.SUPABASE_SERVICE_ROLE_KEY);
  let signedIn = false;

  if (supabaseOn) {
    const supabase = createServerClient(url!, key!, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list, headers) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request: { headers: forwardHeaders(request) } });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
        },
      },
    });
    const { data } = await supabase.auth.getClaims();
    signedIn = Boolean(data?.claims?.sub);
  } else {
    signedIn = Boolean(request.cookies.get("ll_demo_session")?.value);
  }

  const path = request.nextUrl.pathname;
  if (!signedIn && (path.startsWith("/admin") || path.startsWith("/account"))) {
    const to = request.nextUrl.clone();
    to.pathname = "/login";
    to.search = `?next=${encodeURIComponent(path)}`;
    return NextResponse.redirect(to);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|images/|api/media|favicon|.*\\.(?:svg|png|jpg|jpeg|webp|avif|ico)$).*)"],
};
