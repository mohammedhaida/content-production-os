import { removeWebhook, testWebhook } from "@/app/actions/settings";
import { ActionButton, CopyButton, LocalTime } from "@/components/app/bits";
import { RetryButton } from "@/components/app/client-actions";
import { Rows } from "@/components/app/kit";
import { PageShell, Section } from "@/components/app/page";
import { AgencyForm, Integration, WebhookForm } from "@/components/app/settings-forms";
import { Tag } from "@/components/app/tag";
import { DEFAULT_TEMPLATE } from "@/lib/contract-text";
import type { Search } from "@/lib/data";
import { EVENT_TYPES } from "@/lib/entities";
import { env } from "@/lib/env";
import { eventName } from "@/lib/look";
import { requireMember } from "@/lib/session";
import { admin, must } from "@/lib/supabase/admin";

export const metadata = { title: "Settings" };
const Copyable = ({ label, value }: { label: string; value: string }) => <div className="text-sm"><span className="text-muted-foreground">{label}</span><div className="mt-1 flex items-center gap-2"><code className="min-w-0 truncate rounded bg-muted px-2 py-1 text-xs">{value}</code><CopyButton text={value} /></div></div>;

export default async function Settings({ searchParams }: { searchParams: Search }) {
  const m = await requireMember("admin"), { view = "general", error } = await searchParams, db = admin();
  const a = must(await db.from("agencies").select("*").eq("id", m.agencyId).single());
  return (
    <PageShell title="Settings" area="settings" current={view === "general" ? "/settings" : `/settings?view=${view}`}>
      {error && <p role="alert" className="mb-5 rounded-xl bg-bad-soft px-4 py-3">{String(error)}</p>}
      {view === "general" && <AgencyForm key={a.slug} bookingBase={`${env.appUrl}/book`} template={DEFAULT_TEMPLATE} a={{ name: a.name, slug: a.slug, cal_link: a.cal_link && `cal.com/${a.cal_link}`, payment_terms_days: a.payment_terms_days, sender_name: a.sender_name, sender_email: a.sender_email, contract_template: a.contract_template }} />}
      {view === "integrations" && <Integrations agencyId={a.id} token={a.webhook_token} />}
      {view === "webhooks" && <Webhooks agencyId={a.id} />}
      {view === "automations" && <Automations agencyId={a.id} />}
    </PageShell>
  );
}

async function Integrations({ agencyId, token }: { agencyId: string; token: string }) {
  const rows = must(await admin().from("integrations").select("provider,public_info").eq("agency_id", agencyId));
  const info = (p: string) => rows.find((r) => r.provider === p)?.public_info as Record<string, string> | undefined;
  const hook = (p: string) => `${env.appUrl}/api/webhooks/${p}/${token}`, local = !env.appUrl.startsWith("https://");
  const s = info("stripe"), d = info("documenso"), c = info("cal"), sl = info("slack"), r = info("resend");
  return <><p className="mb-5 text-muted-foreground">Connect these once, and the steps between signing and publishing run on their own.</p><Rows>
    <Integration provider="cal" name="Cal.com" what="Booked calls become leads with a meeting." connected={!!c}>
      <p className="text-sm">In Cal.com, open <b>Settings → Developer → Webhooks</b>, add the URL and secret below, and select Booking created, rescheduled and cancelled.</p>
      {c && <><Copyable label="Subscriber URL" value={hook("cal")} /><Copyable label="Secret" value={c.webhookSecret} /></>}</Integration>
    <Integration provider="documenso" name="Documenso" what="Sends contracts for e-signature." connected={!!d} info={d?.url?.replace(/^https?:\/\//, "")} fields={[{ name: "url", label: "Documenso address", placeholder: "https://app.documenso.com", defaultValue: d?.url }, { name: "apiKey", label: "API token", secret: true }]}>
      {d ? <><p className="text-sm">In Documenso, add a webhook with this URL and secret for <b>document opened, completed, rejected and cancelled</b>. Without it, signatures don&apos;t reach the app.</p><Copyable label="Webhook URL" value={/^https?:\/\/localhost\b/.test(d.url) ? hook("documenso").replace("//localhost", "//host.docker.internal") : hook("documenso")} /><Copyable label="Secret" value={d.webhookSecret} /></>
        : <p className="text-sm">Create an API token in Documenso under <b>Team Settings → API Tokens</b>, and set it to never expire, or contracts stop sending when it does. No Documenso yet? You can run your own for free: see docs/DOCUMENSO.md. After saving, you&apos;ll get the webhook details to paste there.</p>}</Integration>
    <Integration provider="stripe" name="Stripe" what="Sends invoices, collects payments and bills monthly." connected={!!s} info={[s?.mode && `${s.mode} mode`, s?.hint && `…${s.hint}`].filter(Boolean).join(" · ")} oauth={env.stripeConnect ? "/api/stripe/connect" : undefined}
      fields={[{ name: "apiKey", label: "Secret or restricted key", secret: true, hint: "Start with a test key (sk_test_ or rk_test_). A restricted key needs write access to Customers, Invoices, Products, Subscriptions and Webhook Endpoints." }, ...(local ? [{ name: "webhookSecret", label: "Webhook signing secret (whsec_…)", secret: true }] : [])]}>
      {local ? <Copyable label="This app runs on a local address, so forward Stripe's events with:" value={`stripe listen --forward-to ${hook("stripe")}`} /> : <p className="text-sm">The webhook is created in Stripe for you.</p>}</Integration>
    <Integration provider="slack" name="Slack" what="Creates a private channel for every new client. Optional." connected={!!sl} info={sl?.team} fields={[{ name: "botToken", label: "Bot token (xoxb-…)", secret: true }, { name: "inviteUserIds", label: "Slack member IDs to add to every channel", placeholder: "U0123ABC, U0456DEF", defaultValue: Array.isArray(sl?.inviteUserIds) ? (sl.inviteUserIds as string[]).join(", ") : "", hint: "In Slack: open a profile, then ⋮ → Copy member ID." }]}>
      <p className="text-sm">Create a Slack app at api.slack.com/apps with the bot scopes <code>groups:write</code> and <code>chat:write</code>, install it, and copy the bot token.</p></Integration>
    <Integration provider="resend" name="Resend" what="Sends emails from your own domain. Set the sender address under Agency." connected={!!r} info={r && `…${r.hint}`} fields={[{ name: "apiKey", label: "API key (re_…)", secret: true }]} />
  </Rows></>;
}

async function Webhooks({ agencyId }: { agencyId: string }) {
  const db = admin();
  const [hooks, log] = await Promise.all([db.from("webhook_endpoints").select("id,url,event_types,active").eq("agency_id", agencyId).order("created_at").then(must),
    db.from("webhook_deliveries").select("id,response_status,error,delivered_at,events(type,created_at),webhook_endpoints(url)").eq("agency_id", agencyId).limit(20).order("event_id").then(must)]);
  return <div className="space-y-9">
    <Section title="Send events to your own tools"><p className="mb-4 text-sm text-muted-foreground">Works with Make, Zapier, n8n or your own code. Each request carries an <code>X-ContentOS-Signature</code> header; see the README for how to check it.</p><WebhookForm events={EVENT_TYPES} /></Section>
    <Section title="Endpoints">{hooks.length ? <ul className="divide-y border-y text-sm">{hooks.map((h) => <li key={h.id} className="flex items-center justify-between gap-3 py-2"><div className="min-w-0"><div className="truncate">{h.url}</div><div className="truncate text-xs text-muted-foreground">{h.event_types.join(", ") || "All events"}</div></div>
      <span className="flex gap-1"><ActionButton size="xs" success="Test delivered" action={testWebhook.bind(null, h.id)}>Send test</ActionButton><ActionButton size="xs" variant="ghost" confirm="Events stop being sent to this address." action={removeWebhook.bind(null, h.id)}>Delete</ActionButton></span></li>)}</ul> : <p className="text-sm text-muted-foreground">No webhooks yet.</p>}</Section>
    {log.length > 0 && <Section title="Deliveries"><ul className="divide-y border-y text-sm">{log.map((l) => <li key={l.id} className="flex items-center gap-3 py-1.5"><code className="text-xs">{l.events?.type}</code><span className="min-w-0 truncate text-xs text-muted-foreground">{l.webhook_endpoints?.url}</span><span className="ml-auto">{l.delivered_at ? <Tag>done</Tag> : <Tag>failed</Tag>}</span></li>)}</ul></Section>}
  </div>;
}

const RUNS = [["meeting.booked", "Someone books a call", "Create the lead and the meeting"], ["contract.requested", "You send a contract", "Email it for signature and move the lead along"], ["contract.signed", "Contract is signed", "Create and send the first invoice"], ["invoice.paid", "First invoice is paid", "Send the welcome email, open the portal, create the Slack channel, start monthly billing"],
  ["onboarding.submitted", "Onboarding form comes in", "Fill in the client page and make the client active"], ["content.ready_for_review", "Post is ready for the client", "Email the client a link to approve it"], ["content.changes_requested", "Client asks for changes", "Move the post back and create a task for the person on it"], ["content.scheduled", "Post is scheduled", "Create a post for every platform"]];
async function Automations({ agencyId }: { agencyId: string }) {
  const q = () => admin().from("events").select("id,type,status,error,attempts,created_at,clients(name),event_runs(handler,result)").eq("agency_id", agencyId).order("created_at", { ascending: false });
  const [recent, failed, last] = await Promise.all([q().limit(60).then(must), q().eq("status", "failed").limit(20).then(must), Promise.all(RUNS.map(([t]) => admin().from("events").select("created_at").eq("agency_id", agencyId).eq("type", t).order("created_at", { ascending: false }).limit(1).then((r) => r.data?.[0]?.created_at)))]);
  return <div className="space-y-8">
    {failed.map((e) => <div key={e.id} className="flex flex-wrap items-start justify-between gap-4 rounded-xl bg-bad-soft px-5 py-4"><div className="min-w-0 flex-1"><p className="font-medium">{eventName(e.type)}{e.clients ? `, ${e.clients.name}` : ""}: one step didn&apos;t run</p><p className="whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]">{e.error}</p></div><RetryButton id={e.id} /></div>)}
    <Rows>{RUNS.map(([t, w, d], i) => <li key={t} className="grid gap-x-4 gap-y-0.5 px-5 py-4 md:grid-cols-[240px_1fr_170px]"><span className="font-medium">{w}</span><span className="text-muted-foreground">{d}</span><span className="text-[13px] text-faint md:text-right">{last[i] ? <LocalTime iso={last[i]} short /> : "Not yet"}</span></li>)}</Rows>
    <Section title="What ran lately">{recent.length ? <ol className="divide-y border-y">{recent.map((e) => <li key={e.id} className="py-3"><div className="flex flex-wrap items-center gap-2.5"><span className="font-medium">{eventName(e.type)}</span>{e.status !== "done" && <Tag>{e.status}</Tag>}<span className="text-muted-foreground">{e.clients?.name}</span><span className="ml-auto text-[13px] text-faint"><LocalTime iso={e.created_at} short /></span>{(e.status === "failed" || (e.status === "pending" && e.attempts > 0)) && <RetryButton id={e.id} />}</div>
      {e.error && e.status !== "done" && <p className="mt-1 whitespace-pre-wrap text-[13px] text-bad [overflow-wrap:anywhere]">{e.error}</p>}
      <ul className="text-[13px] text-muted-foreground">{e.event_runs.filter((r) => r.handler !== "Outgoing webhooks" || r.result).map((r) => <li key={r.handler}>{r.handler}{r.result ? `: ${r.result}` : ""}</li>)}</ul></li>)}</ol> : <p className="py-3 text-muted-foreground">Nothing has run yet.</p>}</Section>
  </div>;
}
