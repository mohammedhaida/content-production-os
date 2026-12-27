import { SOURCES } from "./entities";
import { admin, must } from "./supabase/admin";

type Answer = { label?: string; value?: unknown };
export type CalPayload = {
  uid: string; title?: string; startTime?: string; endTime?: string; rescheduleUid?: string; attendees?: { name?: string; email?: string }[];
  responses?: Record<string, Answer>; userFieldsResponses?: Record<string, Answer>; metadata?: { videoCallUrl?: string }; videoCallData?: { url?: string }; location?: string;
};

/** Finds an answer by words in the question, because every agency words its questions differently. */
function answer(p: CalPayload, words: RegExp): string | null {
  for (const [slug, a] of Object.entries({ ...p.responses, ...p.userFieldsResponses })) {
    if (["name", "email", "guests", "location", "title", "rescheduleReason"].includes(slug)) continue;
    if (!words.test(`${slug.replace(/[-_]/g, " ")} ${a?.label ?? ""}`)) continue;
    const v = Array.isArray(a.value) ? a.value.join(", ") : typeof a.value === "string" ? a.value : "";
    if (v.trim()) return v.trim().slice(0, 5000);
  }
  return null;
}

export async function applyBooking(agencyId: string, type: string, p: CalPayload) {
  const db = admin();
  const callUrl = p.metadata?.videoCallUrl ?? p.videoCallData?.url ?? (/^https?:/.test(p.location ?? "") ? p.location! : null);
  const times = { starts_at: p.startTime ?? null, ends_at: p.endTime ?? null, call_url: callUrl };

  if (type === "BOOKING_CANCELLED") {
    must(await db.from("meetings").update({ status: "Cancelled" }).eq("agency_id", agencyId).eq("cal_uid", p.uid).select("id"));
    return "cancelled";
  }
  if (type === "BOOKING_RESCHEDULED" && p.rescheduleUid) {
    const moved = must(await db.from("meetings").update({ ...times, cal_uid: p.uid, status: "Scheduled" }).eq("agency_id", agencyId).eq("cal_uid", p.rescheduleUid).select("id"));
    if (moved.length) return "rescheduled";
  }
  if (type !== "BOOKING_CREATED" && type !== "BOOKING_RESCHEDULED") return "ignored";

  const { data: dupe } = await db.from("meetings").select("id").eq("agency_id", agencyId).eq("cal_uid", p.uid).maybeSingle();
  if (dupe) return "duplicate";
  const email = p.attendees?.[0]?.email?.toLowerCase(), contact = p.attendees?.[0]?.name ?? null;
  if (!email) return "ignored";

  // Someone who books twice keeps one record.
  let { data: client } = await db.from("clients").select("id,stage").eq("agency_id", agencyId).eq("email", email).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!client) {
    const heard = answer(p, /hear|source|find us/i);
    client = must(await db.from("clients").insert({
      agency_id: agencyId, stage: "Call Booked", email, contact_name: contact, name: (answer(p, /brand|company|business name/i) ?? contact ?? email).slice(0, 200),
      source: heard ? SOURCES.find((s) => s.toLowerCase() === heard.toLowerCase()) ?? "Other" : null,
      challenge: answer(p, /challenge|struggl|problem/i), notes: answer(p, /notes|additional|anything else/i), first_meeting_at: p.startTime ?? null,
    }).select("id,stage").single());
  } else if (client.stage === "Lead Captured") {
    must(await db.from("clients").update({ stage: "Call Booked", first_meeting_at: p.startTime ?? null }).eq("id", client.id).select("id"));
  }
  const m = await db.from("meetings").insert({ agency_id: agencyId, client_id: client.id, cal_uid: p.uid, name: p.title ?? `Call with ${contact ?? email}`, ...times });
  if (m.error && m.error.code !== "23505") throw new Error(m.error.message);
  return "created";
}
