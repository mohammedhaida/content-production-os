import Link from "next/link";
import { redirect } from "next/navigation";
import { CopyButton } from "@/components/app/bits";
import { NewButton } from "@/components/app/new-record";
import { Board } from "@/components/app/board";
import { Avatar, Stat } from "@/components/app/kit";
import { Chips, PageShell } from "@/components/app/page";
import { DataTable } from "@/components/app/table";
import { Tag } from "@/components/app/tag";
import { list, lookups, type Search } from "@/lib/data";
import { env } from "@/lib/env";
import { ago, count, daysTo, dueBy, plainMoney } from "@/lib/format";
import { requireMember } from "@/lib/session";

export const metadata = { title: "Pipeline" };
const COLS = [["Lead Captured", "New lead"], ["Call Booked", "Call booked"], ["Qualified", "Qualified"], ["Contract Sent", "Contract", "Contract Signed"], ["Invoice Sent", "Invoice"], ["Paid - Onboarding", "Onboarding"]] as const;

export default async function Pipeline({ searchParams }: { searchParams: Search }) {
  const { view = "board", open } = await searchParams;
  if (open) redirect(`/clients/${open}`);
  const m = await requireMember(), [rows, lk, late] = await Promise.all([list("clients", (q) => q.order("created_at", { ascending: false })), lookups("members", "packages"), m.isAdmin ? list("invoices", (q) => q.in("status", ["Sent", "Overdue"]), "id,client_id,status,due_on") : []]);
  const stages: string[] = COLS.flatMap((c) => [c[0], ...(c[2] ? [c[2]] : [])]), live = rows.filter((r) => stages.includes(r.stage as string)), sum = (l: typeof rows) => l.reduce((a, r) => a + ((r.monthly_retainer_cents as number) ?? 0), 0);
  const shown = view === "active" ? live : view === "closed" ? rows.filter((r) => !live.includes(r)) : rows;
  const paid = rows.filter((r) => r.first_meeting_at && r.invoice_paid_at).map((r) => (Date.parse(r.invoice_paid_at as string) - Date.parse(r.first_meeting_at as string)) / 86400_000).filter((d) => d >= 0);
  const say = (r: (typeof rows)[number]): [string, React.ReactNode] => {
    const s = r.stage, d = (k: string) => (r[k] ? ago(r[k] as string) : ""), bill = late.find((i) => i.client_id === r.id);
    if (s === "Call Booked") return r.first_meeting_at ? [`Call ${daysTo(r.first_meeting_at as string) < 0 ? ago(r.first_meeting_at as string) : dueBy(r.first_meeting_at as string)}`, <Tag key="t" tone="accent">Call</Tag>] : ["Call booked", null];
    if (s === "Qualified") return [r.package_id ? `Wants ${lk.packages?.[r.package_id as string]}, needs a contract` : "Needs a package and a contract", <Tag key="t" tone="warn">Send contract</Tag>];
    if (s === "Contract Sent") return [`Sent ${d("contract_sent_at")}`, <Tag key="t" tone="bad">Not signed</Tag>];
    if (s === "Contract Signed") return [`Signed ${d("contract_signed_at")}`, <Tag key="t" tone="good">Signed</Tag>];
    if (s === "Invoice Sent") return [bill?.due_on ? `First invoice, due ${dueBy(bill.due_on as string)}` : `Invoice sent ${d("invoice_sent_at")}`, bill?.status === "Overdue" ? <Tag key="t" tone="bad">Late</Tag> : <Tag key="t" tone="warn">Not paid</Tag>];
    if (s === "Paid - Onboarding") return [r.onboarding_filled_at ? "Form filled in" : "Waiting for the onboarding form", <Tag key="t" tone="good">Paid</Tag>];
    return [(r.challenge as string) || `Arrived ${d("created_at")}`, null];
  };
  return (
    <PageShell title="Pipeline" actions={<><CopyButton size="default" label="Copy booking link" text={`${env.appUrl}/book/${m.agency.slug}`} /><NewButton entity="clients" defaults={{ owner_id: m.id }} label="Add lead" /></>}>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-5"><div className="flex flex-wrap gap-x-12 gap-y-4"><Stat small label="In the pipeline" value={`${plainMoney(sum(live))} a month`} /><Stat small label="Contract or invoice out" value={`${plainMoney(sum(live.filter((r) => /Contract|Invoice/.test(r.stage as string))))} a month`} />{paid.length > 0 && <Stat small label="Average time from call to payment" value={count(Math.round(paid.reduce((a, b) => a + b, 0) / paid.length), "day")} />}</div>
        <Chips label="View" current={view === "board" ? "/pipeline" : `/pipeline?view=${view}`} items={[{ href: "/pipeline", label: "Board" }, { href: "/pipeline?view=active", label: "List" }, { href: "/pipeline?view=closed", label: "Won and lost" }, { href: "/pipeline?view=all", label: "Everyone" }]} /></div>
      {view === "board" ? <Board entity="clients" group="stage" columns={COLS.map(([key, label, also]) => { const l = live.filter((r) => r.stage === key || r.stage === also); return { key, label, match: also ? [key, also] : [key], sub: sum(l) ? `${plainMoney(sum(l))} a month` : count(l.length, "lead") }; })}
        items={live.map((r) => { const [text, tag] = say(r); return { id: r.id, name: String(r.name), value: String(r.stage), node: <Link href={`/clients/${r.id}`} draggable={false} className="block p-3"><span className="flex items-center gap-2.5 font-medium"><Avatar name={String(r.name)} color={r.color as number} size={26} /><span className="min-w-0 [overflow-wrap:anywhere]">{String(r.name)}</span></span><span className="mt-2 line-clamp-2 text-[13px] text-muted-foreground">{text}</span><span className="mt-2 flex min-h-5 items-center justify-between gap-2 text-[13px] text-faint">{String(r.source ?? "")}{tag}</span></Link> }; })} />
        : <DataTable entity="clients" rows={shown} columns={["name", "stage", "contact_name", "email", "source", "monthly_retainer_cents"]} lookups={lk} sum={["monthly_retainer_cents"]} empty="Nobody here." />}
    </PageShell>
  );
}
