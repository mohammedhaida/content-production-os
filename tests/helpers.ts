import { createServer } from "node:http";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { processEvent } from "@/lib/automation/engine";
import { admin, must, type Row } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/types";

export const db = admin();

/** A fresh agency. Paused: nothing reaches a running worker, and each test hands events to the engine itself. */
export async function makeAgency() {
  const a = must(await db.from("agencies").insert({ name: "Test Agency", slug: `test-${randomUUID().slice(0, 12)}`, automations_paused: true }).select("*").single());
  const p = must(await db.from("packages").insert({ agency_id: a.id, name: "Scale", monthly_retainer_cents: 550000, posts_per_month: 40, max_revisions: 3, platforms_count: 4 }).select("id").single());
  return { ...a, packageId: p.id };
}
export const makeClient = async (agency: { id: string }, over: Partial<Row<"clients">> = {}) =>
  must(await db.from("clients").insert({ agency_id: agency.id, name: "Acme Studio", contact_name: "Jane Doe", email: `jane-${randomUUID().slice(0, 8)}@acme.example`, legal_name: "Acme Studio LLC", billing_email: "billing@acme.example", country: "United States", monthly_retainer_cents: 550000, ...over }).select("*").single());
export const makeContract = async (c: Row<"clients">, over: Partial<Row<"contracts">> = {}) =>
  must(await db.from("contracts").insert({ agency_id: c.agency_id, client_id: c.id, name: `Retainer Agreement - ${c.name}`, monthly_retainer_cents: 550000, terms: { agency: "Test Agency", client: c.name, legal_name: c.legal_name, country: c.country, package: "Scale", monthly_retainer_cents: 550000, posts_per_month: 40, max_revisions: 3, platforms_count: 4, start_date: "2027-01-04", billing_day: 1, payment_terms_days: 7 }, ...over }).select("*").single());
export const makeInvoice = async (c: Row<"clients">, over: Partial<Row<"invoices">> = {}) =>
  must(await db.from("invoices").insert({ agency_id: c.agency_id, client_id: c.id, name: "First month", kind: "first", amount_cents: 550000, email: c.billing_email, ...over }).select("*").single());
export const reload = async <T extends "clients" | "contracts" | "invoices" | "content_items">(t: T, id: string) => must(await db.from(t as "clients").select("*").eq("id", id).single()) as unknown as Row<T>;

/** Puts one event through the engine and returns what each step reported. */
export async function fire(agencyId: string, type: string, clientId: string | null, entityId: string, attempts = 1) {
  await db.from("agencies").update({ automations_paused: false }).eq("id", agencyId);
  const e = must(await db.from("events").insert({ agency_id: agencyId, client_id: clientId, entity_id: entityId, type, status: "running", attempts, locked_until: new Date(Date.now() + 600_000).toISOString() }).select("*").single());
  await db.from("agencies").update({ automations_paused: true }).eq("id", agencyId);
  const again = async () => {
    const errors = await processEvent(e);
    const runs = must(await db.from("event_runs").select("handler,result").eq("event_id", e.id));
    return { id: e.id, errors, runs: Object.fromEntries(runs.map((r) => [r.handler, r.result])), event: must(await db.from("events").select("*").eq("id", e.id).single()) };
  };
  return { ...(await again()), again };
}

export async function makeUser() {
  const email = `u-${randomUUID()}@test.example`, password = "test-password-123";
  const u = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (u.error) throw u.error;
  const client = createClient<Database>(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const s = await client.auth.signInWithPassword({ email, password });
  if (s.error) throw s.error;
  return { id: u.data.user.id, email, client };
}

/** Stands in for Documenso, Slack and customers' webhook receivers. */
export function fakeServer(port: number, answer: (path: string, body: string, n: number) => { status?: number; json: unknown }) {
  const calls: { path: string; body: string; headers: Record<string, string> }[] = [];
  const server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(c)); req.on("end", () => {
      const body = Buffer.concat(chunks).toString("latin1");
      calls.push({ path: req.url!, body, headers: req.headers as Record<string, string> });
      const a = answer(req.url!, body, calls.length);
      res.writeHead(a.status ?? 200, { "Content-Type": "application/json" }).end(JSON.stringify(a.json));
    });
  });
  return { calls, start: () => new Promise<void>((r) => server.listen(port, "127.0.0.1", r)), stop: () => new Promise((r) => server.close(r)) };
}
