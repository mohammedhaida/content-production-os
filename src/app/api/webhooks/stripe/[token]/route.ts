import Stripe from "stripe";
import { kick } from "@/lib/automation/kick";
import { env } from "@/lib/env";
import { getSecret } from "@/lib/integrations";
import { applyStripeEvent } from "@/lib/providers/stripe";
import { admin } from "@/lib/supabase/admin";
import { agencyByToken, reply } from "@/lib/webhooks";

/** /api/webhooks/stripe/<agency token> for an agency's own key, /api/webhooks/stripe/connect for "Connect with Stripe". */
export async function POST(req: Request, { params }: RouteContext<"/api/webhooks/stripe/[token]">) {
  const { token } = await params;
  const connect = token === "connect";
  let agencyId: string | undefined, secret: string | undefined;
  if (connect) secret = env.stripeConnect?.webhookSecret;
  else {
    agencyId = (await agencyByToken(token))?.id;
    secret = agencyId ? (await getSecret(agencyId, "stripe"))?.webhookSecret : undefined;
  }
  if (!secret) return reply(404, "Not found");
  let event: Stripe.Event;
  try { event = Stripe.webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature") ?? "", secret); }
  catch { return reply(400, "Bad signature"); }
  if (connect) {
    if (!event.account) return reply(200, "ignored");
    agencyId = (await admin().from("integrations").select("agency_id").eq("provider", "stripe").eq("public_info->>account", event.account).maybeSingle()).data?.agency_id;
  }
  if (!agencyId) return reply(200, "ignored");
  const result = await applyStripeEvent(agencyId, event);
  await kick();
  return reply(200, result);
}
