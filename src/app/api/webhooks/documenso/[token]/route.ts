import { kick } from "@/lib/automation/kick";
import { safeEqual } from "@/lib/crypto";
import { trackContract } from "@/lib/contract-track";
import { getSecret } from "@/lib/integrations";
import { admin, must } from "@/lib/supabase/admin";
import { agencyByToken, reply } from "@/lib/webhooks";

const STATUS: Record<string, string> = { DOCUMENT_COMPLETED: "Signed", DOCUMENT_REJECTED: "Declined", DOCUMENT_CANCELLED: "Cancelled" };

export async function POST(req: Request, { params }: RouteContext<"/api/webhooks/documenso/[token]">) {
  const agency = await agencyByToken((await params).token);
  const secret = agency && (await getSecret(agency.id, "documenso"));
  if (!secret) return reply(404, "Not found");
  if (!safeEqual(req.headers.get("x-documenso-secret") ?? "", secret.webhookSecret)) return reply(401, "Bad secret");
  const { event, payload } = await req.json();
  const status = STATUS[event], envelope = payload?.envelopeId;
  if (event === "DOCUMENT_OPENED" && typeof envelope === "string") { // the client reached the signing page
    const { data: c } = await admin().from("contracts").select("id,agency_id,client_id,status").eq("agency_id", agency.id).eq("document_id", envelope).maybeSingle();
    if (c) await trackContract(c, "sign_started");
    return reply(200, c ? "applied" : "ignored");
  }
  if (!status || typeof envelope !== "string") return reply(200, "ignored");
  const r = must(await admin().from("contracts").update({
    status, ...(status === "Signed" ? { signed_at: payload.completedAt ?? new Date().toISOString(), signer_name: payload.recipients?.[0]?.name ?? null } : {}),
    ...(status === "Declined" ? { decline_reason: payload.recipients?.find((x: { rejectionReason?: string }) => x.rejectionReason)?.rejectionReason ?? null } : {}),
  }).eq("agency_id", agency.id).eq("document_id", envelope).in("status", ["Preparing", "Sent"]).select("id"));
  await kick();
  return reply(200, r.length ? "applied" : "ignored");
}
