import { cookies } from "next/headers";
import { token } from "@/lib/crypto";
import { env } from "@/lib/env";
import { getMember } from "@/lib/session";

export async function GET() {
  const m = await getMember();
  if (!m?.isAdmin || !env.stripeConnect) return Response.redirect(`${env.appUrl}/settings`);
  const state = `${m.agencyId}.${token()}`;
  (await cookies()).set("stripe_state", state, { httpOnly: true, sameSite: "lax", secure: env.appUrl.startsWith("https"), maxAge: 600, path: "/api/stripe" });
  return Response.redirect(`https://connect.stripe.com/oauth/authorize?${new URLSearchParams({ response_type: "code", client_id: env.stripeConnect.clientId,
    scope: "read_write", state, redirect_uri: `${env.appUrl}/api/stripe/callback` })}`);
}
