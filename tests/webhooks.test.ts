import Stripe from "stripe";
import { beforeAll, describe, expect, it } from "vitest";
import { POST as cal } from "@/app/api/webhooks/cal/[token]/route";
import { POST as documenso } from "@/app/api/webhooks/documenso/[token]/route";
import { POST as stripe } from "@/app/api/webhooks/stripe/[token]/route";
import { hmac } from "@/lib/crypto";
import { saveSecret } from "@/lib/integrations";
import { must } from "@/lib/supabase/admin";
import { db, makeAgency, makeClient, makeContract, makeInvoice, reload } from "./helpers";

let a: Awaited<ReturnType<typeof makeAgency>>;
beforeAll(async () => { a = await makeAgency(); await saveSecret(a.id, "cal", { webhookSecret: "calsec" }); await saveSecret(a.id, "documenso", { url: "x", apiKey: "x", webhookSecret: "docsec" }); await saveSecret(a.id, "stripe", { apiKey: "sk_test_1", webhookSecret: "whsec_t" }); });
type Handler = (r: Request, c: { params: Promise<{ token: string }> }) => Promise<Response>;
const post = async (h: Handler, body: object, headers: Record<string, string>) => { const r = await h(new Request("http://x", { method: "POST", body: JSON.stringify(body), headers }), { params: Promise.resolve({ token: a.webhook_token }) }); return { status: r.status, message: (await r.json()).message }; };

describe("Cal.com", () => {
  const book = (triggerEvent: string, payload: object) => { const b = { triggerEvent, payload }; return post(cal, b, { "x-cal-signature-256": hmac("calsec", JSON.stringify(b)) }); };
  const base = { title: "Discovery", startTime: "2027-01-05T10:00:00Z", endTime: "2027-01-05T10:20:00Z", attendees: [{ name: "Jane Doe", email: "Jane@Cal.example" }], metadata: { videoCallUrl: "https://meet.example/x" },
    responses: { name: { label: "your_name", value: "Jane Doe" }, "Brand-Name": { label: "Brand Name", value: "Acme" }, hear: { label: "How did you hear about us?", value: "Google" }, ch: { label: "What's your biggest challenge with content right now?", value: "Consistency" }, notes: { label: "additional_notes", value: "Team of 10" } } };
  it("creates the lead with answers and a meeting, once", async () => {
    expect((await book("BOOKING_CREATED", { ...base, uid: "u1" })).message).toBe("created"); expect((await book("BOOKING_CREATED", { ...base, uid: "u1" })).message).toBe("duplicate");
    const c = must(await db.from("clients").select("*").eq("agency_id", a.id).eq("email", "jane@cal.example")); expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ name: "Acme", stage: "Call Booked", source: "Google", challenge: "Consistency", notes: "Team of 10", contact_name: "Jane Doe" });
  });
  it("moves and cancels the meeting", async () => {
    await book("BOOKING_RESCHEDULED", { ...base, uid: "u2", rescheduleUid: "u1", startTime: "2027-01-06T10:00:00Z" });
    const m = must(await db.from("meetings").select("*").eq("agency_id", a.id)); expect(m).toHaveLength(1); expect(m[0]).toMatchObject({ cal_uid: "u2", call_url: "https://meet.example/x" });
    await book("BOOKING_CANCELLED", { uid: "u2" }); expect(must(await db.from("meetings").select("status").eq("agency_id", a.id))[0].status).toBe("Cancelled");
  });
  it("rejects a bad signature", async () => expect((await post(cal, {}, { "x-cal-signature-256": "nope" })).status).toBe(401));
});

describe("Documenso", () => {
  it("marks the contract signed, and ignores cancelled contracts and bad secrets", async () => {
    const c = await makeClient(a), k = await makeContract(c, { status: "Sent", document_id: "envelope_a" }), old = await makeContract(c, { status: "Cancelled", document_id: "envelope_b" });
    const e = (envelopeId: string) => ({ event: "DOCUMENT_COMPLETED", payload: { id: 1, envelopeId, completedAt: "2027-01-05T10:00:00Z", recipients: [{ name: "Jane" }] } });
    expect((await post(documenso, e("envelope_a"), { "x-documenso-secret": "wrong" })).status).toBe(401);
    expect((await post(documenso, e("envelope_a"), { "x-documenso-secret": "docsec" })).message).toBe("applied"); await post(documenso, e("envelope_b"), { "x-documenso-secret": "docsec" });
    expect(await reload("contracts", k.id)).toMatchObject({ status: "Signed", signer_name: "Jane" }); expect((await reload("contracts", old.id)).status).toBe("Cancelled");
  });
  it("logs when the client starts signing, and keeps the reason they declined", async () => {
    const c = await makeClient(a), k = await makeContract(c, { status: "Sent", document_id: "envelope_c" }), h = { "x-documenso-secret": "docsec" };
    await post(documenso, { event: "DOCUMENT_OPENED", payload: { id: 2, envelopeId: "envelope_c", recipients: [{ name: "Jane" }] } }, h);
    expect((await reload("contracts", k.id)).status).toBe("Sent");
    await post(documenso, { event: "DOCUMENT_REJECTED", payload: { id: 2, envelopeId: "envelope_c", recipients: [{ name: "Jane", rejectionReason: "Too expensive" }] } }, h);
    expect(await reload("contracts", k.id)).toMatchObject({ status: "Declined", decline_reason: "Too expensive" });
    expect(must(await db.from("contract_events").select("kind").eq("contract_id", k.id)).map((e) => e.kind)).toEqual(expect.arrayContaining(["sign_started", "declined"]));
  });
});

describe("Stripe", () => {
  const send = (type: string, object: object) => { const b = { id: "evt_1", object: "event", type, created: 1798000000, data: { object } }, payload = JSON.stringify(b); return post(stripe, b, { "stripe-signature": Stripe.webhooks.generateTestHeaderString({ payload, secret: "whsec_t" }) }); };
  it("marks an invoice paid and never goes back to sent", async () => {
    const c = await makeClient(a), i = await makeInvoice(c, { status: "Sent", stripe_invoice_id: "in_1" });
    await send("invoice.paid", { id: "in_1", status_transitions: { paid_at: 1798000000 } }); await send("invoice.overdue", { id: "in_1" });
    expect(await reload("invoices", i.id)).toMatchObject({ status: "Paid" });
  });
  it("records monthly invoices for the right client, once", async () => {
    const c = await makeClient(a, { stripe_customer_id: "cus_9" }), inv = { id: "in_2", number: "A-2", customer: "cus_9", amount_due: 550000, parent: { type: "subscription_details", subscription_details: { subscription: "sub_1" } }, due_date: 1798000000, hosted_invoice_url: "https://x", invoice_pdf: null, customer_email: "b@x.example", status_transitions: {} };
    await send("invoice.finalized", inv); await send("invoice.sent", inv); await send("invoice.paid", inv);
    expect(must(await db.from("invoices").select("kind,status,amount_cents").eq("client_id", c.id))).toEqual([{ kind: "recurring", status: "Paid", amount_cents: 550000 }]);
    expect((await send("invoice.paid", { ...inv, id: "in_3", customer: "cus_unknown" })).message).toBe("ignored");
  });
  it("rejects a bad signature", async () => expect((await post(stripe, {}, { "stripe-signature": "t=1,v1=x" })).status).toBe(400));
});
