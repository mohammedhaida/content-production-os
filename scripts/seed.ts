// Demo agency with fictional data. Usage: npm run seed -- you@example.com
import { randomBytes } from "node:crypto";
import { admin, must } from "../src/lib/supabase/admin";

const db = admin(), email = (process.argv[2] ?? "demo@example.com").toLowerCase(), password = process.env.SEED_PASSWORD ?? randomBytes(9).toString("base64url");
const D = (days: number) => new Date(Date.now() + days * 86400_000), iso = (d: number) => D(d).toISOString(), date = (d: number) => iso(d).slice(0, 10);

const { data: exists } = await db.from("agencies").select("id").eq("slug", "northlight").maybeSingle();
if (exists) { console.log("The demo agency already exists."); process.exit(0); }

const user = await db.auth.admin.createUser({ email, password, email_confirm: true });
if (user.error) throw user.error;
const agency = must(await db.from("agencies").insert({ name: "Northlight Content", slug: "northlight", automations_paused: true }).select("id").single()).id;
const team = must(await db.from("members").insert([
  { agency_id: agency, user_id: user.data.user.id, email, name: "Sam Carter", role: "owner" },
  { agency_id: agency, email: "riley@northlight.example", name: "Riley Fox", role: "member" },
  { agency_id: agency, email: "jo@northlight.example", name: "Jo Lin", role: "member" }]).select("id")).map((m) => m.id);
const packs = must(await db.from("packages").insert([["Starter", 150000, 12, 1, 2], ["Growth", 300000, 24, 2, 3], ["Scale", 550000, 40, 3, 4]].map(([name, r, p, v, n]) => ({
  agency_id: agency, name: name as string, monthly_retainer_cents: r as number, posts_per_month: p as number, max_revisions: v as number, platforms_count: n as number }))).select("*"));

const PEOPLE = [
  ["Atlas Ridge Outdoors", "Call Booked", "Ethan Cole", "ethan@atlasridge.example", "Google", null, -2, "Our posts look different every week."],
  ["Riverbend Kitchen", "Qualified", "Natalie Moss", "natalie@riverbendkitchen.example", "Referral", 1, -8, "No time to film."],
  ["Lumen Skincare", "Contract Sent", "Sophie Grant", "sophie@lumenskincare.example", "Instagram", 1, -12, "We need a steady flow of Reels."],
  ["Cedar Peak Advisory", "Invoice Sent", "Amelia Hart", "amelia@cedarpeak.example", "LinkedIn", 0, -18, "Nobody on the team writes."],
  ["Harborwell Fitness", "Paid - Onboarding", "Marcus Lee", "marcus@harborwell.example", "Instagram", 1, -25, "Editing takes too long."],
  ["Brightwave Studio", "Closed - Active Client", "Jordan Blake", "jordan@brightwave.example", "Instagram", 2, -140, "We post inconsistently and our editing takes too long."],
  ["Willow & Pine Home", "Closed - Active Client", "Olivia Reed", "olivia@willowpine.example", "Instagram", 0, -110, "Great products, weak photos."],
  ["Northstar Coffee Co.", "Closed - Active Client", "Maya Bennett", "maya@northstarcoffee.example", "Referral", 1, -80, "We want to grow on TikTok."],
] as const;
const PLAT = [["Instagram"], ["TikTok"], ["Instagram", "TikTok"], ["LinkedIn"]], FORMATS = ["Reel", "Carousel", "Static Post", "Story"];
const TOPICS = ["Behind the scenes", "A day in the business", "Three ways to get started", "Meet the team", "Your most-asked questions", "A common mistake", "How the process works", "One useful tip", "A customer story", "The details that matter"];
const STATUS = ["Idea", "In Production", "Revisions", "Ready for Client Review", "Client Approved", "Scheduled", "Published", "Published", "Idea", "In Production"];
const ASKS = ["Could the first line be shorter? It gets cut off on my phone.", "Can we swap the second tip for the candle one? The vase is sold out.", "Please say 18 grams, not 15. Everything else is perfect."];
const SOPS: Record<string, string> = {
  "Run a discovery call": "1. Read their answers\nThey are on the lead's page.\n2. Ask what gets in the way\nLet them talk first.\n3. Agree the next step\nPick a package together, or say honestly it isn't a fit.",
  "Onboard a new retainer client": "1. Check the form\nChase it after three days.\n2. Plan the kickoff call\nBook it from the Onboarding page.\n3. Collect logins and files\nNever by chat.",
  "Produce and review content": "1. Write the brief\nUse the brand voice and topics on the client page.\n2. Make the first version\nUpload it to the post, not to a chat.\n3. Check it inside the team\nRead the caption on a phone before you send it.\n4. Send it to the client\nThey get an email with a link to approve it.",
  "Publish and check scheduled content": "1. Publish at the agreed time\nThe calendar shows what goes out today.\n2. Open the live post\nCheck the picture, caption and tags.\n3. Add the link to the post",
  "Invoice monthly retainers": "1. Check who is active\nInvoices go out on their own for active clients.\n2. Look at late ones\nSend a reminder from the Money page.\n3. Mark bank transfers as paid",
};
let k = 0;
for (const [name, stage, contact_name, mail, source, pack, age, challenge] of PEOPLE) {
  const p = pack === null ? null : packs[pack], step = ["Call Booked", "Qualified", "Contract Sent", "Invoice Sent", "Paid - Onboarding", "Closed - Active Client"].indexOf(stage), active = step === 5;
  const at = (n: number, d: number) => (step >= n ? iso(age + d) : null);
  const c = must(await db.from("clients").insert({ agency_id: agency, name, stage, contact_name, email: mail, source, challenge, notes: "Would like to start next month.", owner_id: team[0], created_at: iso(age),
    ...(p ? { package_id: p.id, monthly_retainer_cents: p.monthly_retainer_cents, posts_per_month: p.posts_per_month, max_revisions: p.max_revisions, platforms_count: p.platforms_count } : {}),
    ...(step >= 2 ? { legal_name: `${name} LLC`, billing_email: mail, country: "United States", start_date: date(age + 4) } : {}),
    first_meeting_at: iso(step === 0 ? 1 : age + 1), contract_sent_at: at(2, 2), contract_signed_at: at(3, 3), invoice_sent_at: at(3, 3), invoice_paid_at: at(4, 4), onboarding_sent_at: at(4, 4), onboarding_filled_at: at(5, 5), closed_at: at(5, 5),
    ...(active ? { website: `https://${mail.split("@")[1]}`, handles: `@${mail.split("@")[1].split(".")[0]}`, platforms: ["Instagram", "TikTok"], brand_voice: "Warm, clear, a little playful", content_pillars: "Behind the scenes, education, customers", target_audience: "Local customers, 25 to 45", posting_times: "Tue, Thu, Sat at 9am" } : {}) }).select("id").single()).id;
  const link = { agency_id: agency, client_id: c };
  must(await db.from("meetings").insert({ ...link, name: `${name}: Discovery Call`, starts_at: iso(step === 0 ? 1 : age + 1), ends_at: iso(step === 0 ? 1.02 : age + 1.02), status: step === 0 ? "Scheduled" : "Done", call_url: "https://meet.example/demo" }).select("id"));
  if (step >= 2 && p) {
    const signed = step >= 3, con = must(await db.from("contracts").insert({ ...link, name: `Retainer Agreement - ${name}`, status: signed ? "Signed" : "Sent", monthly_retainer_cents: p.monthly_retainer_cents, provider: "sandbox",
      terms: { agency: "Northlight Content", client: name, legal_name: `${name} LLC`, country: "United States", package: p.name, monthly_retainer_cents: p.monthly_retainer_cents, posts_per_month: p.posts_per_month, max_revisions: p.max_revisions, platforms_count: p.platforms_count, start_date: date(age + 4), billing_day: null, payment_terms_days: 7 },
      sent_at: iso(age + 2), signed_at: signed ? iso(age + 3) : null, signer_name: signed ? contact_name : null }).select("id").single()).id;
    if (signed) for (let m = 0, d = age + 3; d <= 0; m++, d += 30) must(await db.from("invoices").insert({ ...link, contract_id: con, kind: m ? "recurring" : "first", name: `${name.slice(0, 3).toUpperCase()}-${String(m + 1).padStart(3, "0")} · ${name}`,
      status: step === 3 ? "Sent" : "Paid", amount_cents: p.monthly_retainer_cents, issued_on: date(d), due_on: date(step === 3 ? 3 : d + 7), paid_at: step === 3 ? null : iso(Math.min(d + 1, 0)), email: mail, provider: "manual" }).select("id"));
  }
  if (step >= 4) must(await db.from("client_users").insert({ ...link, email: mail }).select("id"));
  if (active) {
    must(await db.from("onboarding_submissions").insert({ ...link, submitted_at: iso(age + 5), answers: { legal_name: `${name} LLC`, brand_name: name, country: "United States", brand_voice: "Warm, clear, a little playful", platforms: ["Instagram", "TikTok"] } }).select("id"));
    const items = must(await db.from("content_items").insert(TOPICS.map((t, i) => { const status = STATUS[i], platforms = PLAT[(i + k) % 4]; return {
      ...link, title: t, status, assignee_id: team[(i + k) % 3], platforms, format: FORMATS[(i + k) % 4], description: "Show the preparation behind the work. Keep it short and natural.", caption: "A look at how we do it.",
      publish_date: status === "Published" ? date(-3 - i * 2 - k) : ["Scheduled", "Client Approved"].includes(status) ? date(2 + i - k) : null }; })).select("*"));
    must(await db.from("content_reviews").insert({ agency_id: agency, content_id: items[2].id, decision: "changes_requested", feedback: ASKS[k % 3], reviewer_email: mail, created_at: iso(-1) }).select("id"));
    for (const it of items.filter((x) => ["Scheduled", "Published"].includes(x.status))) for (const platform of it.platforms) {
      const v = it.status === "Published" ? 4000 + ((k * 7919 + it.title.length * 911) % 24000) : 0; k++;
      must(await db.from("posts").insert({ ...link, content_id: it.id, name: it.title, platform, status: it.status, publish_date: it.publish_date, impressions: v, reach: Math.round(v * 0.76), likes: Math.round(v * 0.06), comments: Math.round(v * 0.004), shares: Math.round(v * 0.007), saves: Math.round(v * 0.012), clicks: Math.round(v * 0.006) }).select("id")); }
    must(await db.from("tasks").insert([{ ...link, content_id: items[2].id, name: `Revise: ${items[2].title}`, status: "In progress", priority: "High", due_date: date(1), assignee_id: team[1] }, { ...link, name: `Plan next month for ${name}`, content_id: null, status: "Not started", priority: "Medium", due_date: date(6), assignee_id: team[0] }]).select("id"));
  }
}
// The database picks colours by newest client, but these are backdated, so give each its own here.
const made = must(await db.from("clients").select("id").eq("agency_id", agency).order("created_at"));
for (const [color, c] of made.entries()) must(await db.from("clients").update({ color }).eq("id", c.id).select("id"));
must(await db.from("sops").insert([["Run a discovery call", "Sales", "Qualify the lead and agree the next step."], ["Onboard a new retainer client", "Onboarding", "Collect the information and access needed to start delivery."], ["Produce and review content", "Fulfillment", "Move each piece from approved idea to publish-ready asset."], ["Publish and check scheduled content", "Fulfillment", "Publish approved content reliably and verify the result."], ["Invoice monthly retainers", "Finance", "Keep retainer billing consistent and track payment."]].map(([name, department, purpose]) => ({ agency_id: agency, name, department, purpose, body: SOPS[name], done: true }))).select("id"));
must(await db.from("expenses").insert([["Kickoff filming travel", 8000, -4], ["Product photography", 32500, -9], ["Freelance video editing", 45000, -14], ["Cloud hosting", 18500, -20], ["Campaign creative assets", 32000, -48], ["Freelance editing", 75000, -75], ["Licensed music pack", 9900, -100]].map(([name, a, d]) => ({ agency_id: agency, name: name as string, amount_cents: a as number, spent_on: date(d as number) }))).select("id"));
must(await db.from("subscriptions").insert([["Adobe Creative Cloud", 6000, "months", 12], ["Canva Pro", 1500, "months", 9], ["Social scheduler", 7500, "months", 20], ["Stock footage library", 24000, "years", 30]].map(([name, c, b, d]) => ({ agency_id: agency, name: name as string, cost_cents: c as number, billing: b as string, renewal_date: date(d as number) }))).select("id"));
must(await db.from("agencies").update({ automations_paused: false }).eq("id", agency).select("id"));
console.log(`\nDemo agency ready.\n  Email:    ${email}\n  Password: ${password}\n`);
