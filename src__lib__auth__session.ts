import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "../env";
import { supabaseForRequest } from "../supabase/server";
import { demoDb } from "../db/demo-store";
import { userDb, f } from "../db";
import { readDemoSession } from "./demo-auth";
import type { Profile, SessionUser } from "../types";

/** The signed-in user for this request (verified with the auth server), or null. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  if (isSupabaseConfigured()) {
    const supabase = await supabaseForRequest();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    const db = await userDb();
    const profile = await db.first<Profile>("profiles", [f.eq("id", data.user.id)]);
    return {
      id: data.user.id,
      email: data.user.email ?? profile?.email ?? "",
      fullName: profile?.full_name ?? null,
      phone: profile?.phone ?? null,
      role: profile?.role === "admin" ? "admin" : "customer",
    };
  }
  const id = await readDemoSession();
  if (!id) return null;
  const profile = await demoDb.first<Profile>("profiles", [f.eq("id", id)]);
  if (!profile) return null;
  return { id, email: profile.email, fullName: profile.full_name, phone: profile.phone, role: profile.role };
});

export async function requireUser(next = "/account"): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/** Server-side admin gate. Used by every admin page and every admin action (the URL alone protects nothing). */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/admin");
  if (user.role !== "admin") redirect("/account?denied=admin");
  return user;
}

/** For server actions: returns the admin or throws (no redirect inside mutations). */
export async function assertAdmin(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") throw new Error("Not authorised");
  return user;
}
