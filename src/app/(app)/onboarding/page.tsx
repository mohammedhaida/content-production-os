import { ClipboardCheck } from "lucide-react";
import Link from "next/link";
import { CopyButton, LocalDay, LocalWhen, RemindButton } from "@/components/app/bits";
import { InviteButton } from "@/components/app/client-actions";
import { NewButton } from "@/components/app/new-record";
import { Avatar, Blank, ClientName, DoneMark, Empty, Rows, StepBar, Table } from "@/components/app/kit";
import { AREA, PageShell, Section } from "@/components/app/page";
import { WelcomeForm } from "@/components/app/settings-forms";
import { Button } from "@/components/ui/button";
import { list, lookups, type Search } from "@/lib/data";
import { entity } from "@/lib/entities";
import { env } from "@/lib/env";
import { count, daysTo, dueBy, plainMoney } from "@/lib/format";
import { QUESTIONS } from "@/lib/onboarding";
import { requireMember } from "@/lib/session";
import { admin, must } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";
import { first } from "@/lib/words";

export const metadata = { title: "Onboarding" };
export default async function Onboarding({ searchParams }: { searchParams: Search }) {
  const m = await requireMember(), v = (await searchParams).view, view = v === "form" || (v === "email" && m.isAdmin) ? v : "progress", tabs = AREA.onboarding.filter((t) => m.isAdmin || !t.href.endsWith("email"));
  const progress = view === "progress" ? await progressOf(m.agencyId) : null;
  return <PageShell area="onboarding" title="Onboarding" sub="Gets new clients ready to start. Most of it runs by itself." tabs={tabs} current={view === "progress" ? "/onboarding" : `/onboarding?view=${view}`} side={progress?.side} pad={view === "email"}>{view === "form" ? <Form /> : view === "email" ? <Email agencyId={m.agencyId} user={m.name} /> : progress?.main}</PageShell>;
}

async function progressOf(agencyId: string) {
  const [clients, subs, meetings, lk, users, next, bills] = await Promise.all([admin().from("clients").select("*").eq("agency_id", agencyId).eq("stage", "Paid - Onboarding").order("invoice_paid_at").then(must), list("onboarding_submissions", (q) => q.order("submitted_at", { ascending: false })), list("meetings", (q) => q.eq("type", "Onboarding Kickoff").order("starts_at")), lookups("clients"),
    admin().from("client_users").select("client_id,email").eq("agency_id", agencyId).then(must), list("clients", (q) => q.in("stage", ["Contract Signed", "Invoice Sent"]).order("name"), "id,name,color,monthly_retainer_cents"), admin().from("invoices").select("client_id,amount_cents,due_on").eq("agency_id", agencyId).in("status", ["Sent", "Overdue"]).order("due_on").then(must)]);
  return { side: <>
    <Section title="Starts when they pay">{next.length ? <ul className="space-y-3">{next.map((c) => { const b = bills.find((x) => x.client_id === c.id); return <li key={c.id}><ClientName id={c.id} name={String(c.name)} color={c.color as number} sub={b ? `${plainMoney(b.amount_cents)}${b.due_on ? `, due ${dueBy(b.due_on)}` : ""}` : "Invoice is on its way"} /></li>; })}</ul> : <Empty>Nobody is about to start.</Empty>}</Section>
    <Section title="Forms that came in">{subs.length ? <div className="space-y-3">{subs.map((s) => { const name = lk.clients?.[s.client_id as string] ?? "Client"; return <details key={s.id}><summary className="flex cursor-pointer list-none items-center gap-2.5 hover:underline"><Avatar name={name} color={lk.colors?.[s.client_id as string]} size={20} /><span className="min-w-0 truncate">{name}</span><span className="ml-auto shrink-0 text-[13px] text-faint"><LocalDay iso={String(s.submitted_at)} /></span></summary>
      <dl className="my-3 space-y-2.5 rounded-lg bg-muted p-3 text-[13px] leading-[18px]">{QUESTIONS.map((q) => { const v = (s.answers as Record<string, string | string[]>)[q.key]; return v?.length ? <div key={q.key}><dt className="text-faint">{q.label}</dt><dd className="whitespace-pre-wrap [overflow-wrap:anywhere]">{Array.isArray(v) ? v.join(", ") : v}</dd></div> : null; })}</dl></details>; })}</div> : <Empty>No answers yet.</Empty>}</Section></>, main: <>
    {!clients.length && <Blank icon={ClipboardCheck} title="Nobody is onboarding right now">It starts by itself when a client pays their first invoice.</Blank>}
    {clients.map((c) => { const kick = meetings.find((x) => x.client_id === c.id), user = users.find((u) => u.client_id === c.id), who = first(c.contact_name, "the client"), days = c.onboarding_sent_at ? -daysTo(c.onboarding_sent_at) : 0;
      const steps: { t: string; d: React.ReactNode; s: "done" | "now" | "later"; bad?: boolean; a?: React.ReactNode }[] = [
        { t: "First invoice paid", d: c.invoice_paid_at ? <LocalDay iso={c.invoice_paid_at} /> : "Not paid yet", s: c.invoice_paid_at ? "done" : "now" },
        { t: "Welcome email sent", d: c.onboarding_sent_at ? <><LocalDay iso={c.onboarding_sent_at} />, sent for you</> : "Not sent yet", s: c.onboarding_sent_at ? "done" : "later" },
        { t: "Client portal open", d: user ? <span title={user.email}>{who === "the client" ? user.email : who} can log in with an email link</span> : "Nobody has access yet", s: user ? "done" : "later", a: !user && c.email && <InviteButton clientId={c.id} email={c.email} /> },
        { t: "Onboarding form", bad: days >= 7 && !c.onboarding_filled_at, d: c.onboarding_filled_at ? <>Filled in <LocalDay iso={c.onboarding_filled_at} /></> : `Waiting for ${who}${days ? ` for ${count(days, "day")}` : ""}`, s: c.onboarding_filled_at ? "done" : "now", a: !c.onboarding_filled_at && <span className="flex flex-wrap gap-2"><CopyButton size="default" variant="ghost" label="Copy form link" text={`${env.appUrl}/onboarding/${c.onboarding_token}`} /><RemindButton what="form" id={c.id} client={c.name} to={c.email} name={c.contact_name} why={days ? `Their onboarding form has been open for ${count(days, "day")}.` : undefined} label="Send reminder" /></span> },
        { t: "Slack channel", d: c.slack_channel_name ? `#${c.slack_channel_name}` : "Not created. Optional.", s: c.slack_channel_name ? "done" : "later" },
        { t: "Kickoff call", d: kick?.starts_at ? <LocalWhen iso={String(kick.starts_at)} /> : "Not planned yet", s: kick?.status === "Done" ? "done" : "later", a: kick ? <Button variant="outline" asChild><Link href={`/meetings?open=${kick.id}`}>Open</Link></Button> : <NewButton entity="meetings" defaults={{ client_id: c.id, type: "Onboarding Kickoff" }} label="Plan the call" variant="outline" goto="/meetings" /> }], done = steps.filter((s) => s.s === "done").length;
      return <section key={c.id} aria-label={c.name}><Rows><li className="flex items-center gap-3 bg-sidebar px-4 py-3 sm:px-5"><Avatar name={c.name} color={c.color} size={28} /><div className="min-w-0 flex-1"><div className="mb-1.5 flex items-baseline justify-between gap-3"><h2 className="truncate font-medium"><Link href={`/clients/${c.id}`} className="hover:underline">{c.name}</Link></h2><span className="shrink-0 text-[13px] text-faint">{done} of {steps.length} done</span></div><StepBar of={steps.length} at={done} /></div></li>
        {steps.map((s) => <li key={s.t} className="flex min-h-[54px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 sm:px-5"><DoneMark state={s.s} /><span className="min-w-40 flex-1"><span className={cn("block font-medium", s.s === "later" && "text-muted-foreground")}>{s.t}</span><span className={cn("block text-[13px] leading-[18px] text-faint", s.bad && "text-bad")}>{s.d}</span></span>{s.a}</li>)}</Rows>
        <p className="border-y px-4 py-3 text-[13px] text-faint sm:px-5">When the form comes in, {c.name} becomes an active client by itself.</p></section>; })}
  </> };
}

const KIND = { text: "Short text", email: "Email", long: "Long text", multi: "Pick several", choice: "Pick one" };
const Form = () => <><p className="border-b px-4 py-3.5 text-muted-foreground sm:px-5">Sent to every new client after they pay. Their answers fill in the client page, so nobody types them twice.</p>
  <Table label="Onboarding questions" cols={[{ label: "", w: "w-12" }, { label: "Question" }, { label: "Answer", hide: true }, { label: "Fills in" }]} rows={QUESTIONS.map((q, i) => ({ key: q.key, cells: [<span key="n" className="text-faint tabular-nums">{i + 1}</span>, <span key="q" className="font-medium text-foreground">{q.label}{!q.required && <span className="font-normal text-faint"> Optional</span>}</span>, KIND[q.type ?? "text"], q.column ? entity("clients").fields.find((f) => f.key === q.column)?.label : "More details"] }))} /></>;

async function Email({ agencyId, user }: { agencyId: string; user: string }) {
  const a = must(await admin().from("agencies").select("name,welcome_message,sender_name,sender_email").eq("id", agencyId).single());
  return <WelcomeForm agency={a.name} message={a.welcome_message ?? ""} from={[a.sender_name || a.name, a.sender_email].filter(Boolean).join(", ")} user={user.split(" ")[0]} />;
}
