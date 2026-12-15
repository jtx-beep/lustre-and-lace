import "server-only";
import { assertAdmin } from "../auth/session";
import { userDb } from "../db";

/**
 * Database handle for admin mutations: re-checks the admin role on the server, then acts as the
 * signed-in user so Supabase row level security (is_admin() policies) applies as a second lock.
 */
export async function adminDb() {
  const user = await assertAdmin();
  return { db: await userDb(), user };
}

export type { ActionResult } from "./result";
export { zodFieldErrors } from "./result";

/** Readable message for database errors (unique slug, check constraints…) without leaking internals. */
export function dbMessage(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  if (/duplicate|unique/i.test(m)) return "That value is already used by another record. Choose a different one.";
  if (/sale_price|sale/i.test(m) && /check/i.test(m)) return "Sale price must be lower than the regular price.";
  if (/check constraint|violates/i.test(m)) return "One of the values isn’t allowed. Check the form and try again.";
  if (/Not authorised/i.test(m)) return "Your admin session has ended. Sign in again.";
  console.error("admin action failed", m);
  return "Something went wrong saving this. Try again.";
}
