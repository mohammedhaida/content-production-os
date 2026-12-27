import type { Lookups, Rec } from "@/components/app/field";
import { entity, type EntityKey } from "./entities";
import { requireMember } from "./session";
import { userDb } from "./supabase/server";

type Query = { order(c: string, o?: { ascending?: boolean; nullsFirst?: boolean }): Query; eq(c: string, v: unknown): Query; in(c: string, v: unknown[]): Query; gte(c: string, v: unknown): Query; lt(c: string, v: unknown): Query;
  is(c: string, v: null): Query; range(a: number, b: number): PromiseLike<{ data: Rec[] | null; error: { message: string } | null }> };

/** Rows of the current agency, as the signed-in user. Reads past the API's 1,000-row page limit. */
export async function list(table: string, build: (q: Query) => Query = (q) => q, select = "*"): Promise<Rec[]> {
  const m = await requireMember(), db = await userDb(), out: Rec[] = [];
  for (let from = 0; ; from += 1000) {
    const q = db.from(table as "sops").select(select).eq("agency_id", m.agencyId) as unknown as Query;
    const { data, error } = await build(q).order("id").range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...data!);
    if (data!.length < 1000) return out;
  }
}

export async function lookups(...keys: (keyof Lookups)[]): Promise<Lookups> {
  const colors: Record<string, number> = {};
  const names = Object.fromEntries(await Promise.all(keys.map(async (k) => {
    const col = k === "content_items" ? "title" : "name";
    const rows = await list(k, undefined, k === "members" ? "id,name,email" : k === "clients" ? "id,name,color" : `id,${col}`);
    if (k === "clients") for (const r of rows) colors[r.id] = r.color as number;
    return [k, Object.fromEntries(rows.map((r) => [r.id, String(r[col] || r.email)]))];
  })));
  return { ...names, colors };
}

export async function record(key: EntityKey, id: unknown): Promise<Rec | null> {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  return (await list(entity(key).table, (q) => q.eq("id", id)))[0] ?? null;
}
export type Search = Promise<Record<string, string | string[] | undefined>>;
