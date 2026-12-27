"use server";

import { ReminderEmail, ReviewEmail } from "@/lib/emails";
import { contractLink, openPixel } from "@/lib/contract-track";
import { env } from "@/lib/env";
import { isoDay, plainMoney, shortDay } from "@/lib/format";
import { sendMail } from "@/lib/mail";
import { assertMember } from "@/lib/session";
import { admin, must } from "@/lib/supabase/admin";
import type { Result } from "./records";

export type Reminder = "contract" | "invoice" | "review" | "form";

/** Emails the client a nudge about one thing. At most one a day for the same thing. `id` is the contract, the invoice or (for review and form) the client. */
export async function remind(what: Reminder, id: string): Promise<Result> {
  try {
    const m = await assertMember(what === "contract" || what === "invoice" ? "admin" : "member"), db = admin(), agency = m.agency.name;
    let clientId = id, to: (string | null)[] = [], subject = "", body;
    const hi = (n: string | null | undefined) => `Hi${n ? ` ${n.split(" ")[0]}` : ""}`;
    if (what === "contract") {
      const c = must(await db.from("contracts").select("client_id,view_token,status,clients(contact_name,email)").eq("agency_id", m.agencyId).eq("id", id).single());
      if (c.status !== "Sent") throw new Error("This contract isn't waiting for a signature.");
      clientId = c.client_id; to = [c.clients!.email]; subject = "Your contract is ready to sign";
      body = ReminderEmail({ agency, title: subject, button: "Read and sign", url: contractLink(c.view_token), pixel: openPixel(c.view_token), text: `${hi(c.clients!.contact_name)}, your contract is ready whenever you are. It takes about two minutes to sign.` });
    } else if (what === "invoice") {
      const i = must(await db.from("invoices").select("client_id,hosted_url,status,amount_cents,due_on,email,clients(contact_name,email)").eq("agency_id", m.agencyId).eq("id", id).single());
      if (!["Sent", "Overdue"].includes(i.status) || !i.hosted_url || !i.client_id) throw new Error("This invoice isn't waiting for a payment, or has no payment page.");
      clientId = i.client_id; to = [i.email || i.clients!.email]; subject = `Invoice for ${plainMoney(i.amount_cents)}`;
      body = ReminderEmail({ agency, title: subject, button: "Pay invoice", url: i.hosted_url, text: `${hi(i.clients?.contact_name)}, a quick reminder about your invoice for ${plainMoney(i.amount_cents)}${i.due_on ? `, due ${shortDay(i.due_on)}` : ""}. If you already paid, you can ignore this.` });
    } else {
      const c = must(await db.from("clients").select("contact_name,email,onboarding_token,onboarding_filled_at").eq("agency_id", m.agencyId).eq("id", id).single());
      if (what === "form") {
        if (c.onboarding_filled_at) throw new Error("The form is already filled in.");
        to = [c.email]; subject = "A few questions before we start";
        body = ReminderEmail({ agency, title: subject, button: "Answer the questions", url: `${env.appUrl}/onboarding/${c.onboarding_token}`, text: `${hi(c.contact_name)}, we can start on your content as soon as your onboarding form is in.` });
      } else {
        const { count } = await db.from("content_items").select("id", { count: "exact", head: true }).eq("agency_id", m.agencyId).eq("client_id", id).eq("status", "Ready for Client Review");
        if (!count) throw new Error("Nothing is waiting for approval.");
        // nobody was invited yet: the client's own address gets access, so the link in the email works
        const { data: c0 } = await db.from("client_users").select("id").eq("client_id", id).limit(1);
        if (!c0?.length && c.email) must(await db.from("client_users").upsert({ agency_id: m.agencyId, client_id: id, email: c.email }, { onConflict: "client_id,email", ignoreDuplicates: true }).select("id"));
        to = must(await db.from("client_users").select("email").eq("agency_id", m.agencyId).eq("client_id", id)).map((u) => u.email); subject = "Reminder: content is waiting for your approval";
        body = ReviewEmail({ count, agency, portalUrl: `${env.appUrl}/portal/${id}` });
      }
    }
    const people = to.filter((x): x is string => !!x);
    if (!people.length) throw new Error("Add the client's email first.");
    let sent = 0;
    for (const p of people) if (await sendMail({ agencyId: m.agencyId, clientId, kind: "reminder", to: p, subject, body, dedupeKey: `remind_${what}_${id}_${p}_${isoDay()}` })) sent++;
    if (!sent) throw new Error("A reminder already went out today.");
    if (what === "contract") must(await db.from("contract_events").insert({ agency_id: m.agencyId, contract_id: id, kind: "reminder", detail: people.join(", ") }).select("id"));
    return { ok: true };
  } catch (e) { return { ok: false, error: e instanceof Error ? e.message : "Something went wrong." }; }
}
