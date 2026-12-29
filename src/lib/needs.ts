import { cache } from "react";
import type { Nudge } from "@/components/app/bits";
import { PIPELINE_STAGES } from "./entities";
import { label } from "./look";
import { count, daysTo, plainMoney, shortDay } from "./format";
import { faceUrls } from "./files";
import { requireMember } from "./session";
import { admin, must } from "./supabase/admin";
import { userDb } from "./supabase/server";

type Client = { id: string; name: string; color: number; stage: string; owner_id: string | null; contact_name: string | null; email: string | null; onboarding_sent_at: string | null; onboarding_filled_at: string | null; logo_path: string | null };
/** `yours` is stuck until the team does something. The rest waits for the client, who can be reminded. */
export type Need = { key: string; yours: boolean; client?: Client; title: string; detail: string; link: string; button: string; what?: string; days?: number; remind?: Nudge; contract?: string; post?: { id: string; title: string; format: string | null }; mark?: string };

/** What the sidebar counts and the home page lists: everything that is stuck until someone on the team does something. */
export const workspace = cache(async () => {
  const m = await requireMember(), db = await userDb(), a = m.agencyId;
  const [clients, content, contracts, late, failed, asked, portal, team] = await Promise.all([
    db.from("clients").select("id,name,color,stage,owner_id,contact_name,email,onboarding_sent_at,onboarding_filled_at,logo_path").eq("agency_id", a).order("name").limit(1000).then(must),
    db.from("content_items").select("id,title,status,format,client_id,publish_date").eq("agency_id", a).in("status", ["Ready for Client Review", "Revisions"]).order("publish_date").limit(1000).then(must),
    db.from("contracts").select("id,client_id,sent_at").eq("agency_id", a).eq("status", "Sent").order("sent_at").then(must),
    m.isAdmin ? db.from("invoices").select("id,client_id,amount_cents,due_on,hosted_url,status,email").eq("agency_id", a).in("status", ["Sent", "Overdue"]).order("due_on").then(must) : [],
    m.isAdmin ? db.from("events").select("id", { count: "exact", head: true }).eq("agency_id", a).eq("status", "failed").then((r) => r.count ?? 0) : 0,
    admin().from("events").select("entity_id,created_at").eq("agency_id", a).eq("type", "content.ready_for_review").order("created_at", { ascending: false }).limit(500).then(must),
    admin().from("client_users").select("client_id,email").eq("agency_id", a).order("created_at").then(must),
    db.from("members").select("name,email,photo_path").eq("agency_id", a).then(must)]);
  const urls = await faceUrls([m.agency.logo_path, ...clients.map((c) => c.logo_path), ...team.map((t) => t.photo_path)]);
  // two clients with the same name would share a logo, so neither gets one
  const once = (l: [string, string | null][]) => Object.fromEntries(l.filter(([n, p], i) => p && urls[p] && !l.some(([o], j) => o === n && j !== i)).map(([n, p]) => [n, urls[p!]]));
  const faces = { clients: once(clients.map((c) => [c.name, c.logo_path])), people: once(team.map((t) => [t.name || t.email, t.photo_path])), agency: m.agency.logo_path ? urls[m.agency.logo_path] : undefined };
  const by = new Map(clients.map((c) => [c.id, c])), needs: Need[] = [], first = (c?: Client) => c?.contact_name?.split(" ")[0] ?? "The client";
  const last = (d: string | null | undefined) => (d ? Math.max(0, -daysTo(d)) : undefined), wait = (n?: number) => (n ? ` for ${count(n, "day")}` : "");
  if (failed) needs.push({ key: "failed", yours: true, title: failed === 1 ? "One automatic step didn't run" : `${failed} automatic steps didn't run`, detail: "Open it to see why and try again", link: "/settings?view=automations", button: "Take a look" });
  for (const r of content.filter((x) => x.status === "Revisions")) { const c = by.get(r.client_id ?? ""); needs.push({ key: r.id, yours: true, client: c, title: r.title, detail: [c?.name, r.format && label(r.format).toLowerCase()].filter(Boolean).join(", "), link: `/content/${r.id}`, button: "Open post", post: { id: r.id, title: r.title, format: r.format } }); }
  if (m.isAdmin) for (const c of clients.filter((x) => x.stage === "Qualified")) needs.push({ key: `q${c.id}`, yours: true, client: c, title: c.name, detail: "Ready for a contract", link: `/clients/${c.id}`, button: "Send contract", contract: c.id });
  const overdue = late.filter((i) => i.status === "Overdue" || (i.due_on && daysTo(i.due_on) < 0));
  for (const i of overdue) { const c = by.get(i.client_id ?? ""), n = last(i.due_on), amount = plainMoney(i.amount_cents); needs.push({ key: i.id, yours: false, client: c, title: c?.name ?? "No client", what: `Pay ${amount}`, days: n, detail: `Their ${amount} invoice is late${n ? ` by ${count(n, "day")}` : ""}.`, link: `/invoices?open=${i.id}`, button: i.hosted_url ? "Send reminder" : "Open invoice",
    remind: i.hosted_url ? { what: "invoice", id: i.id, client: c?.name, to: i.email || c?.email, name: c?.contact_name, amount, due: i.due_on && shortDay(i.due_on), why: `Their ${amount} invoice is late${n ? ` by ${count(n, "day")}` : ""}.` } : undefined }); }
  for (const k of contracts) { const c = by.get(k.client_id), n = last(k.sent_at); if (n) needs.push({ key: k.id, yours: false, client: c, title: c?.name ?? "", what: "Sign the contract", days: n, detail: `The contract has been waiting${wait(n)}.`, link: `/clients/${k.client_id}`, button: m.isAdmin ? "Send reminder" : "Open lead", remind: m.isAdmin ? { what: "contract", id: k.id, client: c?.name, to: c?.email, name: c?.contact_name, why: `Their contract has been waiting${wait(n)}.` } : undefined }); }
  for (const c of clients.filter((x) => x.stage === "Paid - Onboarding" && !x.onboarding_filled_at)) { const n = last(c.onboarding_sent_at); if (n) needs.push({ key: `o${c.id}`, yours: false, client: c, title: c.name, what: "Fill in the onboarding form", days: n, detail: `They paid, but the onboarding form has been open${wait(n)}. Work can't start without it.`, link: "/onboarding", button: "Send reminder", remind: { what: "form", id: c.id, client: c.name, to: c.email, name: c.contact_name, why: `Their onboarding form has been open${wait(n)}.` } }); }
  for (const [id, l] of Map.groupBy(content.filter((x) => x.status === "Ready for Client Review" && x.client_id), (x) => x.client_id!)) {
    const c = by.get(id), since = l.map((x) => asked.find((e) => e.entity_id === x.id)?.created_at).filter((x) => x != null).sort()[0], n = last(since), people = portal.filter((u) => u.client_id === id).map((u) => u.email).join(", ") || c?.email;
    needs.push({ key: `r${id}`, yours: false, client: c, title: c?.name ?? "", what: l.length === 1 ? `Approve “${l[0].title}”` : `Approve ${l.length} posts`, days: n, detail: `${count(l.length, "post")} to approve.`, link: `/clients/${id}?tab=content`, button: c?.contact_name ? `Nudge ${first(c)}` : "Send reminder", remind: { what: "review", id, client: c?.name, to: people, name: c?.contact_name, why: `${l.length === 1 ? `“${l[0].title}” has` : `${l.length} posts have`} been waiting${wait(n) || " since today"}.` } }); }
  needs.sort((x, y) => Number(y.yours) - Number(x.yours) || (x.yours ? 0 : (y.days ?? 0) - (x.days ?? 0)));
  const stage = (s: string) => clients.filter((c) => c.stage === s).length;
  const yours = clients.filter((c) => ["Paid - Onboarding", "Closed - Active Client"].includes(c.stage)).sort((x, y) => Number(y.owner_id === m.id) - Number(x.owner_id === m.id)).slice(0, 8);
  return { m, clients, faces, needs, yours, unpaid: late, overdue, failed, counts: { "/": needs.filter((n) => n.yours).length, "/pipeline": PIPELINE_STAGES.slice(0, 6).reduce((n, s) => n + stage(s), 0), "/contracts": contracts.length, "/onboarding": stage("Paid - Onboarding"), "/content": content.filter((x) => x.status === "Revisions").length, "/money": overdue.length } as Record<string, number> };
});
