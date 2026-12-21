import "server-only";
import fs from "node:fs";
import path from "node:path";
import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { demoDb } from "../db/demo-store";
import { f } from "../db/types";
import type { Profile } from "../types";

// Demo-mode accounts (only when Supabase is not configured). Passwords are salted scrypt hashes;
// the session cookie is HMAC-signed and httpOnly.

export const DEMO_COOKIE = "ll_demo_session";
const SESSION_DAYS = 7;

export function localSecret(): string {
  if (process.env.DEMO_SESSION_SECRET) return process.env.DEMO_SESSION_SECRET;
  const dir = process.env.VERCEL ? "/tmp/lustre-demo-store" : path.join(process.cwd(), ".demo-store");
  const file = path.join(dir, "session-secret");
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    const s = randomBytes(32).toString("hex");
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(file, s, { mode: 0o600 });
    } catch { /* memory only */ }
    return s;
  }
}

const sign = (payload: string) => createHmac("sha256", localSecret()).update(payload).digest("base64url");

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}
export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const a = Buffer.from(hash, "hex");
  const b = scryptSync(password, salt, 64);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function setDemoSession(userId: string) {
  const exp = Date.now() + SESSION_DAYS * 86400000;
  const payload = `${userId}.${exp}`;
  (await cookies()).set(DEMO_COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: SESSION_DAYS * 86400,
  });
}
export async function clearDemoSession() {
  (await cookies()).delete(DEMO_COOKIE);
}

export async function readDemoSession(): Promise<string | null> {
  const raw = (await cookies()).get(DEMO_COOKIE)?.value;
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 3) return null;
  const [userId, exp, sig] = parts;
  const expected = sign(`${userId}.${exp}`);
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  if (Number(exp) < Date.now()) return null;
  return userId;
}

interface DemoUser { id: string; email: string; password_hash: string; created_at: string }

export function demoAdminEmail(): string {
  return (process.env.DEMO_ADMIN_EMAIL ?? "admin@lustreandlace.demo").toLowerCase();
}

/** Returns the user id when the credentials are valid. */
export async function demoSignIn(email: string, password: string): Promise<string | null> {
  const e = email.toLowerCase();
  // The demo administrator is defined only by server environment variables.
  if (e === demoAdminEmail()) {
    const expected = process.env.DEMO_ADMIN_PASSWORD;
    if (!expected || expected.length < 8) return null;
    const a = Buffer.from(password), b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    let user = await demoDb.first<DemoUser>("demo_users", [f.eq("email", e)]);
    if (!user) [user] = await demoDb.insert<DemoUser>("demo_users", { id: randomUUID(), email: e, password_hash: "env-managed" });
    const profile = await demoDb.first<Profile>("profiles", [f.eq("id", user.id)]);
    if (!profile) await demoDb.insert("profiles", { id: user.id, email: e, full_name: "Store admin", phone: null, role: "admin" });
    else if (profile.role !== "admin") await demoDb.update("profiles", [f.eq("id", user.id)], { role: "admin" });
    return user.id;
  }
  const user = await demoDb.first<DemoUser>("demo_users", [f.eq("email", e)]);
  if (!user || !verifyPassword(password, user.password_hash)) return null;
  return user.id;
}

export async function demoSignUp(email: string, password: string, fullName: string, phone: string | null): Promise<{ id: string } | { error: string }> {
  const e = email.toLowerCase();
  if (e === demoAdminEmail()) return { error: "This email can’t be used for a customer account." };
  if (await demoDb.first("demo_users", [f.eq("email", e)])) return { error: "An account with this email already exists. Sign in instead." };
  const id = randomUUID();
  await demoDb.insert("demo_users", { id, email: e, password_hash: hashPassword(password) });
  // Same rule as the Supabase trigger: every new account is a customer.
  await demoDb.insert("profiles", { id, email: e, full_name: fullName, phone, role: "customer" });
  return { id };
}

export async function demoChangePassword(userId: string, password: string) {
  await demoDb.update("demo_users", [f.eq("id", userId)], { password_hash: hashPassword(password) });
}
