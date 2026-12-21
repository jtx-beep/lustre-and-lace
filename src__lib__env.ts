// Central place for configuration. Secrets (service role, Paystack secret) are only read on the server.

export const publicEnv = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
  paystackPublicKey: process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY ?? "",
  appUrl: (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, ""),
};

/** Supabase is "on" only when the URL, the public key and the server-only service role key are all set. */
export function isSupabaseConfigured(): boolean {
  return Boolean(publicEnv.supabaseUrl && publicEnv.supabaseAnonKey && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function paystackSecret(): string | null {
  const key = process.env.PAYSTACK_SECRET_KEY ?? "";
  if (!key.startsWith("sk_")) return null;
  // This build is wired for Paystack test mode. Live keys are refused unless explicitly allowed.
  if (key.startsWith("sk_live_") && process.env.PAYSTACK_ALLOW_LIVE !== "true") return null;
  return key;
}

export function paystackStatus(): "test" | "live" | "live-blocked" | "missing" {
  const key = process.env.PAYSTACK_SECRET_KEY ?? "";
  if (key.startsWith("sk_test_")) return "test";
  if (key.startsWith("sk_live_")) return process.env.PAYSTACK_ALLOW_LIVE === "true" ? "live" : "live-blocked";
  return "missing";
}

export function isPaystackConfigured(): boolean {
  return paystackSecret() !== null;
}
