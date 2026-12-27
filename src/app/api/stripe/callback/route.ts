import { cookies } from "next/headers";
import Stripe from "stripe";
import { safeEqual } from "@/lib/crypto";
import { env } from "@/lib/env";
import { saveSecret } from "@/lib/integrations";
import { getMember } from "@/lib/session";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, jar = await cookies(), m = await getMember();
  const state = jar.get("stripe_state")?.value ?? "";
  jar.delete({ name: "stripe_state", path: "/api/stripe" });
  const back = (error?: string) => Response.redirect(`${env.appUrl}/settings${error ? `?error=${encodeURIComponent(error)}` : ""}`);
  if (!m?.isAdmin || !env.stripeConnect || !safeEqual(state, q.get("state") ?? "") || !state.startsWith(`${m.agencyId}.`)) return back("Stripe wasn't connected. Please try again.");
  try {
    const r = await new Stripe(env.stripeConnect.key).oauth.token({ grant_type: "authorization_code", code: q.get("code") ?? "" });
    await saveSecret(m.agencyId, "stripe", { account: r.stripe_user_id! }, { account: r.stripe_user_id!, mode: r.livemode ? "live" : "test" });
    return back();
  } catch { return back("Stripe wasn't connected. Is this account already connected to another workspace?"); }
}
