"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { kick } from "@/lib/automation/kick";
import { device, isViewToken, trackContract } from "@/lib/contract-track";
import { env } from "@/lib/env";
import { SOURCES } from "@/lib/entities";
import { QUESTIONS } from "@/lib/onboarding";
import { getMember, portalAccess } from "@/lib/session";
import { admin, must } from "@/lib/supabase/admin";
import type { FormState } from "./auth";

const text = (fd: FormData, k: string, max = 5000) => String(fd.get(k) ?? "").trim().slice(0, max);
const isEmail = (s: string) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(s);

// Per process. Put a proxy-level limit in front of a busy public install.
const hits = new Map<string, { n: number; until: number }>();
async function limited(bucket: string, max: number) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "local", key = `${bucket}:${ip}`, now = Date.now();
  if (hits.size > 5000) for (const [k, v] of hits) if (v.until < now) hits.delete(k);
  const h = hits.get(key);
  if (!h || h.until < now) { hits.set(key, { n: 1, until: now + 3600_000 }); return false; }
  return ++h.n > max;
}

export async function submitOnboarding(token: string, _: FormState, fd: FormData): Promise<FormState> {
  const db = admin();
  const { data: client } = await db.from("clients").select("id,agency_id,onboarding_filled_at").eq("onboarding_token", token).maybeSingle();
  if (!client) return { error: "This link isn't valid." };
  if (client.onboarding_filled_at) return { error: "This form was already submitted." };
  const answers: Record<string, string | string[]> = {}, patch: Record<string, unknown> = {};
  for (const q of QUESTIONS) {
    const v = q.type === "multi" ? fd.getAll(q.key).map(String).filter((x) => q.options!.includes(x)) : text(fd, q.key);
    if (q.required && !v.length) return { error: `Please answer: ${q.label}` };
    if (q.type === "email" && v && !isEmail(v as string)) return { error: "Enter a valid billing email." };
    if (q.type === "choice" && v && !q.options!.includes(v as string)) return { error: `Please answer: ${q.label}` };
    answers[q.key] = v;
    if (q.column && v.length) patch[q.column] = q.key === "billing_email" ? (v as string).toLowerCase() : v;
  }
  patch.more_details = [["Upcoming campaigns", answers.campaigns], ["Anything else", answers.anything_else], ["Social access", answers.social_access]]
    .filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join("\n") || null;
  patch.onboarding_filled_at = new Date().toISOString();
  // Client first, then the submission: its insert fires "onboarding.submitted", and the answers must be there by then.
  const upd = await db.from("clients").update(patch as never).eq("id", client.id);
  if (upd.error) return { error: "Your answers could not be saved. Please try again." };
  const ins = await db.from("onboarding_submissions").insert({ agency_id: client.agency_id, client_id: client.id, answers });
  if (ins.error && ins.error.code !== "23505") {
    await db.from("clients").update({ onboarding_filled_at: null }).eq("id", client.id);
    return { error: "Your answers could not be saved. Please try again." };
  }
  await kick();
  return { sent: "Your response has been submitted." };
}

export async function requestCall(slug: string, _: FormState, fd: FormData): Promise<FormState> {
  if (text(fd, "company_url")) return { sent: "Thanks! We'll be in touch soon." }; // hidden field: only bots fill it in
  if (await limited("lead", 10)) return { error: "Too many requests. Try again later." };
  const name = text(fd, "name", 120), brand = text(fd, "brand", 120), email = text(fd, "email", 200).toLowerCase(), source = text(fd, "source", 40);
  if (!name || !brand || !isEmail(email)) return { error: "Fill in your name, brand and a valid email." };
  const db = admin();
  const { data: agency } = await db.from("agencies").select("id").eq("slug", slug).maybeSingle();
  if (!agency) return { error: "This page no longer exists." };
  const { error } = await db.from("clients").insert({ agency_id: agency.id, name: brand, contact_name: name, email,
    source: (SOURCES as readonly string[]).includes(source) ? source : "Other", challenge: text(fd, "challenge") || null, notes: text(fd, "notes") || null });
  if (error) return { error: "That didn't work. Please try again." };
  await kick();
  return { sent: "Thanks! We'll be in touch soon." };
}

export async function reviewContent(clientId: string, contentId: string, decision: "approved" | "changes_requested", feedback: string) {
  const access = await portalAccess(clientId);
  if (!access) return { ok: false as const, error: "Your session has ended. Log in again." };
  if (access.preview) return { ok: false as const, error: "This is a preview. Only the client can approve content." };
  const note = feedback.trim().slice(0, 5000);
  if (decision === "changes_requested" && !note) return { ok: false as const, error: "Tell us what to change." };
  const { data, error } = await admin().rpc("submit_review", { p_client: clientId, p_content: contentId, p_decision: decision, p_feedback: note, p_email: access.email });
  if (error) return { ok: false as const, error: "That didn't work. Please try again." };
  if (!data) return { ok: false as const, error: "This content is no longer waiting for approval." };
  await kick();
  revalidatePath(`/portal/${clientId}`, "layout");
  return { ok: true as const };
}

/** Called by the contract page once it is really on someone's screen, so link scanners don't count. The agency's own visits don't either. */
export async function contractSeen(token: string, what: "viewed" | "sign_started") {
  if (!isViewToken(token) || (what !== "viewed" && what !== "sign_started") || (await limited("contract", 200))) return;
  const { data: c } = await admin().from("contracts").select("id,agency_id,client_id,status").eq("view_token", token).maybeSingle();
  if (!c || (await getMember())?.all.some((a) => a.id === c.agency_id)) return;
  await trackContract(c, what, device((await headers()).get("user-agent") ?? ""));
  await kick();
}

// ── Sandbox: stands in for Documenso and Stripe while testing without keys ──
export async function sandboxSign(token: string, _: FormState, fd: FormData): Promise<FormState> {
  if (!env.sandbox || !isViewToken(token)) return { error: "Sandbox is off." };
  const name = text(fd, "name", 120);
  if (!name) return { error: "Type your name to sign." };
  const r = must(await admin().from("contracts").update({ status: "Signed", signer_name: name, signed_at: new Date().toISOString() }).eq("view_token", token).eq("provider", "sandbox").eq("status", "Sent").select("id"));
  if (!r.length) return { error: "This contract can't be signed any more." };
  await kick();
  revalidatePath(`/contract/${token}`); // the page now says what comes next
  return { sent: "Signed. The invoice is on its way." };
}
export async function sandboxPay(token: string): Promise<FormState> {
  if (!env.sandbox) return { error: "Sandbox is off." };
  const r = must(await admin().from("invoices").update({ status: "Paid", paid_at: new Date().toISOString() }).eq("sandbox_token", token).in("status", ["Sent", "Overdue"]).select("id"));
  if (!r.length) return { error: "This invoice can't be paid any more." };
  await kick();
  return { sent: "Invoice paid." };
}
