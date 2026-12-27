import { markInvoicePaid, voidInvoice } from "@/app/actions/sales";
import { ActionButton, AutoRefresh, RemindButton } from "@/components/app/bits";
import { InvoiceDialog } from "@/components/app/client-actions";
import { Chips, PageShell } from "@/components/app/page";
import { RecordPanel } from "@/components/app/panel";
import { DataTable } from "@/components/app/table";
import { list, lookups, record, type Search } from "@/lib/data";
import { requireMember } from "@/lib/session";

export const metadata = { title: "Invoices" };
export default async function Invoices({ searchParams }: { searchParams: Search }) {
  await requireMember("admin");
  const { view = "active", open } = await searchParams;
  const [all, lk, row] = await Promise.all([list("invoices", (q) => q.order("issued_on", { ascending: false })), lookups("clients"), record("invoices", open)]);
  const rows = all.filter((r) => (view === "active" ? ["Preparing", "Sent", "Overdue"].includes(r.status as string) : view === "paid" ? r.status === "Paid" : true));
  return (
    <PageShell title="Money" area="money" current="/invoices" actions={<InvoiceDialog />}>
      <AutoRefresh active={rows.some((r) => r.status === "Preparing")} />
      <div className="mb-5"><Chips label="Show" current={view === "active" ? "/invoices" : `/invoices?view=${view}`} items={[{ href: "/invoices", label: "Open" }, { href: "/invoices?view=paid", label: "Paid" }, { href: "/invoices?view=all", label: "All" }]} /></div>
      <DataTable entity="invoices" rows={rows} columns={["name", "client_id", "issued_on", "due_on", "status", "hosted_url", "amount_cents"]} lookups={lk} sum={["amount_cents"]} empty={view === "active" ? "No open invoices. Everyone paid." : "No invoices here."} />
      {row && <RecordPanel entity="invoices" row={row} lookups={lk} top={["Preparing", "Sent", "Overdue"].includes(row.status as string) && <div className="flex flex-wrap gap-2 px-2">
        {row.status !== "Preparing" && <>{row.hosted_url ? <RemindButton variant="default" what="invoice" id={row.id} to={row.email as string} label="Send reminder" /> : null}<ActionButton action={markInvoicePaid.bind(null, row.id)} confirm="Use this for a bank transfer or cash. It starts the same automations as an online payment.">Mark as paid</ActionButton></>}
        <ActionButton variant="destructive" action={voidInvoice.bind(null, row.id)} confirm="The client will no longer be able to pay it.">Void invoice</ActionButton></div>} />}
    </PageShell>
  );
}
