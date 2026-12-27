import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { clientIp, env } from "../env";
import type { Database } from "./types";

// Fixed name: the server and the browser may reach Supabase on different hostnames.
export const AUTH_COOKIE = "content-os-auth";

/** Acts as the signed-in user, so row-level security applies. */
export async function userDb() {
  const jar = await cookies();
  return createServerClient<Database>(env.supabaseUrl, env.anonKey, {
    cookieOptions: { name: AUTH_COOKIE },
    global: { headers: clientIp(await headers()) },
    cookies: {
      getAll: () => jar.getAll(),
      setAll(all) {
        try { all.forEach(({ name, value, options }) => jar.set(name, value, options)); }
        catch { /* server components can't set cookies; proxy.ts refreshes the session */ }
      },
    },
  });
}
