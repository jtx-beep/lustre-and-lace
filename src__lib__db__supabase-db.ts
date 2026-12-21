import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DbError, type Db, type Filter, type SelectOptions, type SimpleFilter } from "./types";

/** Strip characters that would break PostgREST's or() syntax. */
const safe = (v: unknown) => String(v).replace(/[,()]/g, " ");

function orClause(filters: SimpleFilter[]): string {
  return filters
    .map(({ col, op, value }) => {
      switch (op) {
        case "ilike": return `${col}.ilike.${safe(value)}`;
        case "eq": return `${col}.eq.${safe(value)}`;
        case "contains": return `${col}.cs.{${(value as unknown[]).map(safe).join(",")}}`;
        case "overlaps": return `${col}.ov.{${(value as unknown[]).map(safe).join(",")}}`;
        default: return `${col}.${op}.${safe(value)}`;
      }
    })
    .join(",");
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function applyFilters(q: any, filters: Filter[] = []) {
  for (const flt of filters) {
    if ("or" in flt) {
      q = q.or(orClause(flt.or));
      continue;
    }
    const { col, op, value } = flt;
    switch (op) {
      case "eq": q = q.eq(col, value); break;
      case "neq": q = q.neq(col, value); break;
      case "in": q = q.in(col, value as unknown[]); break;
      case "gt": q = q.gt(col, value); break;
      case "gte": q = q.gte(col, value); break;
      case "lt": q = q.lt(col, value); break;
      case "lte": q = q.lte(col, value); break;
      case "ilike": q = q.ilike(col, value as string); break;
      case "contains": q = q.contains(col, value as unknown[]); break;
      case "overlaps": q = q.overlaps(col, value as unknown[]); break;
      case "is": q = q.is(col, value as null); break;
    }
  }
  return q;
}

function fail(error: { message: string; code?: string } | null): never {
  throw new DbError(error?.message ?? "Database error", error?.code);
}

export function supabaseDb(client: SupabaseClient): Db {
  return {
    kind: "supabase",
    async select<T>(table: string, opts: SelectOptions = {}) {
      let q = client.from(table).select("*", opts.count ? { count: "exact" } : undefined);
      q = applyFilters(q, opts.filters);
      for (const o of opts.order ?? []) q = q.order(o.col, { ascending: o.ascending ?? true, nullsFirst: false });
      if (opts.limit != null) {
        const from = opts.offset ?? 0;
        q = q.range(from, from + opts.limit - 1);
      }
      const { data, error, count } = await q;
      if (error) fail(error);
      return { rows: (data ?? []) as T[], count: count ?? null };
    },
    async first<T>(table: string, filters: Filter[], opts: Omit<SelectOptions, "filters" | "limit"> = {}) {
      let q = applyFilters(client.from(table).select("*"), filters);
      for (const o of opts.order ?? []) q = q.order(o.col, { ascending: o.ascending ?? true });
      const { data, error } = await q.limit(1).maybeSingle();
      if (error) fail(error);
      return (data ?? null) as T | null;
    },
    async insert<T>(table: string, rows: object | object[]) {
      const { data, error } = await client.from(table).insert(rows).select("*");
      if (error) fail(error);
      return (data ?? []) as T[];
    },
    async update<T>(table: string, filters: Filter[], patch: object) {
      const { data, error } = await applyFilters(client.from(table).update(patch), filters).select("*");
      if (error) fail(error);
      return (data ?? []) as T[];
    },
    async upsert<T>(table: string, rows: object | object[], onConflict: string) {
      const { data, error } = await client.from(table).upsert(rows, { onConflict }).select("*");
      if (error) fail(error);
      return (data ?? []) as T[];
    },
    async remove(table: string, filters: Filter[]) {
      if (!filters.length) throw new DbError("Refusing to delete without a filter");
      const { error } = await applyFilters(client.from(table).delete(), filters);
      if (error) fail(error);
    },
    async rpc<T>(fn: string, args: Record<string, unknown>) {
      const { data, error } = await client.rpc(fn, args);
      if (error) fail(error);
      return data as T;
    },
  };
}
