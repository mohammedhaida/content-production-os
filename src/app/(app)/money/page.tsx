import Link from "next/link";
import { NewButton } from "@/components/app/new-record";
import { InOut } from "@/components/app/charts";
import { InvoiceDialog } from "@/components/app/client-actions";
import { Avatar, Empty, Stat, Stats } from "@/components/app/kit";
import { PageShell, Section } from "@/components/app/page";
import { list } from "@/lib/data";
import { count, dueBy, isoDay, monthName, plainMoney, shortDay } from "@/lib/format";
import { workspace } from "@/lib/needs";
import { change } from "@/lib/say";
import { requireMember } from "@/lib/session";
import { must } from "@/lib/supabase/admin";
import { userDb } from "@/lib/supabase/server";

export const metadata = { title: "Money" };
type Month = { month: string; revenue: number; expenses: number };
const Line = ({ href, name, sub, amount, late, color }: { color?: number; href: string; name: string; sub: string; amount: number; late?: boolean }) => <li><Link href={href} className="group flex items-center gap-2.5">{color != null && <Avatar name={name} color={color} size={24} />}<span className="min-w-0 flex-1"><span className="block truncate font-medium group-hover:underline">{name}</span><span className={`block text-[13px] leading-[18px] ${late ? "text-bad" : "text-faint"}`}>{sub}</span></span><span className="tabular-nums">{plainMoney(amount)}</span></Link></li>;
export default async function Money() {
  const m = await requireMember("admin"), today = isoDay();
  const [{ unpaid, overdue, clients }, s, tools, paid] = await Promise.all([workspace(), userDb().then((db) => db.rpc("dashboard_stats", { aid: m.agencyId })).then((r) => must(r) as unknown as { revenue: number; outstanding: number; expenses: number; months: Month[] }), list("subscriptions", (q) => q.eq("active", true).gte("renewal_date", today).order("renewal_date")), list("invoices", (q) => q.eq("status", "Paid").gte("paid_at", `${today.slice(0, 7)}-01`), "id")]);
  const months = s.months.slice(-6), last = months.at(-2), left = s.revenue - s.expenses, by = (id: string | null) => clients.find((c) => c.id === id), month = monthName(today), diff = last ? s.expenses - last.expenses : 0, going = tools.slice(0, 6), sum = (l: { id: string }[], k: string) => l.reduce((a, r) => a + ((r as unknown as Record<string, number>)[k] ?? 0), 0);
  return (
    <PageShell title="Money" sub="What came in, what went out and what's still owed" area="money" side={<>
        <Section title="Coming in" note={unpaid.length ? plainMoney(sum(unpaid, "amount_cents")) : null}>{unpaid.length ? <ul className="space-y-3">{unpaid.slice(0, 8).map((i) => <Line key={i.id} href={`/invoices?open=${i.id}`} color={by(i.client_id)?.color ?? 8} name={by(i.client_id)?.name ?? "No client"} late={overdue.includes(i)} sub={i.due_on ? (overdue.includes(i) ? `Late, was due ${shortDay(i.due_on)}` : `Due ${dueBy(i.due_on)}`) : "No due date"} amount={i.amount_cents} />)}</ul> : <Empty>No open invoices.</Empty>}</Section>
        <Section title="Going out" note={going.length ? plainMoney(sum(going, "cost_cents")) : null}>{going.length ? <ul className="space-y-3">{going.map((t) => <Line key={t.id} href={`/subscriptions?open=${t.id}`} name={String(t.name)} sub={shortDay(String(t.renewal_date))} amount={t.cost_cents as number} />)}</ul> : <Empty>No renewals coming up.</Empty>}</Section></>} actions={<><span className="max-sm:hidden"><NewButton entity="expenses" label="Add expense" variant="outline" goto="/expenses" /></span><InvoiceDialog /></>}>
      <Stats><Stat label={`Received in ${month}`} value={plainMoney(s.revenue)} change={change(s.revenue, last?.revenue ?? 0)} sub={`${count(paid.length, "invoice")} paid`} /><Stat label={`Spent in ${month}`} value={plainMoney(s.expenses)} change={diff ? { text: `${diff > 0 ? "+" : "-"}${plainMoney(Math.abs(diff))}`, good: diff < 0 } : null} sub={diff ? `${plainMoney(Math.abs(diff))} ${diff < 0 ? "less" : "more"} than ${monthName(last!.month)}` : "Same as last month"} />
        <Stat label="Left over" value={left < 0 ? `-${plainMoney(-left)}` : plainMoney(left)} sub={s.revenue > 0 && left > 0 ? `${Math.round((left / s.revenue) * 100)}% of what came in` : "so far this month"} /><Stat label="Owed to you" value={plainMoney(s.outstanding)} sub={unpaid.length ? `${count(unpaid.length, "invoice")}, ${overdue.length ? `${overdue.length} late` : "nothing late"}` : "Everyone paid"} /></Stats>

        <div className="px-4 py-5 sm:px-5"><Section title="In and out" action={<div className="flex gap-3 text-[13px] text-muted-foreground"><span className="flex items-center gap-1.5"><span className="size-2 rounded-[2px] bg-brand" />Received</span><span className="flex items-center gap-1.5"><span className="size-2 rounded-[2px] bg-faint/50" />Spent</span></div>}><InOut data={months.slice(Math.min(4, Math.max(0, months.findIndex((x) => x.revenue || x.expenses))))} /></Section></div>
    </PageShell>
  );
}
