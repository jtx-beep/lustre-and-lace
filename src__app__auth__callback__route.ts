import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/env";
import { supabaseForRequest } from "@/lib/supabase/server";
import { safeNext } from "@/lib/origin";

/** Handles Supabase email links (confirm sign-up, password recovery). */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = safeNext(url.searchParams.get("next"), "/account");
  if (!isSupabaseConfigured()) return NextResponse.redirect(new URL("/login", url));
  const supabase = await supabaseForRequest();
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
      : { error: new Error("Missing code") };
  if (error) return NextResponse.redirect(new URL("/login?error=link", url));
  return NextResponse.redirect(new URL(next, url));
}
