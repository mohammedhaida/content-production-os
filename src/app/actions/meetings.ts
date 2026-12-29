"use server";

import { MeetingEmail } from "@/lib/emails";
import { label } from "@/lib/look";
import { sendMail } from "@/lib/mail";
import { assertMember } from "@/lib/session";
import { admin, must } from "@/lib/supabase/admin";
import { createRecord, type Result } from "./records";

/** Saves the meeting and emails the invite. Without a date or an address, nothing is emailed. */
export async function scheduleMeeting(v: { client_id: string; type: string; name: string; starts_at: string; call_url: string; email: string; zone: string }): Promise<Result<{ id: string; note: string }>> {
  const email = v.email.trim().toLowerCase(), url = v.call_url.trim();
  if (email && !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) return { ok: false, error: "Enter a valid email address." };
  if (url && !/^https?:\/\/\S+$/.test(url)) return { ok: false, error: "The call link should start with https://" };
  const r = await createRecord("meetings", { client_id: v.client_id || null, type: v.type, name: v.name || label(v.type), starts_at: v.starts_at || null, call_url: url || null });
  if (!r.ok) return r;
  if (!email || !v.starts_at) return { ok: true, data: { id: r.data!, note: "Meeting added" } };
  try {
    const m = await assertMember(), when = new Date(v.starts_at).toLocaleString("en-US", { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: v.zone, timeZoneName: "short" });
    const c = v.client_id ? must(await admin().from("clients").select("contact_name").eq("agency_id", m.agencyId).eq("id", v.client_id).single()) : null;
    await sendMail({ agencyId: m.agencyId, clientId: v.client_id || null, kind: "meeting", to: email, subject: `${label(v.type)}: ${when}`, body: MeetingEmail({ name: c?.contact_name, what: label(v.type), when, url, agency: m.agency.name }), dedupeKey: `meeting_${r.data}_${email}` });
    return { ok: true, data: { id: r.data!, note: `Meeting added, invite sent to ${email}` } };
  } catch { return { ok: true, data: { id: r.data!, note: "Meeting added, but the invite couldn't be emailed" } }; }
}
