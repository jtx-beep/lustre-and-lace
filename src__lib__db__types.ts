export type FilterOp = "eq" | "neq" | "in" | "gt" | "gte" | "lt" | "lte" | "ilike" | "contains" | "overlaps" | "is";

export type SimpleFilter = { col: string; op: FilterOp; value: unknown };
/** `or` groups are limited to simple filters (enough for text search across columns). */
export type Filter = SimpleFilter | { or: SimpleFilter[] };

export interface SelectOptions {
  filters?: Filter[];
  order?: { col: string; ascending?: boolean }[];
  limit?: number;
  offset?: number;
  count?: boolean;
}

export class DbError extends Error {
  code: string | undefined;
  constructor(message: string, code?: string) {
    super(message);
    this.code = code;
  }
}

/**
 * Minimal data-access interface implemented by Supabase (production) and by the local demo store.
 * Keeping it small means every query in the app works the same way against both.
 */
export interface Db {
  kind: "supabase" | "demo";
  select<T>(table: string, opts?: SelectOptions): Promise<{ rows: T[]; count: number | null }>;
  first<T>(table: string, filters: Filter[], opts?: Omit<SelectOptions, "filters" | "limit">): Promise<T | null>;
  insert<T>(table: string, rows: object | object[]): Promise<T[]>;
  update<T>(table: string, filters: Filter[], patch: object): Promise<T[]>;
  upsert<T>(table: string, rows: object | object[], onConflict: string): Promise<T[]>;
  remove(table: string, filters: Filter[]): Promise<void>;
  rpc<T>(fn: string, args: Record<string, unknown>): Promise<T>;
}

export const f = {
  eq: (col: string, value: unknown): SimpleFilter => ({ col, op: "eq", value }),
  neq: (col: string, value: unknown): SimpleFilter => ({ col, op: "neq", value }),
  in: (col: string, value: unknown[]): SimpleFilter => ({ col, op: "in", value }),
  gt: (col: string, value: unknown): SimpleFilter => ({ col, op: "gt", value }),
  gte: (col: string, value: unknown): SimpleFilter => ({ col, op: "gte", value }),
  lt: (col: string, value: unknown): SimpleFilter => ({ col, op: "lt", value }),
  lte: (col: string, value: unknown): SimpleFilter => ({ col, op: "lte", value }),
  ilike: (col: string, value: string): SimpleFilter => ({ col, op: "ilike", value }),
  contains: (col: string, value: unknown[]): SimpleFilter => ({ col, op: "contains", value }),
  overlaps: (col: string, value: unknown[]): SimpleFilter => ({ col, op: "overlaps", value }),
  isNull: (col: string): SimpleFilter => ({ col, op: "is", value: null }),
  or: (...filters: SimpleFilter[]): Filter => ({ or: filters }),
};
