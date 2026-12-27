import { getMember } from "@/lib/session";
import { admin } from "@/lib/supabase/admin";

/** Where an invoice is, for the pop-up that just sent it. */
export async function GET(_: Request, { params }: RouteContext<"/api/invoices/[id]">) {
  const m = await getMember(), { id } = await params;
  const { data: i } = m?.isAdmin && /^[0-9a-f-]{36}$/i.test(id) ? await admin().from("invoices").select("status,hosted_url,email").eq("agency_id", m.agencyId).eq("id", id).maybeSingle() : { data: null };
  if (!i) return Response.json({ message: "Not found" }, { status: 404 });
  const { data: stuck } = i.status === "Preparing" ? await admin().from("events").select("error").eq("agency_id", m!.agencyId).eq("entity_id", id).eq("type", "invoice.requested").not("error", "is", null).limit(1) : { data: null };
  return Response.json({ ...i, problem: stuck?.[0]?.error ?? null });
}
