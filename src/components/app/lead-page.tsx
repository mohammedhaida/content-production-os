import { list, lookups } from "@/lib/data";
import { loadTrack } from "@/lib/contract-track";
import { plainMoney } from "@/lib/format";
import { label } from "@/lib/look";
import { requireMember } from "@/lib/session";
import { cn } from "@/lib/utils";
import { CopyButton, DeleteButton, LocalTime, RemindButton, StatusButton } from "./bits";
import { NewButton } from "./new-record";
import { InvoiceDialog } from "./client-actions";
import { SendContractButton } from "./contract-dialog";
import { ContractTracker } from "./contract-tracker";
import type { Rec } from "./field";
import { Fields, TitleField } from "./fields";
import { AutoStatus, automations } from "./history";
import { Avatar, Panel } from "./kit";
import { PageShell, Section, Split } from "./page";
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
  const next = open ? { t: "Next: get the contract signed", d: open.status === "Preparing" ? "The contract is being prepared." : `${who} has the contract. When it's signed, the first ${plainMoney(row.monthly_retainer_cents as number)} invoice goes out on its own.`,
      a: <div className="w-full pt-1"><ContractTracker key={open.id} id={open.id} initial={track} isAdmin={m.isAdmin} /></div> }
    : bill ? { t: "Next: get the first invoice paid", d: `${plainMoney(bill.amount_cents as number)} is waiting. As soon as it's paid, the welcome email, portal and Slack channel are set up automatically.`, a: <>{bill.hosted_url ? <><RemindButton variant="default" size="default" what="invoice" id={bill.id} to={(bill.email as string) || email} label="Send reminder" /><CopyButton size="default" label="Copy payment link" text={String(bill.hosted_url)} /></> : null}</> }
    : stage === "Lead Captured" ? { t: "Next: talk to them", d: `Plan a call with ${who}, or move on if you already spoke.`, a: <><NewButton entity="meetings" defaults={{ client_id: id, name: `${row.name}: Discovery call` }} label="Plan a call" goto="/meetings" variant="outline" /><StatusButton entity="clients" id={id} field="stage" to="Qualified" variant="outline" size="sm">Good fit</StatusButton></> }
    : signed ? { t: "Next: the first invoice", d: "The contract is signed. The first invoice is sent automatically.", a: null }
    : stage === "Lost" || stage === "Inactive" ? { t: "Not going ahead", d: "Move the lead back if they return.", a: <StatusButton entity="clients" id={id} field="stage" to="Qualified" variant="outline">Open again</StatusButton> }
    : { t: "Next: send the contract", d: m.isAdmin ? `Choose the package and price, check the details and send. ${who} gets it by email and signs online.` : "An admin sends the contract.", a: m.isAdmin ? <SendContractButton clientId={id} /> : null };
  const last = next.t === "Next: send the contract";
  return (
    <PageShell crumb={[{ href: "/pipeline", label: "Pipeline" }]} before={<Avatar name={String(row.name)} color={row.color as number} size={36} />} title={<TitleField entity="clients" row={row} />} after={<Tag tone={bill?.status === "Overdue" ? "bad" : undefined}>{bill?.status === "Overdue" ? "Late" : stage}</Tag>}
      actions={<>{!["Lost", "Inactive"].includes(stage) && <StatusButton entity="clients" id={id} field="stage" to="Lost" variant="ghost" confirm={`${row.name} moves out of the pipeline. You can bring them back any time.`}>Mark as lost</StatusButton>}{m.isAdmin && <InvoiceDialog clientId={id} variant="outline" />}{m.isAdmin && !open && !last && <SendContractButton clientId={id} variant="outline" label={signed ? "Send new contract" : "Send contract"} />}</>}>
      {at >= 0 && <ol className="mb-8 grid grid-cols-3 gap-2 sm:grid-cols-6" aria-label="Progress">{STEPS.map(([n], i) => <li key={n} aria-current={i === at ? "step" : undefined} className={cn("text-[13px] text-faint", i === at && "text-foreground")}><span className={cn("mb-2 block h-1 rounded-full bg-secondary", i < at && "bg-brand", i === at && "bg-primary")} />{n}</li>)}</ol>}
      <AutoStatus events={events} />
      <Split wide side={<><section aria-label="Details"><h2 className="mb-3 text-base font-semibold">Details</h2><Fields entity="clients" row={row} lookups={lk} keys={["package_id", "monthly_retainer_cents", "posts_per_month", "max_revisions", "platforms_count", "contact_name", "email", "owner_id", "stage"]} w={124} /></section>
        <Section title="Billing"><Fields entity="clients" row={row} keys={["legal_name", "billing_email", "country", "start_date", "billing_day"]} w={124} names={{ legal_name: "Legal name" }} /></Section>
        <Section title="History"><ul className="space-y-3">{DATES.filter(([k]) => row[k]).reverse().map(([k, l]) => <li key={k}><div className="font-medium">{l}</div><div className="text-[13px] text-faint"><LocalTime iso={String(row[k])} /></div></li>)}</ul></Section>
        {m.isAdmin && !contracts.length && !invoices.length && <DeleteButton entity="clients" id={id} name={String(row.name)} back="/pipeline" />}</>}>
        <Panel><h2 className="text-base font-semibold">{next.t}</h2><p className="mt-1.5 max-w-xl text-muted-foreground">{next.d}</p>{next.a && <div className="mt-4 flex flex-wrap items-center gap-2.5">{next.a}</div>}</Panel>
        <Section title="What they told us"><Fields entity="clients" row={row} keys={["challenge", "notes", "source", "website", "handles"]} w={170} names={{ challenge: "Biggest challenge", notes: "Notes", source: "Found us on" }} /></Section>
        <Section title="Calls" action={<NewButton entity="meetings" defaults={{ client_id: id }} label="Plan a call" variant="ghost" goto="/meetings" />}>{meetings.length ? <div className="divide-y border-y">{meetings.map((x) => <div key={x.id} className="py-3"><a href={`/meetings?open=${x.id}`} className="font-medium hover:underline">{label(String(x.type))}</a> <span className="text-[13px] text-faint">{x.starts_at ? <LocalTime iso={String(x.starts_at)} /> : "No date"}</span>{x.notes ? <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{String(x.notes)}</p> : null}</div>)}</div> : <p className="text-muted-foreground">No calls yet.</p>}</Section>
        {contracts.length > 0 && <Section title="Contracts"><DataTable entity="contracts" rows={contracts} columns={["name", "status", "monthly_retainer_cents", "sent_at"]} lookups={lk} linkTo="/contracts" /></Section>}
        {invoices.length > 0 && <Section title="Invoices"><DataTable entity="invoices" rows={invoices} columns={["name", "status", "amount_cents", "due_on"]} lookups={lk} linkTo="/invoices" /></Section>}
        {tasks.length > 0 && <Section title="Tasks"><DataTable entity="tasks" rows={tasks} columns={["name", "status", "assignee_id", "due_date"]} lookups={lk} linkTo="/tasks" /></Section>}
      </Split>
    </PageShell>
  );
}
