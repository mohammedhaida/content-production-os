import { Wallet } from "lucide-react";
import Link from "next/link";
import { markInvoicePaid, voidInvoice } from "@/app/actions/sales";
import { ActionButton, AutoRefresh, CopyButton, RemindButton } from "@/components/app/bits";
import { InvoiceDialog } from "@/components/app/client-actions";
import { Chips, Group, PageShell } from "@/components/app/page";
import { RecordPanel } from "@/components/app/panel";
import { Avatar, Blank, Table } from "@/components/app/kit";
import { Pill } from "@/components/app/tag";
import { Button } from "@/components/ui/button";
import { list, lookups, record, type Search } from "@/lib/data";
import { daysTo, invoiceNo, isoDay, monthName, plainMoney, shortDay } from "@/lib/format";
import { workspace } from "@/lib/needs";
import { sayInvoice } from "@/lib/say";
import { requireMember } from "@/lib/session";

export const metadata = { title: "Invoices" };
export default async function Invoices({ searchParams }: { searchParams: Search }) {
  await requireMember("admin");
  const { view = "all", open } = await searchParams, at = view === "all" ? "/invoices" : `/invoices?view=${view}`, see = (id: string) => `${at}${at.includes("?") ? "&" : "?"}open=${id}`;
  const [{ clients }, all, lk, row] = await Promise.all([workspace(), list("invoices", (q) => q.order("issued_on", { ascending: false })), lookups("clients"), record("invoices", open)]);
  const rows = all.filter((r) => (view === "active" ? ["Preparing", "Sent", "Overdue"].includes(r.status as string) : view === "paid" ? r.status === "Paid" : true));
  const open_ = rows.filter((r) => ["Preparing", "Sent", "Overdue"].includes(r.status as string)).sort((a, b) => String(a.due_on ?? "9").localeCompare(String(b.due_on ?? "9"))), year = isoDay().slice(0, 4), groups: [string, string, typeof rows][] = [...(open_.length ? [["Waiting for payment", "unpaid", open_] as [string, string, typeof rows]] : []), ...[...Map.groupBy(rows.filter((r) => r.status === "Paid"), (r) => String(r.paid_at ?? r.issued_on).slice(0, 7))].sort(([a], [b]) => b.localeCompare(a)).map(([mo, l]): [string, string, typeof rows] => [`Paid in ${monthName(mo, mo.startsWith(year) ? undefined : { month: "long", year: "numeric" })}`, "Paid", l])], gone = rows.filter((r) => !open_.includes(r) && r.status !== "Paid"); if (gone.length) groups.push(["Voided", "Declined", gone]);
  return (
    <PageShell title="Money" area="money" current="/invoices" sub="What clients owe you, and what they paid" actions={<InvoiceDialog />} tools={<Chips label="Show" current={at} items={[{ href: "/invoices", label: "All" }, { href: "/invoices?view=active", label: "Open" }, { href: "/invoices?view=paid", label: "Paid" }]} />}>
      <AutoRefresh active={rows.some((r) => r.status === "Preparing")} />
      {groups.map(([title, mark, l]) => <Group key={title} title={title} mark={mark} count={l.length} note={`${plainMoney(l.reduce((a, r) => a + (r.amount_cents as number), 0))} in total`}><Table bare label={title} cols={[{ label: "Client", w: "w-[26%]" }, { label: "Invoice", hide: true, w: "w-[16%]" }, { label: title.startsWith("Paid") ? "Paid on" : "Due", hide: true, w: "w-[12%]" }, { label: "Status", w: "w-[16%]" }, { label: "Amount", right: true, w: "w-[12%]" }, { label: "Action", right: true }]} rows={l.map((r) => { const name = lk.clients?.[r.client_id as string] ?? "No client", [text, tone] = sayInvoice(r), c = clients.find((x) => x.id === r.client_id), amount = plainMoney(r.amount_cents as number), due = r.due_on as string | null, soon = !!due && daysTo(due) <= 3;
        return { key: r.id, cells: [<Link key="c" href={see(r.id)} scroll={false} className="flex items-center gap-2.5 font-medium underline-offset-4 hover:underline"><Avatar name={name} color={lk.colors?.[r.client_id as string] ?? 8} size={20} />{name}</Link>, <span key="i" className="line-clamp-1">{invoiceNo(r.name)}</span>, <span key="d" className="whitespace-nowrap">{shortDay(r.status === "Paid" && r.paid_at ? String(r.paid_at).slice(0, 10) : due)}</span>, <Pill key="s" tone={tone}>{text}</Pill>, <span key="a" className="text-foreground tabular-nums">{amount}</span>,
          ["Sent", "Overdue"].includes(r.status as string) && r.hosted_url ? soon ? <RemindButton key="x" what="invoice" id={r.id} client={name} to={(r.email as string) || c?.email} name={c?.contact_name} amount={amount} due={shortDay(due)} label="Send reminder" /> : <CopyButton key="x" size="default" label="Copy pay link" text={String(r.hosted_url)} /> : <Button key="x" variant="ghost" asChild><Link href={see(r.id)} scroll={false} aria-label={`View ${r.name}`}>View</Link></Button>] }; })} /></Group>)}
      {!rows.length && <Blank icon={Wallet} title={view === "active" ? "No open invoices" : "No invoices here"}>{view === "active" ? "Everyone paid." : "The first one goes out by itself when a contract is signed."}</Blank>}
      {row && <RecordPanel entity="invoices" row={row} lookups={lk} top={["Preparing", "Sent", "Overdue"].includes(row.status as string) && <div className="flex flex-wrap gap-2 px-2">
        {row.status !== "Preparing" && <>{row.hosted_url ? <RemindButton variant="default" what="invoice" id={row.id} client={lk.clients?.[row.client_id as string]} to={row.email as string} amount={plainMoney(row.amount_cents as number)} due={shortDay(row.due_on as string)} label="Send reminder" /> : null}<ActionButton action={markInvoicePaid.bind(null, row.id)} confirm="Use this for a bank transfer or cash. It starts the same automations as an online payment.">Mark as paid</ActionButton></>}
        <ActionButton variant="destructive" action={voidInvoice.bind(null, row.id)} confirm="The client will no longer be able to pay it.">Void invoice</ActionButton></div>} />}
    </PageShell>
  );
}
