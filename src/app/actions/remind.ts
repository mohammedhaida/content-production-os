"use server";

import { ReminderEmail } from "@/lib/emails";
import { contractLink, openPixel } from "@/lib/contract-track";
import { env } from "@/lib/env";
import { isoDay, plainMoney, shortDay } from "@/lib/format";
import { sendMail } from "@/lib/mail";
import { assertMember } from "@/lib/session";
import { admin, must } from "@/lib/supabase/admin";
import { reminderText, type Reminder } from "@/lib/remind-text";
import type { Result } from "./records";

/** Emails the client a nudge about one thing. At most one a day for the same thing. `id` is the contract, the invoice or (for review and form) the client. `edit` is what the person changed in the pop-up. */
export async function remind(what: Reminder, id: string, edit: { to?: string; message?: string } = {}): Promise<Result> {
  try {
    const typed = [...new Set((edit.to ?? "").split(/[,;\s]+/).filter(Boolean).map((x) => x.toLowerCase()))], own = (edit.message ?? "").trim();
    if (typed.length > 5 || typed.some((x) => !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(x))) throw new Error("Enter a valid email address.");
    if (own.length > 2000) throw new Error("Keep the message under 2,000 characters.");
    const m = await assertMember(what === "contract" || what === "invoice" ? "admin" : "member"), db = admin(), agency = m.agency.name;
    let clientId = id, to: (string | null)[] = [], subject = "", body;
    if (what === "contract") {
      const c = must(await db.from("contracts").select("client_id,view_token,status,clients(contact_name,email)").eq("agency_id", m.agencyId).eq("id", id).single());
      if (c.status !== "Sent") throw new Error("This contract isn't waiting for a signature.");
      clientId = c.client_id; to = [c.clients!.email]; subject = "Your contract is ready to sign";
      body = ReminderEmail({ agency, title: subject, button: "Read and sign", url: contractLink(c.view_token), pixel: openPixel(c.view_token), text: own || reminderText(what, { name: c.clients!.contact_name }) });
    } else if (what === "invoice") {
      const i = must(await db.from("invoices").select("client_id,hosted_url,status,amount_cents,due_on,email,clients(contact_name,email)").eq("agency_id", m.agencyId).eq("id", id).single());
      if (!["Sent", "Overdue"].includes(i.status) || !i.hosted_url || !i.client_id) throw new Error("This invoice isn't waiting for a payment, or has no payment page.");
      clientId = i.client_id; to = [i.email || i.clients!.email]; subject = `Invoice for ${plainMoney(i.amount_cents)}`;
      body = ReminderEmail({ agency, title: subject, button: "Pay invoice", url: i.hosted_url, text: own || reminderText(what, { name: i.clients?.contact_name, amount: plainMoney(i.amount_cents), due: i.due_on && shortDay(i.due_on) }) });
    } else {
      const c = must(await db.from("clients").select("contact_name,email,onboarding_token,onboarding_filled_at").eq("agency_id", m.agencyId).eq("id", id).single());
      if (what === "form") {
        if (c.onboarding_filled_at) throw new Error("The form is already filled in.");
        to = [c.email]; subject = "A few questions before we start";
        body = ReminderEmail({ agency, title: subject, button: "Answer the questions", url: `${env.appUrl}/onboarding/${c.onboarding_token}`, text: own || reminderText(what, { name: c.contact_name }) });
      } else {
        const { count } = await db.from("content_items").select("id", { count: "exact", head: true }).eq("agency_id", m.agencyId).eq("client_id", id).eq("status", "Ready for Client Review");
        if (!count) throw new Error("Nothing is waiting for approval.");
        // nobody was invited yet: the client's own address gets access, so the link in the email works
        const { data: c0 } = await db.from("client_users").select("id").eq("client_id", id).limit(1);
        if (!c0?.length && c.email) must(await db.from("client_users").upsert({ agency_id: m.agencyId, client_id: id, email: c.email }, { onConflict: "client_id,email", ignoreDuplicates: true }).select("id"));
        to = must(await db.from("client_users").select("email").eq("agency_id", m.agencyId).eq("client_id", id)).map((u) => u.email); subject = "Reminder: content is waiting for your approval";
        // the link only opens for people who were given access
        const out = typed.find((x) => !to.some((y) => y?.toLowerCase() === x));
        if (out) throw new Error(`${out} can't open the portal yet. Give them access on the client's page first.`);
        body = ReminderEmail({ agency, title: count === 1 ? "A post is waiting for your approval" : `${count} posts are waiting for your approval`, button: "Review content", url: `${env.appUrl}/portal/${id}`, text: own || reminderText(what, { name: c.contact_name }) });
      }
    }
    const people = typed.length ? typed : to.filter((x): x is string => !!x);
    if (!people.length) throw new Error("Add the client's email first.");
    let sent = 0;
    for (const p of people) if (await sendMail({ agencyId: m.agencyId, clientId, kind: "reminder", to: p, subject, body, dedupeKey: `remind_${what}_${id}_${p}_${isoDay()}` })) sent++;
    if (!sent) throw new Error("A reminder already went out today.");
    if (what === "contract") must(await db.from("contract_events").insert({ agency_id: m.agencyId, contract_id: id, kind: "reminder", detail: people.join(", ") }).select("id"));
    return { ok: true };
  } catch (e) { return { ok: false, error: e instanceof Error ? e.message : "Something went wrong." }; }
}
