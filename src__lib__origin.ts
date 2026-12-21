import "server-only";
import { headers } from "next/headers";
import { publicEnv } from "./env";

/** Absolute origin for links in emails and payment callbacks. Prefers NEXT_PUBLIC_APP_URL. */
export async function appOrigin(): Promise<string> {
  if (publicEnv.appUrl) return publicEnv.appUrl;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3400";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("192.168.") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Only allow same-site relative redirects (prevents open redirects via ?next=). */
export function safeNext(next: unknown, fallback = "/account"): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
