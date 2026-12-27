import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hmac } from "@/lib/crypto";
import { saveSecret } from "@/lib/integrations";
import { loadTrack, trackContract } from "@/lib/contract-track";
import { must } from "@/lib/supabase/admin";
import { db, fakeServer, fire, makeAgency, makeClient, makeContract, makeInvoice, makeUser, reload } from "./helpers";

let hookStatus = 200, failInvite = false;
const fake = fakeServer(12199, (path) => {
  if (path.startsWith("/api/v2/envelope/create")) return { json: { id: "envelope_test1" } };
  if (path.startsWith("/api/v2/envelope/distribute")) return { json: { success: true, recipients: [{ signingUrl: "https://sign.example/abc" }] } };
  if (path.startsWith("/api/v2/envelope/")) return { json: { status: "DRAFT", externalId: null } };
  if (path === "/slack/conversations.create") return { json: { ok: true, channel: { id: "C123", name: "acme-studio-test" } } };
  if (path === "/slack/conversations.invite" && failInvite) return { json: { ok: false, error: "user_not_found" } };
  if (path.startsWith("/slack/")) return { json: { ok: true } };
  return { status: hookStatus, json: {} };
});
beforeAll(fake.start); afterAll(fake.stop);
const called = (p: string) => fake.calls.filter((c) => c.path.startsWith(p));
const mails = async (clientId: string) => must(await db.from("email_log").select("kind,to_email").eq("client_id", clientId));

describe("sales", () => {
  it("contract.requested sends the PDF to Documenso with signature fields", async () => {
    const a = await makeAgency(), c = await makeClient(a), k = await makeContract(c);
    await saveSecret(a.id, "documenso", { url: "http://127.0.0.1:12199", apiKey: "api_x", webhookSecret: "s" });
    fake.calls.length = 0;
    const r = await fire(a.id, "contract.requested", c.id, k.id);
    expect(r.errors).toEqual([]);
    expect(await reload("contracts", k.id)).toMatchObject({ status: "Sent", document_id: "envelope_test1", signing_url: "https://sign.example/abc", provider: "documenso" });
    const body = called("/api/v2/envelope/create")[0].body;
    expect(body).toContain("%PDF-");
    const payload = JSON.parse(/name="payload"\r\n\r\n(.+)\r\n/.exec(body)![1]);
    expect(payload).toMatchObject({ externalId: k.id, recipients: [{ email: c.email, role: "SIGNER" }] });
    expect(payload.recipients[0].fields.map((f: { type: string }) => f.type)).toEqual(["SIGNATURE", "NAME", "DATE"]);
    expect(payload.recipients[0].fields[0].page).toBeGreaterThan(1);
    await r.again(); // a retry must not send a second contract
    expect(called("/api/v2/envelope/create")).toHaveLength(1);
  });
  it("contract.requested without Documenso fails with a clear message and no endless retries", async () => {
    const a = await makeAgency(), c = await makeClient(a), k = await makeContract(c), r = await fire(a.id, "contract.requested", c.id, k.id);
    expect(r.event).toMatchObject({ status: "failed" }); expect(r.event.error).toMatch(/Documenso isn't connected/);
  });
  it("contract.sent moves the client", async () => {
    const a = await makeAgency(), c = await makeClient(a), k = await makeContract(c, { status: "Sent" }); await fire(a.id, "contract.sent", c.id, k.id);
    const x = await reload("clients", c.id); expect(x.stage).toBe("Contract Sent"); expect(x.contract_sent_at).toBeTruthy();
  });
  it("contract.signed creates exactly one first invoice for the signed amount", async () => {
    const a = await makeAgency(), c = await makeClient(a, { monthly_retainer_cents: 999 }), k = await makeContract(c, { status: "Signed" });
    await fire(a.id, "contract.signed", c.id, k.id); await fire(a.id, "contract.signed", c.id, k.id);
    const inv = must(await db.from("invoices").select("*").eq("client_id", c.id));
    expect(inv).toHaveLength(1); expect(inv[0]).toMatchObject({ kind: "first", amount_cents: 550000, status: "Preparing", email: "billing@acme.example" });
    expect((await reload("clients", c.id)).stage).toBe("Contract Signed");
  });
});

describe("invoicing", () => {
  it("invoice.requested sends the invoice through Stripe", async () => {
    const a = await makeAgency(), c = await makeClient(a), i = await makeInvoice(c);
    await saveSecret(a.id, "stripe", { apiKey: "sk_test_123", webhookSecret: "whsec_x" });
    const r = await fire(a.id, "invoice.requested", c.id, i.id); expect(r.errors).toEqual([]);
    const x = await reload("invoices", i.id); expect(x).toMatchObject({ status: "Sent", provider: "stripe" }); expect(x.stripe_invoice_id).toBeTruthy(); expect(x.due_on).toBeTruthy();
    expect((await reload("clients", c.id)).stripe_customer_id).toBeTruthy();
  });
  it("invoice.sent moves the client only for the first invoice", async () => {
    const a = await makeAgency(), c = await makeClient(a), extra = await makeInvoice(c, { kind: "manual", status: "Sent" }), first = await makeInvoice(c, { status: "Sent" });
    await fire(a.id, "invoice.sent", c.id, extra.id); expect((await reload("clients", c.id)).stage).toBe("Lead Captured");
    await fire(a.id, "invoice.sent", c.id, first.id); expect((await reload("clients", c.id)).stage).toBe("Invoice Sent");
  });
});

describe("first payment", () => {
  it("moves the client, opens the portal, sends one welcome email, creates Slack and starts billing", async () => {
    const a = await makeAgency(), c = await makeClient(a, { stage: "Invoice Sent" }), i = await makeInvoice(c, { status: "Paid", provider: "stripe", paid_at: new Date().toISOString() });
    await saveSecret(a.id, "stripe", { apiKey: "sk_test_123", webhookSecret: "whsec_x" }); await saveSecret(a.id, "slack", { botToken: "xoxb-1", inviteUserIds: ["U1"] });
    fake.calls.length = 0;
    const r = await fire(a.id, "invoice.paid", c.id, i.id); expect(r.errors).toEqual([]);
    const x = await reload("clients", c.id);
    expect(x).toMatchObject({ stage: "Paid - Onboarding", slack_channel_id: "C123" }); expect(x.stripe_schedule_id).toBeTruthy(); expect(x.onboarding_sent_at).toBeTruthy();
    expect(must(await db.from("client_users").select("email").eq("client_id", c.id))).toEqual([{ email: c.email }]);
    expect(await mails(c.id)).toEqual([{ kind: "welcome", to_email: c.email }]);
    await fire(a.id, "invoice.paid", c.id, i.id);
    expect(await mails(c.id)).toHaveLength(1); expect(called("/slack/conversations.create")).toHaveLength(1);
  });
  it("works without Slack, and a later invoice doesn't restart onboarding", async () => {
    const a = await makeAgency(), c = await makeClient(a, { stage: "Closed - Active Client" }), i = await makeInvoice(c, { kind: "recurring", status: "Paid" });
    const r = await fire(a.id, "invoice.paid", c.id, i.id); expect(r.errors).toEqual([]); expect(await mails(c.id)).toHaveLength(0); expect((await reload("clients", c.id)).stage).toBe("Closed - Active Client");
  });
  it("a failing step doesn't block or repeat the others", async () => {
    const a = await makeAgency(), c = await makeClient(a), i = await makeInvoice(c, { status: "Paid", provider: "manual" });
    await saveSecret(a.id, "slack", { botToken: "xoxb-1", inviteUserIds: ["U1"] }); failInvite = true; fake.calls.length = 0;
    const r = await fire(a.id, "invoice.paid", c.id, i.id); failInvite = false;
    expect(r.event.status).toBe("pending"); expect(r.errors.join()).toMatch(/Slack channel.*user_not_found/); expect(r.runs).toHaveProperty("Send welcome email");
    const again = await r.again(); expect(again.event.status).toBe("done"); expect(await mails(c.id)).toHaveLength(1);
    expect(called("/slack/conversations.create")).toHaveLength(1); expect(called("/slack/conversations.invite")).toHaveLength(2);
  });
  it("client.stage_changed to Inactive cancels monthly billing", async () => {
    const a = await makeAgency(), c = await makeClient(a, { stage: "Inactive", stripe_schedule_id: "sub_sched_123" });
    await saveSecret(a.id, "stripe", { apiKey: "sk_test_123", webhookSecret: "whsec_x" });
    const r = await fire(a.id, "client.stage_changed", c.id, c.id); expect(r.errors).toEqual([]); expect((await reload("clients", c.id)).stripe_schedule_id).toBeNull();
  });
});

describe("onboarding and fulfillment", () => {
  it("onboarding.submitted activates a paid client, but not an unpaid one", async () => {
    const a = await makeAgency(), paid = await makeClient(a, { stage: "Paid - Onboarding" }), lead = await makeClient(a, { stage: "Qualified" });
    await fire(a.id, "onboarding.submitted", paid.id, paid.id); await fire(a.id, "onboarding.submitted", lead.id, lead.id);
    expect((await reload("clients", paid.id)).stage).toBe("Closed - Active Client"); expect((await reload("clients", lead.id)).stage).toBe("Qualified");
  });
  const content = async (clientId: string, agencyId: string, over = {}) => must(await db.from("content_items").insert({ agency_id: agencyId, client_id: clientId, title: "Reel", platforms: ["Instagram", "TikTok"], publish_date: "2027-01-10", ...over }).select("*").single());
  it("content.ready_for_review sends one email per hour, not one per item", async () => {
    const a = await makeAgency(), c = await makeClient(a); await db.from("client_users").insert({ agency_id: a.id, client_id: c.id, email: c.email! });
    const x = await content(c.id, a.id, { status: "Ready for Client Review" }), y = await content(c.id, a.id, { status: "Ready for Client Review" });
    await fire(a.id, "content.ready_for_review", c.id, x.id); await fire(a.id, "content.ready_for_review", c.id, y.id);
    expect(await mails(c.id)).toEqual([{ kind: "review", to_email: c.email }]);
  });
  it("content.changes_requested creates one open task with the feedback", async () => {
    const a = await makeAgency(), c = await makeClient(a), x = await content(c.id, a.id, { status: "Revisions" });
    await db.from("content_reviews").insert({ agency_id: a.id, content_id: x.id, decision: "changes_requested", feedback: "Edit the font", reviewer_email: c.email! });
    await fire(a.id, "content.changes_requested", c.id, x.id); await fire(a.id, "content.changes_requested", c.id, x.id);
    expect(must(await db.from("tasks").select("name,notes,priority").eq("content_id", x.id))).toEqual([{ name: "Revise: Reel", notes: "Edit the font", priority: "High" }]);
  });
  it("content.scheduled creates one post per platform; content.published publishes them", async () => {
    const a = await makeAgency(), c = await makeClient(a), x = await content(c.id, a.id, { status: "Scheduled" });
    await fire(a.id, "content.scheduled", c.id, x.id); await fire(a.id, "content.scheduled", c.id, x.id);
    await db.from("content_items").update({ publish_date: "2027-01-12" }).eq("id", x.id);
    let posts = must(await db.from("posts").select("platform,status,publish_date").eq("content_id", x.id).order("platform"));
    expect(posts).toEqual([{ platform: "Instagram", status: "Scheduled", publish_date: "2027-01-12" }, { platform: "TikTok", status: "Scheduled", publish_date: "2027-01-12" }]);
    await db.from("content_items").update({ status: "Published" }).eq("id", x.id); await fire(a.id, "content.published", c.id, x.id);
    posts = must(await db.from("posts").select("platform,status,publish_date").eq("content_id", x.id)); expect(posts.every((p) => p.status === "Published")).toBe(true);
  });
});

it("outgoing webhooks are signed, filtered, and retried until delivered", async () => {
  const a = await makeAgency(), c = await makeClient(a);
  await db.from("webhook_endpoints").insert([{ agency_id: a.id, url: "http://127.0.0.1:12199/hook", secret: "shh", event_types: [] }, { agency_id: a.id, url: "http://127.0.0.1:12199/other", secret: "shh", event_types: ["invoice.paid"] }]);
  fake.calls.length = 0; hookStatus = 500; const r = await fire(a.id, "lead.created", c.id, c.id); hookStatus = 200;
  expect(r.event.status).toBe("pending"); expect((await r.again()).event.status).toBe("done");
  const calls = called("/hook"); expect(calls).toHaveLength(2); expect(called("/other")).toHaveLength(0);
  const [, t, v] = /t=(\d+),v1=(\w+)/.exec(calls[1].headers["x-contentos-signature"])!; expect(v).toBe(hmac("shh", `${t}.${calls[1].body}`));
});

describe("contract tracking and notices", () => {
  const kinds = async (id: string) => must(await db.from("contract_events").select("kind").eq("contract_id", id).order("at")).map((e) => e.kind);
  const at = (id: string, kind: string, ms: number) => db.from("contract_events").update({ at: new Date(Date.now() - ms).toISOString() }).eq("contract_id", id).eq("kind", kind);
  it("emails our own tracked link, and keeps the private link and text out of events", async () => {
    const a = await makeAgency(), c = await makeClient(a), k = await makeContract(c, { body: "SECRET-TERMS" });
    await saveSecret(a.id, "documenso", { url: "http://127.0.0.1:12199", apiKey: "api_x", webhookSecret: "s" }); fake.calls.length = 0;
    const r = await fire(a.id, "contract.requested", c.id, k.id); expect(r.errors).toEqual([]);
    expect(await mails(c.id)).toEqual([{ kind: "contract", to_email: c.email }]); const sent = called("/api/v2/envelope/create")[0].body;
    expect(sent).toContain('"recipientSigningRequest":false'); expect(sent).toContain('"documentCompleted":true');
    await db.from("agencies").update({ automations_paused: false }).eq("id", a.id); await db.from("contracts").update({ status: "Declined" }).eq("id", k.id);
    const ev = JSON.stringify(must(await db.from("events").select("payload").eq("agency_id", a.id))); expect(ev).toContain("Declined"); expect(ev).not.toContain(k.view_token); expect(ev).not.toContain("SECRET-TERMS");
  });
  it("counts separate visits, not reloads, and raises one event for the first", async () => {
    const a = await makeAgency(), c = await makeClient(a), k = await makeContract(c, { status: "Sent", sent_at: new Date(Date.now() - 600_000).toISOString() });
    await db.from("agencies").update({ automations_paused: false }).eq("id", a.id);
    await trackContract(k, "email_opened"); await trackContract(k, "viewed", "iPhone"); await trackContract(k, "viewed", "iPhone");
    expect((await kinds(k.id)).filter((x) => x === "viewed")).toHaveLength(1);
    await at(k.id, "viewed", 60_000); await trackContract(k, "viewed", "Mac");
    expect((await kinds(k.id)).filter((x) => x === "viewed")).toHaveLength(2);
    expect(must(await db.from("events").select("id").eq("agency_id", a.id).eq("type", "contract.viewed"))).toHaveLength(1);
    await db.from("contracts").update({ status: "Signed", signer_name: "Jane", signed_at: new Date().toISOString() }).eq("id", k.id);
    const t = await loadTrack(a.id, k.id); expect(t).toMatchObject({ status: "Signed", signer: "Jane" }); expect(t!.events.map((e) => e.kind)).toContain("signed");
    expect(await loadTrack((await makeAgency()).id, k.id)).toBeNull();
    const old = await makeContract(c, { status: "Cancelled" }); await trackContract(old, "viewed"); expect(await kinds(old.id)).not.toContain("viewed");
  });
  it("tells admins and the owner about a signature once, and keeps money from members", async () => {
    const a = await makeAgency(), u = [await makeUser(), await makeUser(), await makeUser()];
    const [boss, owner, other] = must(await db.from("members").insert(u.map((x, i) => ({ agency_id: a.id, user_id: x.id, email: x.email, name: ["Boss", "Owner", "Other"][i], role: i ? "member" as const : "owner" as const }))).select("id"));
    const c = await makeClient(a, { owner_id: owner.id }), k = await makeContract(c, { status: "Signed", signer_name: "Jane" }), i = await makeInvoice(c, { status: "Paid", provider: "manual" });
    const told = async () => must(await db.from("notices").select("member_id,title").eq("agency_id", a.id));
    const r = await fire(a.id, "contract.signed", c.id, k.id); await r.again();
    expect((await told()).map((n) => n.member_id).sort()).toEqual([boss.id, owner.id].sort()); expect((await told())[0].title).toBe("Acme Studio signed the contract");
    expect(must(await db.from("email_log").select("to_email").eq("agency_id", a.id).eq("kind", "notice"))).toHaveLength(2);
    await fire(a.id, "invoice.paid", c.id, i.id);
    expect((await told()).filter((n) => n.title.includes("paid")).map((n) => n.member_id)).toEqual([boss.id]); expect((await told()).some((n) => n.member_id === other.id)).toBe(false);
    expect((await u[0].client.from("notices").select("id")).error).toBeTruthy(); expect((await u[2].client.from("contract_events").select("kind").eq("contract_id", k.id)).data!.length).toBeGreaterThan(0);
    expect((await u[0].client.from("contract_events").insert({ agency_id: a.id, contract_id: k.id, kind: "signed" })).error).toBeTruthy();
  });
});
