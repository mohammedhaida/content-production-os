import { Wallet } from "lucide-react";
import Link from "next/link";
import { NewButton } from "@/components/app/new-record";
import { PageShell } from "@/components/app/page";
import { RecordPanel } from "@/components/app/panel";
import { list, record, type Search } from "@/lib/data";
import { count, isoDay, plainMoney, shortDay } from "@/lib/format";
import { Blank, Stat, Stats, Table } from "@/components/app/kit";
import { Pill } from "@/components/app/tag";
import { requireMember } from "@/lib/session";

export const metadata = { title: "Subscriptions" };
export default async function Subscriptions({ searchParams }: { searchParams: Search }) {
  await requireMember("admin");
  const { open } = await searchParams;
  const [rows, row] = await Promise.all([list("subscriptions", (q) => q.order("active", { ascending: false }).order("renewal_date", { nullsFirst: false })), record("subscriptions", open)]);
  const active = rows.filter((r) => r.active), next = active.filter((r) => r.renewal_date && String(r.renewal_date) >= isoDay()).sort((a, b) => String(a.renewal_date).localeCompare(String(b.renewal_date)))[0], yearly = active.reduce((a, r) => a + ((r.cost_cents as number) * (r.billing === "years" ? 1 : 12)) / (r.billing_interval as number), 0);
  return (
    <PageShell title="Money" area="money" current="/subscriptions" sub="The tools you pay for" actions={<NewButton entity="subscriptions" label="Add subscription" />}>
      <Stats three><Stat label="Every month" value={plainMoney(Math.round(yearly / 1200) * 100)} sub={count(active.length, "tool")} /><Stat label="Every year" value={plainMoney(Math.round(yearly / 100) * 100)} sub="at today's prices" /><Stat label="Next to renew" value={next ? String(next.name) : "Nothing"} sub={next ? `${shortDay(next.renewal_date as string)}, ${plainMoney(next.cost_cents as number)}` : "No renewal dates yet"} /></Stats>
      {rows.length ? <Table label="Subscriptions" cols={[{ label: "Tool" }, { label: "Renews" }, { label: "Billed", hide: true }, { label: "Status" }, { label: "Cost", right: true }]} rows={rows.map((r) => { const n = r.billing_interval as number, y = r.billing === "years"; return { key: r.id, cells: [<Link key="n" href={`/subscriptions?open=${r.id}`} scroll={false} className="font-medium underline-offset-4 hover:underline">{String(r.name)}</Link>, shortDay(r.renewal_date as string) || "No date", n > 1 ? `Every ${n} ${y ? "years" : "months"}` : y ? "Yearly" : "Monthly", <Pill key="s" tone={r.active ? "good" : "neutral"}>{r.active ? "Active" : "Stopped"}</Pill>, <span key="c" className="text-foreground tabular-nums">{plainMoney(r.cost_cents as number)}</span>] }; })} /> : <Blank icon={Wallet} title="No subscriptions yet" action={<NewButton entity="subscriptions" label="Add your first subscription" />}>Add the tools you pay for, and see when each one renews.</Blank>}
      {row && <RecordPanel entity="subscriptions" row={row} lookups={{}} />}
    </PageShell>
  );
}
