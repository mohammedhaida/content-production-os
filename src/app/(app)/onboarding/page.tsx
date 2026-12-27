import Link from "next/link";
import { CopyButton, LocalTime, RemindButton } from "@/components/app/bits";
import { InviteButton } from "@/components/app/client-actions";
import { NewButton } from "@/components/app/new-record";
import { Avatar, Empty, Fact, Facts, Rows, Table } from "@/components/app/kit";
import { AREA, PageShell, Section, Split } from "@/components/app/page";
import { WelcomeForm } from "@/components/app/settings-forms";
import { Button } from "@/components/ui/button";
import { list, lookups, type Search } from "@/lib/data";
import { entity } from "@/lib/entities";
import { env } from "@/lib/env";
import { QUESTIONS } from "@/lib/onboarding";
import { requireMember } from "@/lib/session";
import { admin, must } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";

export const metadata = { title: "Onboarding" };
export default async function Onboarding({ searchParams }: { searchParams: Search }) {
  const m = await requireMember(), v = (await searchParams).view, view = v === "form" || (v === "email" && m.isAdmin) ? v : "progress", tabs = AREA.onboarding.filter((t) => m.isAdmin || !t.href.endsWith("email"));
  return <PageShell title="Onboarding" tabs={tabs} current={view === "progress" ? "/onboarding" : `/onboarding?view=${view}`}>{view === "form" ? <Form /> : view === "email" ? <Email agencyId={m.agencyId} user={m.name} /> : <Progress agencyId={m.agencyId} />}</PageShell>;
}

async function Progress({ agencyId }: { agencyId: string }) {
  const [clients, subs, meetings, lk, users, next] = await Promise.all([admin().from("clients").select("*").eq("agency_id", agencyId).eq("stage", "Paid - Onboarding").order("invoice_paid_at").then(must), list("onboarding_submissions", (q) => q.order("submitted_at", { ascending: false })), list("meetings", (q) => q.eq("type", "Onboarding Kickoff").order("starts_at")), lookups("clients"),
    admin().from("client_users").select("client_id,email").eq("agency_id", agencyId).then(must), list("clients", (q) => q.in("stage", ["Contract Signed", "Invoice Sent"]).order("name"), "id,name")]);
  return <Split side={<>
    <Section title="Up next">{next.length ? <p className="text-muted-foreground">{next.map((c, i) => <span key={c.id}>{i > 0 && ", "}<Link href={`/clients/${c.id}`} className="text-foreground hover:underline">{String(c.name)}</Link></span>)} {next.length === 1 ? "starts" : "start"} onboarding as soon as the first invoice is paid.</p> : <Empty>Nobody is about to start.</Empty>}</Section></>}>
    {!clients.length && <Empty>Nobody is onboarding right now. It starts by itself when a client pays the first invoice.</Empty>}
    {clients.map((c) => { const kick = meetings.find((x) => x.client_id === c.id), user = users.find((u) => u.client_id === c.id);
      const steps: { t: string; d: React.ReactNode; s: "done" | "now" | "later"; a?: React.ReactNode }[] = [
        { t: "First invoice paid", d: c.invoice_paid_at ? <LocalTime iso={c.invoice_paid_at} /> : "Not paid yet", s: c.invoice_paid_at ? "done" : "now" },
        { t: "Welcome email", d: c.onboarding_sent_at ? <>Sent automatically, <LocalTime iso={c.onboarding_sent_at} /></> : "Not sent yet", s: c.onboarding_sent_at ? "done" : "later" },
        { t: "Client portal", d: user ? `${user.email} can log in with an email link` : "Nobody has access yet", s: user ? "done" : "later", a: !user && c.email && <InviteButton clientId={c.id} email={c.email} /> },
        { t: "Slack channel", d: c.slack_channel_name ? `#${c.slack_channel_name}` : "Not created", s: c.slack_channel_name ? "done" : "later" },
        { t: "Onboarding form", d: c.onboarding_filled_at ? <>Filled in <LocalTime iso={c.onboarding_filled_at} /></> : `Waiting for ${c.contact_name ?? "the client"}`, s: c.onboarding_filled_at ? "done" : "now", a: !c.onboarding_filled_at && <span className="flex flex-wrap gap-2"><CopyButton size="sm" label="Copy form link" text={`${env.appUrl}/onboarding/${c.onboarding_token}`} /><RemindButton variant="default" what="form" id={c.id} to={c.email} label="Send reminder" /></span> },
        { t: "Kickoff call", d: kick?.starts_at ? <LocalTime iso={String(kick.starts_at)} /> : "Not planned yet", s: kick?.status === "Done" ? "done" : "later", a: kick ? <Button size="sm" variant="outline" asChild><Link href={`/meetings?open=${kick.id}`}>Open</Link></Button> : <NewButton entity="meetings" defaults={{ client_id: c.id, type: "Onboarding Kickoff" }} label="Plan the call" variant="outline" goto="/meetings" /> }];
      return <section key={c.id}><div className="mb-4 flex items-center gap-3"><Avatar name={c.name} color={c.color} size={36} /><div className="min-w-0 flex-1"><h2 className="truncate text-base font-semibold">{c.name}</h2><p className="text-muted-foreground">{steps.filter((s) => s.s === "done").length} of {steps.length} steps done</p></div><Button variant="outline" asChild><Link href={`/clients/${c.id}`}>Open client</Link></Button></div>
        <Rows>{steps.map((s) => <li key={s.t} className="flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3"><span aria-label={{ done: "Done", now: "Now", later: "Not yet" }[s.s]} role="img" className={cn("size-4 shrink-0 rounded-full", { done: "bg-good", now: "bg-warn", later: "bg-input" }[s.s])} /><span className="min-w-40 flex-1"><span className="block font-medium">{s.t}</span><span className="block text-[13px] text-faint">{s.d}</span></span>{s.a}</li>)}</Rows>
        <p className="mt-4 text-muted-foreground">When the form comes in, {c.name} becomes an active client.</p></section>; })}
    <Section title="Answers">{subs.length ? <div className="divide-y border-y">{subs.map((s) => { const name = lk.clients?.[s.client_id as string] ?? "Client"; return <details key={s.id} className="group py-3"><summary className="flex cursor-pointer list-none items-center gap-3"><Avatar name={name} color={lk.colors?.[s.client_id as string]} /><span className="font-medium">{name}</span><span className="ml-auto text-[13px] text-faint"><LocalTime iso={String(s.submitted_at)} /></span></summary>
      <div className="py-4 pl-10"><Facts>{QUESTIONS.map((q) => { const v = (s.answers as Record<string, string | string[]>)[q.key]; return v?.length ? <Fact key={q.key} label={q.label} w={220}>{Array.isArray(v) ? v.join(", ") : v}</Fact> : null; })}</Facts></div></details>; })}</div> : <Empty>No answers yet.</Empty>}</Section>
  </Split>;
}

const KIND = { text: "Short text", email: "Email", long: "Long text", multi: "Pick several", choice: "Pick one" };
const Form = () => <><p className="mb-5 max-w-2xl text-muted-foreground">Sent to every new client after they pay. Their answers fill in the client page, so nobody types them twice.</p>
  <Table label="Onboarding questions" cols={[{ label: "Question" }, { label: "Answer type", hide: true }, { label: "Fills in" }]} rows={QUESTIONS.map((q, i) => ({ key: q.key, cells: [<span key="q" className="flex gap-3 font-medium"><span className="w-5 shrink-0 font-normal text-faint tabular-nums">{i + 1}</span><span>{q.label}{!q.required && <span className="font-normal text-faint"> Optional</span>}</span></span>, KIND[q.type ?? "text"], q.column ? entity("clients").fields.find((f) => f.key === q.column)?.label : "More details"] }))} /></>;

async function Email({ agencyId, user }: { agencyId: string; user: string }) {
  const a = must(await admin().from("agencies").select("name,welcome_message,sender_name,sender_email").eq("id", agencyId).single());
  return <WelcomeForm agency={a.name} message={a.welcome_message ?? ""} from={[a.sender_name || a.name, a.sender_email].filter(Boolean).join(", ")} user={user.split(" ")[0]} />;
}
