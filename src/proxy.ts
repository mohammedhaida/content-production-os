import { createServerClient } from "@supabase/ssr";
import { clientIp, env } from "@/lib/env";
import { NextResponse, type NextRequest } from "next/server";

// Refreshes the login session. Access checks happen in the pages and actions themselves.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(env.supabaseUrl, env.anonKey, {
    cookieOptions: { name: "content-os-auth" },
    global: { headers: clientIp(request.headers) },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(all, headers) {
        all.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        all.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });
  await supabase.auth.getUser();
  return response;
}

export const config = { matcher: ["/((?!_next/|api/|sandbox/|favicon.ico|.*\\.(?:svg|png|ico)$).*)"] };
