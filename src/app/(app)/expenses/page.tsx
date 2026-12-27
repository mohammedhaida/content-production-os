import { NewButton } from "@/components/app/new-record";
import { PageShell, Section } from "@/components/app/page";
import { RecordPanel } from "@/components/app/panel";
import { DataTable } from "@/components/app/table";
import { Receipt } from "@/components/app/uploads";
import { list, lookups, record, type Search } from "@/lib/data";
import { browserConfig, signedUrls } from "@/lib/files";
import { requireMember } from "@/lib/session";

export const metadata = { title: "Expenses" };
export default async function Expenses({ searchParams }: { searchParams: Search }) {
  const m = await requireMember("admin"), { open } = await searchParams;
  const [rows, lk, row] = await Promise.all([list("expenses", (q) => q.order("spent_on", { ascending: false })), lookups("clients"), record("expenses", open)]);
  const path = row?.receipt_path as string | null, url = path ? (await signedUrls([path]))[path] ?? null : null;
  return (
    <PageShell title="Money" area="money" current="/expenses" actions={<NewButton entity="expenses" label="Add expense" />}>
      {!rows.length && <p className="py-3 text-muted-foreground">No expenses yet.</p>}
      <div className="space-y-8">{[...Map.groupBy(rows, (r) => String(r.spent_on).slice(0, 7))].map(([month, list]) => (
        <Section key={month} title={new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}>
          <DataTable entity="expenses" rows={list} columns={["name", "spent_on", "client_id", "amount_cents"]} lookups={lk} sum={["amount_cents"]} /></Section>))}</div>
      {row && <RecordPanel entity="expenses" row={row} lookups={lk}><Section title="Receipt"><Receipt config={browserConfig()} agencyId={m.agencyId} expenseId={row.id} url={url} /></Section></RecordPanel>}
    </PageShell>
  );
}
