import { kick } from "@/lib/automation/kick";
import { applyBooking } from "@/lib/cal";
import { hmac, safeEqual } from "@/lib/crypto";
import { getSecret } from "@/lib/integrations";
import { agencyByToken, reply } from "@/lib/webhooks";

export async function POST(req: Request, { params }: RouteContext<"/api/webhooks/cal/[token]">) {
  const agency = await agencyByToken((await params).token);
  const secret = agency && (await getSecret(agency.id, "cal"));
  if (!secret) return reply(404, "Not found");
  const body = await req.text();
  if (!safeEqual(req.headers.get("x-cal-signature-256") ?? "", hmac(secret.webhookSecret, body))) return reply(401, "Bad signature");
  const e = JSON.parse(body);
  if (!e.payload?.uid) return reply(200, "ignored"); // Cal.com's "ping test"
  const result = await applyBooking(agency.id, e.triggerEvent, e.payload);
  await kick();
  return reply(200, result);
}
