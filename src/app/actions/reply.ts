"use server";

import { revalidatePath } from "next/cache";
import { ReminderEmail } from "@/lib/emails";
import { env } from "@/lib/env";
import { sendMail } from "@/lib/mail";
import { assertMember } from "@/lib/session";
import { admin, must } from "@/lib/supabase/admin";
import type { Result } from "./records";

/** Answers a client's feedback on a post: saved with the post, and emailed to everyone who can open their portal. */
export async function replyToClient(contentId: string, message: string): Promise<Result> {
  try {
    const m = await assertMember(), text = message.trim(), db = admin();
    if (!text) throw new Error("Write a reply first.");
    if (text.length > 2000) throw new Error("Keep the reply under 2,000 characters.");
    const c = must(await db.from("content_items").select("title,client_id").eq("agency_id", m.agencyId).eq("id", contentId).single());
    if (!c.client_id) throw new Error("This post has no client.");
    const people = must(await db.from("client_users").select("email").eq("agency_id", m.agencyId).eq("client_id", c.client_id));
    if (!people.length) throw new Error("Nobody at this client can open the portal yet. Give them access on the client's page first.");
    const r = must(await db.from("content_reviews").insert({ agency_id: m.agencyId, content_id: contentId, decision: "reply", feedback: text, reviewer_email: m.email }).select("id").single());
    for (const p of people) await sendMail({ agencyId: m.agencyId, clientId: c.client_id, kind: "reply", to: p.email, subject: `About “${c.title}”`, body: ReminderEmail({ agency: m.agency.name, title: `About “${c.title}”`, button: "Open your portal", url: `${env.appUrl}/portal/${c.client_id}`, text }), dedupeKey: `reply_${r.id}_${p.email}` });
    revalidatePath("/content");
    return { ok: true };
  } catch (e) { return { ok: false, error: e instanceof Error ? e.message : "Something went wrong." }; }
}
