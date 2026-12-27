import { NewButton } from "@/components/app/new-record";
import { PageShell } from "@/components/app/page";
import { RecordPanel } from "@/components/app/panel";
import { DataTable } from "@/components/app/table";
import { list, record, type Search } from "@/lib/data";
import { plainMoney } from "@/lib/format";
import { Stat } from "@/components/app/kit";
import { requireMember } from "@/lib/session";

export const metadata = { title: "Subscriptions" };
export default async function Subscriptions({ searchParams }: { searchParams: Search }) {
  await requireMember("admin");
  const { open } = await searchParams;
  const [rows, row] = await Promise.all([list("subscriptions", (q) => q.order("name")), record("subscriptions", open)]);
  const yearly = rows.filter((r) => r.active).reduce((a, r) => a + ((r.cost_cents as number) * (r.billing === "years" ? 1 : 12)) / (r.billing_interval as number), 0);
  return (
    <PageShell title="Money" area="money" current="/subscriptions" actions={<NewButton entity="subscriptions" label="Add subscription" />}>
      <div className="mb-7 flex gap-14"><Stat label="Active tools, a month" value={plainMoney(Math.round(yearly / 1200) * 100)} /><Stat label="A year" value={plainMoney(Math.round(yearly / 100) * 100)} /></div>
      <DataTable entity="subscriptions" rows={rows} columns={["name", "active", "cost_cents", "billing", "billing_interval", "renewal_date"]} lookups={{}} />
      {row && <RecordPanel entity="subscriptions" row={row} lookups={{}} />}
    </PageShell>
  );
}
