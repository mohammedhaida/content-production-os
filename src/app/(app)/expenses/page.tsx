import { Wallet } from "lucide-react";
import Link from "next/link";
import { NewButton } from "@/components/app/new-record";
import { Group, PageShell, Section } from "@/components/app/page";
import { RecordPanel } from "@/components/app/panel";
import { Blank, ClientName, Table } from "@/components/app/kit";
import { Receipt } from "@/components/app/uploads";
import { list, lookups, record, type Search } from "@/lib/data";
import { browserConfig, signedUrls } from "@/lib/files";
import { isoDay, monthName, plainMoney, shortDay } from "@/lib/format";
import { requireMember } from "@/lib/session";

export const metadata = { title: "Expenses" };
export default async function Expenses({ searchParams }: { searchParams: Search }) {
  const m = await requireMember("admin"), { open } = await searchParams;
  const [rows, lk, row] = await Promise.all([list("expenses", (q) => q.order("spent_on", { ascending: false })), lookups("clients"), record("expenses", open)]);
  const path = row?.receipt_path as string | null, url = path ? (await signedUrls([path]))[path] ?? null : null;
  return (
    <PageShell title="Money" area="money" current="/expenses" sub="What you spend, month by month" actions={<NewButton entity="expenses" label="Add expense" />}>
      {!rows.length && <Blank icon={Wallet} title="No expenses yet" action={<NewButton entity="expenses" label="Add your first expense" />}>Add what you spend to see what&apos;s left over each month.</Blank>}
      {[...Map.groupBy(rows, (r) => String(r.spent_on).slice(0, 7))].map(([month, l]) => (
        <Group count={l.length} key={month} title={monthName(month, month.startsWith(isoDay().slice(0, 4)) ? undefined : { month: "long", year: "numeric" })} note={`${plainMoney(l.reduce((a, r) => a + (r.amount_cents as number), 0))} in total`}>
          <Table bare label={`Expenses in ${monthName(month)}`} cols={[{ label: "Expense" }, { label: "Client", w: "w-[22%]", hide: true }, { label: "Date", w: "w-[14%]" }, { label: "Amount", right: true, w: "w-[14%]" }]} rows={l.map((r) => ({ key: r.id, cells: [<Link key="n" href={`/expenses?open=${r.id}`} scroll={false} className="font-medium underline-offset-4 hover:underline">{String(r.name)}</Link>, lk.clients?.[r.client_id as string] ? <ClientName key="c" name={lk.clients[r.client_id as string]} color={lk.colors?.[r.client_id as string]} quiet /> : "", <span key="d" className="whitespace-nowrap">{shortDay(r.spent_on as string)}</span>, <span key="a" className="text-foreground tabular-nums">{plainMoney(r.amount_cents as number)}</span>] }))} /></Group>))}
      {row && <RecordPanel entity="expenses" row={row} lookups={lk}><Section title="Receipt"><Receipt config={browserConfig()} agencyId={m.agencyId} expenseId={row.id} url={url} /></Section></RecordPanel>}
    </PageShell>
  );
}
