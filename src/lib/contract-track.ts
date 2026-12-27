import { env } from "./env";
import { admin, must, type Row } from "./supabase/admin";

/** What the client gets: our own page, so every visit is known. */
export const contractLink = (viewToken: string) => `${env.appUrl}/contract/${viewToken}`;
export const openPixel = (viewToken: string) => `${env.appUrl}/api/open/${viewToken}`;
export const isViewToken = (s: string) => /^[0-9a-f]{48}$/.test(s);

type Kind = "email_opened" | "viewed" | "sign_started";
/** Reloading straight away is the same visit. Anything later counts again. */
const SAME_VISIT = 30_000, MOST = 500;

export async function trackContract(c: Pick<Row<"contracts">, "id" | "agency_id" | "client_id" | "status">, kind: Kind, detail?: string | null) {
  if (c.status === "Preparing" || c.status === "Cancelled") return;
  const db = admin(), { data: seen, count } = await db.from("contract_events").select("at", { count: "exact" }).eq("contract_id", c.id).eq("kind", kind).order("at", { ascending: false }).limit(1);
  if ((count ?? 0) >= MOST || (seen?.[0] && Date.now() - Date.parse(seen[0].at) < SAME_VISIT)) return;
  must(await db.from("contract_events").insert({ agency_id: c.agency_id, contract_id: c.id, kind, detail: detail ?? null }).select("id"));
  if (kind === "viewed" && !count) must(await db.from("events").insert({ agency_id: c.agency_id, client_id: c.client_id, entity_id: c.id, type: "contract.viewed", payload: { status: c.status } }).select("id"));
}

/** "iPhone", "Mac"…: enough to tell two visits apart. */
export const device = (ua: string) => /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android phone" : /Macintosh/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows computer" : /Linux/.test(ua) ? "Linux computer" : null;

export type Track = { id: string; clientId: string; client: string; status: string; monthly: number; package: string; url: string; sentTo: string | null; signer: string | null; reason: string | null; events: { id: string; kind: string; detail: string | null; at: string }[]; problem: string | null };

export async function loadTrack(agencyId: string, id: string): Promise<Track | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = admin(), { data: c } = await db.from("contracts").select("*,clients(name,email)").eq("agency_id", agencyId).eq("id", id).maybeSingle();
  if (!c) return null;
  const [events, stuck] = await Promise.all([
    db.from("contract_events").select("id,kind,detail,at").eq("contract_id", id).order("at").limit(1000).then(must),
    c.status === "Preparing" ? db.from("events").select("error").eq("agency_id", agencyId).eq("entity_id", id).eq("type", "contract.requested").not("error", "is", null).limit(1).then((r) => r.data?.[0]?.error ?? null) : null]);
  return { id, clientId: c.client_id, client: c.clients?.name ?? "Client", status: c.status, monthly: c.monthly_retainer_cents, package: String((c.terms as { package?: string }).package ?? ""), url: contractLink(c.view_token), sentTo: c.sent_to ?? c.clients?.email ?? null, signer: c.signer_name, reason: c.decline_reason, events, problem: stuck };
}
