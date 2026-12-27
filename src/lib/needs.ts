import { cache } from "react";
import type { Reminder } from "@/app/actions/remind";
import { PIPELINE_STAGES } from "./entities";
import { ago, count, daysTo, plainMoney, shortDay } from "./format";
import { requireMember } from "./session";
import { must } from "./supabase/admin";
import { userDb } from "./supabase/server";

type Client = { id: string; name: string; color: number; stage: string; owner_id: string | null; contact_name: string | null; email: string | null; onboarding_sent_at: string | null; onboarding_filled_at: string | null };
export type Need = { key: string; client?: Client; title: string; detail: string; link: string; button: string; remind?: { what: Reminder; id: string }; contract?: string };

/** What the sidebar counts and the home page lists: everything that is stuck until someone on the team does something. */
export const workspace = cache(async () => {
  const m = await requireMember(), db = await userDb(), a = m.agencyId;
  const [clients, content, contracts, late, failed] = await Promise.all([
    db.from("clients").select("id,name,color,stage,owner_id,contact_name,email,onboarding_sent_at,onboarding_filled_at").eq("agency_id", a).order("name").limit(1000).then(must),
    db.from("content_items").select("id,title,status,client_id,publish_date").eq("agency_id", a).in("status", ["Ready for Client Review", "Revisions"]).order("publish_date").limit(1000).then(must),
    db.from("contracts").select("id,client_id,sent_at").eq("agency_id", a).eq("status", "Sent").order("sent_at").then(must),
    m.isAdmin ? db.from("invoices").select("id,client_id,amount_cents,due_on,hosted_url,status").eq("agency_id", a).in("status", ["Sent", "Overdue"]).order("due_on").then(must) : [],
    m.isAdmin ? db.from("events").select("id", { count: "exact", head: true }).eq("agency_id", a).eq("status", "failed").then((r) => r.count ?? 0) : 0]);
  const by = new Map(clients.map((c) => [c.id, c])), needs: Need[] = [], first = (c?: Client) => c?.contact_name?.split(" ")[0] ?? "The client";
  if (failed) needs.push({ key: "failed", title: failed === 1 ? "One automatic step didn't run" : `${failed} automatic steps didn't run`, detail: "Open it to see why and try again", link: "/settings?view=automations", button: "Take a look" });
  const overdue = late.filter((i) => i.status === "Overdue" || (i.due_on && daysTo(i.due_on) < 0));
  for (const i of overdue) { const c = by.get(i.client_id ?? ""); needs.push({ key: i.id, client: c, title: `${c?.name ?? "A client"} is late on ${plainMoney(i.amount_cents)}`, detail: i.due_on ? `Invoice was due ${ago(i.due_on)}` : "Invoice is late", link: `/invoices?open=${i.id}`, button: i.hosted_url ? "Chase payment" : "Open invoice", remind: i.hosted_url ? { what: "invoice", id: i.id } : undefined }); }
  for (const k of contracts) { const c = by.get(k.client_id); if (k.sent_at && daysTo(k.sent_at) < 0) needs.push({ key: k.id, client: c, title: `${c?.name} hasn't signed yet`, detail: `Contract sent ${ago(k.sent_at)}`, link: `/clients/${k.client_id}`, button: m.isAdmin ? "Send reminder" : "Open lead", remind: m.isAdmin ? { what: "contract", id: k.id } : undefined }); }
  for (const r of content.filter((x) => x.status === "Revisions")) { const c = by.get(r.client_id ?? ""); needs.push({ key: r.id, client: c, title: `${c?.name ?? "A client"} asked for changes`, detail: `“${r.title}”`, link: `/content/${r.id}`, button: "Open post" }); }
  for (const [id, l] of Map.groupBy(content.filter((x) => x.status === "Ready for Client Review" && x.client_id), (x) => x.client_id!)) {
    const c = by.get(id), next = l.find((x) => x.publish_date)?.publish_date;
    needs.push({ key: `r${id}`, client: c, title: `${c?.name} has ${count(l.length, "post")} to approve`, detail: next ? `First one goes out ${shortDay(next)}` : `Waiting for ${first(c)} to answer`, link: `/clients/${id}?tab=content`, button: "Nudge client", remind: { what: "review", id } }); }
  for (const c of clients.filter((x) => x.stage === "Paid - Onboarding" && !x.onboarding_filled_at && x.onboarding_sent_at && daysTo(x.onboarding_sent_at) < 0)) needs.push({ key: `o${c.id}`, client: c, title: `${c.name} hasn't filled in the form`, detail: `Sent ${ago(c.onboarding_sent_at!)}`, link: "/onboarding", button: "Send reminder", remind: { what: "form", id: c.id } });
  if (m.isAdmin) for (const c of clients.filter((x) => x.stage === "Qualified")) needs.push({ key: `q${c.id}`, client: c, title: `${c.name} is ready for a contract`, detail: "You talked and it's a good fit", link: `/clients/${c.id}`, button: "Send contract", contract: c.id });
  const stage = (s: string) => clients.filter((c) => c.stage === s).length;
  const yours = clients.filter((c) => ["Paid - Onboarding", "Closed - Active Client"].includes(c.stage)).sort((x, y) => Number(y.owner_id === m.id) - Number(x.owner_id === m.id)).slice(0, 8);
  return { m, clients, needs, yours, unpaid: late, overdue, failed, counts: { "/": needs.length, "/pipeline": PIPELINE_STAGES.slice(0, 6).reduce((n, s) => n + stage(s), 0), "/onboarding": stage("Paid - Onboarding"), "/content": content.filter((x) => x.status !== "Revisions").length, "/money": overdue.length } as Record<string, number> };
});
