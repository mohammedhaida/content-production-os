import { ChevronRight, SquareKanban } from "lucide-react";
import { list, lookups } from "@/lib/data";
import { loadTrack } from "@/lib/contract-track";
import { count, daysTo, dueBy, plainMoney, shortDay } from "@/lib/format";
import { label, toneOf, type Tone } from "@/lib/look";
import { browserConfig } from "@/lib/files";
import { requireMember } from "@/lib/session";
import { cn } from "@/lib/utils";
import { CopyButton, DeleteButton, LocalDay, RemindButton, StatusButton } from "./bits";
import { NewButton } from "./new-record";
import { InvoiceDialog } from "./client-actions";
import { SendContractButton } from "./contract-dialog";
import { ContractTracker } from "./contract-tracker";
import type { Rec } from "./field";
import { BigTitle, Fields } from "./fields";
import { FacePicker } from "./uploads";
import { Mark } from "./mark";
import { AutoStatus, automations } from "./history";
import { Avatar } from "./kit";
import { PageShell, Section } from "./page";
import { DataTable } from "./table";
import { Tag } from "./tag";

const STEPS = [["Lead", "Lead Captured"], ["Call", "Call Booked", "Qualified"], ["Contract", "Contract Sent", "Contract Signed"], ["Invoice", "Invoice Sent"], ["Onboarding", "Paid - Onboarding"], ["Active client", "Closed - Active Client"]];
const DATES = [["created_at", "Lead arrived"], ["first_meeting_at", "First call"], ["contract_sent_at", "Contract sent"], ["contract_signed_at", "Contract signed"], ["invoice_sent_at", "Invoice sent"], ["invoice_paid_at", "Invoice paid"]];

export async function LeadPage({ row }: { row: Rec }) {
  const m = await requireMember(), id = row.id, mine = (o: string) => (q: Parameters<NonNullable<Parameters<typeof list>[1]>>[0]) => q.eq("client_id", id).order(o, { ascending: false });
  const [lk, meetings, contracts, invoices, tasks, events] = await Promise.all([lookups("members", "packages", "clients"), list("meetings", mine("starts_at")), list("contracts", mine("created_at")), m.isAdmin ? list("invoices", mine("created_at")) : [], list("tasks", mine("created_at")), m.isAdmin ? automations(m.agencyId, id) : []]);
  const stage = String(row.stage), at = STEPS.findIndex((s) => s.includes(stage)), who = String(row.contact_name ?? "").split(" ")[0] || String(row.name), email = row.email as string | null;
  const open = contracts.find((c) => ["Preparing", "Sent"].includes(c.status as string)), bill = invoices.find((i) => ["Sent", "Overdue"].includes(i.status as string)), signed = contracts.some((c) => c.status === "Signed");
  const track = open ? await loadTrack(m.agencyId, open.id) : null;
  const sent = open?.sent_at ? -daysTo(String(open.sent_at)) : 0, seen = track?.events.some((e) => e.kind === "viewed"), price = plainMoney(row.monthly_retainer_cents as number);
  const [pill, tone]: [string, Tone] = bill?.status === "Overdue" ? ["Late", "bad"] : open ? [open.status === "Preparing" ? "Preparing" : "Not signed", sent >= 7 ? "bad" : "warn"] : bill ? ["Not paid", "warn"] : [stage, toneOf(stage)];
  const next: { t: string; d: string; a?: React.ReactNode; more?: React.ReactNode } = open ? { t: "Next: get the contract signed", d: open.status === "Preparing" ? "The contract is being prepared." : `${who} has had it for ${sent ? count(sent, "day") : "less than a day"} and ${seen ? "opened it" : "hasn't opened it"}. When it's signed, the first ${price} invoice goes out on its own.`,
      a: open.status === "Sent" && m.isAdmin && <RemindButton variant="default" label="Send reminder" what="contract" id={open.id} client={String(row.name)} to={(open.sent_to as string) || email} name={row.contact_name as string} why={sent ? `Their contract has been waiting for ${count(sent, "day")}.` : "The contract went out today."} />, more: <ContractTracker key={open.id} id={open.id} initial={track} isAdmin={m.isAdmin} brief /> }
    : bill ? { t: "Next: get the first invoice paid", d: `${plainMoney(bill.amount_cents as number)} is waiting${bill.due_on ? `, due ${dueBy(String(bill.due_on))}` : ""}. As soon as it's paid, the welcome email, portal and Slack channel are set up on their own.`, a: bill.hosted_url ? <><CopyButton size="default" label="Copy payment link" text={String(bill.hosted_url)} /><RemindButton variant="default" what="invoice" id={bill.id} client={String(row.name)} to={(bill.email as string) || email} name={row.contact_name as string} amount={plainMoney(bill.amount_cents as number)} due={bill.due_on ? shortDay(String(bill.due_on)) : null} label="Send reminder" /></> : null }
    : stage === "Lead Captured" ? { t: "Next: talk to them", d: `Plan a call with ${who}, or move on if you already spoke.`, a: <><StatusButton entity="clients" id={id} field="stage" to="Qualified" variant="outline">Good fit</StatusButton><NewButton entity="meetings" defaults={{ client_id: id, name: `${row.name}: Discovery call` }} label="Plan a call" goto="/meetings" /></> }
    : signed ? { t: "Next: the first invoice", d: "The contract is signed. The first invoice is sent automatically." }
    : stage === "Lost" || stage === "Inactive" ? { t: "Not going ahead", d: "Move the lead back if they return.", a: <StatusButton entity="clients" id={id} field="stage" to="Qualified" variant="outline">Open again</StatusButton> }
    : { t: "Next: send the contract", d: m.isAdmin ? `Choose the package and price, check the details and send. ${who} gets it by email and signs online.` : "An admin sends the contract.", a: m.isAdmin ? <SendContractButton clientId={id} /> : null };
  const last = next.t === "Next: send the contract";
  const past = [...DATES.filter(([k]) => row[k] && !(k === "first_meeting_at" && meetings.length)).map(([k, l]) => ({ k, at: String(row[k]), t: k === "created_at" && row.source ? `Lead arrived from ${row.source}` : l, href: "" })), ...meetings.filter((x) => x.starts_at).map((x) => ({ k: x.id, at: String(x.starts_at), t: `${label(String(x.type))}${x.status === "Cancelled" ? ", cancelled" : ""}`, href: `/meetings?open=${x.id}` }))].sort((x, y) => y.at.localeCompare(x.at));
  const lost = stage === "Lost" || stage === "Inactive";
  return (
    <PageShell icon={SquareKanban} crumb={[{ href: "/pipeline", label: "Pipeline" }]} title={String(row.name)}
      actions={<>{!lost && <span className="max-sm:hidden"><StatusButton entity="clients" id={id} field="stage" to="Lost" variant="ghost" confirm={`${row.name} moves out of the pipeline. You can bring them back any time.`}>Mark as lost</StatusButton></span>}{m.isAdmin && <InvoiceDialog clientId={id} variant="outline" />}{m.isAdmin && !open && !last && <SendContractButton clientId={id} variant={signed || bill ? "outline" : "default"} label={signed ? "Send new contract" : "Send contract"} />}</>}
      side={<><Section title="Deal"><Fields entity="clients" row={row} lookups={lk} keys={["package_id", "monthly_retainer_cents", "posts_per_month", "max_revisions", "platforms_count"]} names={{ monthly_retainer_cents: "Monthly", posts_per_month: "Posts", max_revisions: "Revisions", platforms_count: "Platforms" }} /></Section>
        <Section title="Contact"><Fields entity="clients" row={row} lookups={lk} keys={["contact_name", "email", "owner_id", "stage"]} names={{ contact_name: "Name", owner_id: "Owner", stage: "Status" }} /></Section>
        <Section title="Billing"><Fields entity="clients" row={row} keys={["legal_name", "billing_email", "country", "start_date", "billing_day"]} names={{ legal_name: "Legal name", billing_email: "Email", start_date: "Starts" }} /></Section>
        {m.isAdmin && !contracts.length && !invoices.length && <DeleteButton entity="clients" id={id} name={String(row.name)} back="/pipeline" />}</>}>
      <div className="space-y-7 px-4 py-6 sm:px-10">
        <div className="space-y-5"><div className="flex items-center gap-3"><FacePicker config={browserConfig()} what="client" id={id} name={String(row.name)} agencyId={m.agencyId} has={!!row.logo_path}><Avatar name={String(row.name)} color={row.color as number} size={28} /></FacePicker><div className="min-w-0"><BigTitle entity="clients" row={row} /></div><Tag tone={tone}>{pill}</Tag></div>
          {at >= 0 && <ol className="flex flex-wrap items-center gap-x-2.5 gap-y-2 text-[13px] leading-[18px] text-faint" aria-label="Progress">{STEPS.map(([n, key], i) => <li key={n} aria-current={i === at ? "step" : undefined} className="flex items-center gap-2.5">{i > 0 && <ChevronRight aria-hidden className="size-3.5" />}<span className={cn("flex items-center gap-1.5", i === at && "font-medium text-foreground")}><Mark of={i < at ? "done" : i === at ? (i === 5 ? "done" : key) : "later"} />{n}</span></li>)}</ol>}</div>
        <AutoStatus events={events} />
        <section aria-label="Next step" className="space-y-4 rounded-xl bg-brand-soft px-4 py-3.5 sm:px-[18px]"><div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3"><div className="min-w-0 flex-1 basis-72"><h2 className="font-medium">{next.t}</h2><p className="mt-0.5 text-[13px] leading-[18px] text-muted-foreground">{next.d}</p></div>{next.a && <div className="flex flex-wrap gap-2">{next.a}</div>}</div>{next.more}</section>
        <Section title="What they told us"><Fields entity="clients" row={row} w={118} keys={["challenge", "notes", "source", "website", "handles"]} names={{ challenge: "Challenge", notes: "Notes", source: "Found us on" }} /></Section>
        <Section title="History" action={<NewButton entity="meetings" defaults={{ client_id: id }} label="Plan a call" variant="ghost" size="sm" goto="/meetings" />}><ul className="space-y-2.5">{past.map((x) => <li key={x.k} className="flex gap-3"><span className="w-[110px] shrink-0 text-[13px] leading-5 text-faint"><LocalDay iso={x.at} /></span>{x.href ? <a href={x.href} className="hover:underline">{x.t}</a> : <span>{x.t}</span>}</li>)}</ul></Section>
        {contracts.length > 1 || (contracts.length > 0 && !open) ? <Section title="Contracts"><div data-box><DataTable entity="contracts" rows={contracts} columns={["name", "status", "monthly_retainer_cents", "sent_at"]} lookups={lk} linkTo="/contracts" /></div></Section> : null}
        {invoices.length > 0 && <Section title="Invoices"><div data-box><DataTable entity="invoices" rows={invoices} columns={["name", "status", "amount_cents", "due_on"]} lookups={lk} linkTo="/invoices" /></div></Section>}
        {tasks.length > 0 && <Section title="Tasks"><div data-box><DataTable entity="tasks" rows={tasks} columns={["name", "status", "assignee_id", "due_date"]} lookups={lk} linkTo="/tasks" /></div></Section>}
      </div>
    </PageShell>
  );
}
