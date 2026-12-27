"use server";

import { plainMoney } from "@/lib/format";
import { label } from "@/lib/look";
import { assertMember } from "@/lib/session";
import { userDb } from "@/lib/supabase/server";

export type Hit = { id: string; href: string; title: string; hint: string; client?: { color: number } };
export type Found = { clients: Hit[]; others: Hit[] };

/** Finds clients by name, plus records by name. When a client matches, their records come first. Row-level security limits the results. */
export async function search(text: string): Promise<Found> {
  const m = await assertMember(), q = text.trim().slice(0, 80).replace(/[%_\\]/g, "\\$&"), db = await userDb();
  if (q.length < 2) return { clients: [], others: [] };
  const like = `%${q}%`, a = m.agencyId;
  const { data: cl } = await db.from("clients").select("id,name,color,stage").eq("agency_id", a).ilike("name", like).order("name").limit(5);
  const clients = (cl ?? []).map((c) => ({ id: c.id, href: `/clients/${c.id}`, title: c.name, hint: label(c.stage), client: { color: c.color } })), top = cl?.length === 1 ? cl[0].id : null;
  const [content, contracts, invoices, tasks, meetings, sops] = await Promise.all([
    top ? db.from("content_items").select("id,title,status,format").eq("agency_id", a).eq("client_id", top).order("created_at", { ascending: false }).limit(5) : db.from("content_items").select("id,title,status,format").eq("agency_id", a).ilike("title", like).limit(6),
    top ? db.from("contracts").select("id,name,status").eq("agency_id", a).eq("client_id", top).limit(2) : db.from("contracts").select("id,name,status").eq("agency_id", a).ilike("name", like).limit(3),
    !m.isAdmin ? { data: [] } : top ? db.from("invoices").select("id,name,status,amount_cents").eq("agency_id", a).eq("client_id", top).order("issued_on", { ascending: false }).limit(2) : db.from("invoices").select("id,name,status,amount_cents").eq("agency_id", a).ilike("name", like).limit(3),
    db.from("tasks").select("id,name,status").eq("agency_id", a).ilike("name", like).limit(4), db.from("meetings").select("id,name,type").eq("agency_id", a).ilike("name", like).limit(3), db.from("sops").select("id,name").eq("agency_id", a).ilike("name", like).limit(4)]);
  return { clients, others: [
    ...(content.data ?? []).map((x) => ({ id: x.id, href: `/content/${x.id}`, title: x.title, hint: `${x.format ? label(x.format) : "Post"}, ${label(x.status).toLowerCase()}` })),
    ...(contracts.data ?? []).map((x) => ({ id: x.id, href: `/contracts?open=${x.id}`, title: x.name, hint: `Contract, ${label(x.status).toLowerCase()}` })),
    ...(invoices.data ?? []).map((x) => ({ id: x.id, href: `/invoices?view=all&open=${x.id}`, title: `${x.name}, ${plainMoney(x.amount_cents)}`, hint: `Invoice, ${label(x.status).toLowerCase()}` })),
    ...(tasks.data ?? []).map((x) => ({ id: x.id, href: `/tasks?open=${x.id}`, title: x.name, hint: `Task, ${x.status.toLowerCase()}` })),
    ...(meetings.data ?? []).map((x) => ({ id: x.id, href: `/meetings?open=${x.id}`, title: x.name, hint: label(x.type) })),
    ...(sops.data ?? []).map((x) => ({ id: x.id, href: `/sops?open=${x.id}`, title: x.name, hint: "SOP" }))] };
}
