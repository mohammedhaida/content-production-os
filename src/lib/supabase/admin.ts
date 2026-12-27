import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "../env";
import type { Database, Tables } from "./types";

export type Db = SupabaseClient<Database>;
export type Row<T extends keyof Database["public"]["Tables"]> = Tables<T>;

let client: Db | null = null;
/** Bypasses row-level security. Only call after checking who the user is, or from the worker. */
export function admin(): Db {
  return (client ??= createClient<Database>(env.supabaseUrl, env.serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  }));
}

/** Unwraps a Supabase result, throwing on error. */
export function must<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw new Error(r.error.message);
  return r.data as NonNullable<T>;
}
