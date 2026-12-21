import "server-only";
import { isSupabaseConfigured } from "../env";
import { demoDb } from "./demo-store";
import { supabaseDb } from "./supabase-db";
import { supabaseAnon, supabaseForRequest, supabaseService } from "../supabase/server";
import type { Db } from "./types";

export { f } from "./types";
export type { Db, Filter } from "./types";

/** Public reads (published catalogue, settings, content). */
export function publicDb(): Db {
  return isSupabaseConfigured() ? supabaseDb(supabaseAnon()) : demoDb;
}

/** Reads and writes as the signed-in user, so Supabase row level security is enforced. */
export async function userDb(): Promise<Db> {
  return isSupabaseConfigured() ? supabaseDb(await supabaseForRequest()) : demoDb;
}

/** Privileged server operations (orders, payments, scheduler). Callers must check permissions first. */
export function serviceDb(): Db {
  return isSupabaseConfigured() ? supabaseDb(supabaseService()) : demoDb;
}

export function dataBackend(): "supabase" | "demo" {
  return isSupabaseConfigured() ? "supabase" : "demo";
}
