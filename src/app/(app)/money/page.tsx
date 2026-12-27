import Link from "next/link";
import { RemindButton } from "@/components/app/bits";
import { NewButton } from "@/components/app/new-record";
import { InOut } from "@/components/app/charts";
import { InvoiceDialog } from "@/components/app/client-actions";
import { ClientName, Empty, Panel, Stat, Stats } from "@/components/app/kit";
import { PageShell, Section, Split } from "@/components/app/page";
import { list } from "@/lib/data";
import { count, dueBy, dueIn, isoDay, monthName, plainMoney } from "@/lib/format";
import { workspace } from "@/lib/needs";
import { requireMember } from "@/lib/session";
import { must } from "@/lib/supabase/admin";
import { userDb } from "@/lib/supabase/server";

export const metadata = { title: "Money" };
type Month = { month: string; revenue: number; expenses: number };
export default async function Money() {
  const m = await requireMember("admin"), today = isoDay();
  const [{ unpaid, overdue, clients }, s, tools, paid] = await Promise.all([workspace(), userDb().then((db) => db.rpc("dashboard_stats", { aid: m.agencyId })).then((r) => must(r) as unknown as { revenue: number; outstanding: number; expenses: number; months: Month[] }), list("subscriptions", (q) => q.eq("active", true).gte("renewal_date", today).order("renewal_date")), list("invoices", (q) => q.eq("status", "Paid").gte("paid_at", `${today.slice(0, 7)}-01`), "id")]);
  const months = s.months.slice(-6), last = months.at(-2), left = s.revenue - s.expenses, by = (id: string | null) => clients.find((c) => c.id === id), month = monthName(today), diff = last ? s.expenses - last.expenses : 0, coming = unpaid.filter((i) => !overdue.includes(i));
  return (
    <PageShell title="Money" area="money" actions={<><NewButton entity="expenses" label="Add expense" variant="outline" goto="/expenses" /><InvoiceDialog /></>}>
      <div className="mb-9"><Stats><Stat label={`Received in ${month}`} value={plainMoney(s.revenue)} sub={`${count(paid.length, "invoice")} paid`} /><Stat label={`Spent in ${month}`} value={plainMoney(s.expenses)} sub={diff ? `${plainMoney(Math.abs(diff))} ${diff < 0 ? "less" : "more"} than ${monthName(last!.month)}` : null} />
        <Stat label="Left over" value={left < 0 ? `-${plainMoney(-left)}` : plainMoney(left)} sub={s.revenue > 0 && left > 0 ? `${Math.round((left / s.revenue) * 100)}% of what came in` : null} /><Stat label="Owed to you" value={plainMoney(s.outstanding)} sub={overdue.length ? `${count(overdue.length, "invoice")} late` : unpaid.length ? "Nothing late" : "Everyone paid"} /></Stats></div>
      <Split side={<>
        {overdue.map((i) => { const c = by(i.client_id); return <Panel key={i.id} className="p-4"><ClientName id={c?.id} name={c?.name ?? "No client"} color={c?.color} sub={`${plainMoney(i.amount_cents)}${i.due_on ? `, ${dueBy(i.due_on)}` : ""}`} size={32} /><div className="mt-4">{i.hosted_url ? <RemindButton variant="default" size="default" what="invoice" id={i.id} to={c?.email} label="Chase payment" /> : <Link href={`/invoices?open=${i.id}`} className="text-brand hover:underline">Open invoice</Link>}</div></Panel>; })}
        <Section title="Coming in">{coming.length ? <ul className="space-y-3">{coming.slice(0, 6).map((i) => <li key={i.id}><Link href={`/invoices?open=${i.id}`} className="font-medium hover:underline">{by(i.client_id)?.name ?? "No client"}, {plainMoney(i.amount_cents)}</Link><div className="text-[13px] text-faint">{i.due_on ? `Due ${dueBy(i.due_on)}` : "No due date"}</div></li>)}</ul> : <Empty>No open invoices.</Empty>}</Section>
        <Section title="Going out">{tools.length ? <ul className="space-y-3">{tools.slice(0, 6).map((t) => <li key={t.id}><Link href={`/subscriptions?open=${t.id}`} className="font-medium hover:underline">{String(t.name)}, {plainMoney(t.cost_cents as number)}</Link><div className="text-[13px] text-faint">{dueIn(String(t.renewal_date))}</div></li>)}</ul> : <Empty>No renewals coming up.</Empty>}</Section></>}>
        <Section title="In and out" action={<div className="flex gap-4 text-xs text-muted-foreground"><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-brand" />Received</span><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-input" />Spent</span></div>}><InOut data={months} /></Section>
      </Split>
    </PageShell>
  );
}
