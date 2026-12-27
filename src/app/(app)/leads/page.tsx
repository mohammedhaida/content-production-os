import Link from "next/link";
import { CopyButton } from "@/components/app/bits";
import { NewButton } from "@/components/app/new-record";
import { ClientName, Empty, Meter, Panel, Table } from "@/components/app/kit";
import { PageShell, Section } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { list } from "@/lib/data";
import { env } from "@/lib/env";
import { addDays, ago, plainMoney } from "@/lib/format";
import { requireMember } from "@/lib/session";

export const metadata = { title: "Lead gen" };
export default async function Leads() {
  const m = await requireMember(), url = `${env.appUrl}/book/${m.agency.slug}`;
  const rows = await list("clients", (q) => q.gte("created_at", addDays(-90)).order("created_at", { ascending: false }));
  const by = [...Map.groupBy(rows, (r) => (r.source as string) || "Not known")].map(([source, l]) => { const won = l.filter((r) => r.invoice_paid_at); return { source, leads: l.length, calls: l.filter((r) => r.first_meeting_at).length, won: won.length, money: won.reduce((a, r) => a + ((r.monthly_retainer_cents as number) ?? 0), 0) }; }).sort((a, b) => b.money - a.money || b.leads - a.leads);
  const max = Math.max(...by.map((x) => x.money), 1);
  return (
    <PageShell title="Lead gen" actions={<NewButton entity="clients" defaults={{ owner_id: m.id }} label="Add lead" />}>
      <div className="space-y-9">
        <Panel className="flex flex-wrap items-center justify-between gap-4"><div className="min-w-0"><h2 className="text-base font-semibold">Your booking page</h2><p className="text-muted-foreground">Anyone who books here becomes a lead with their answers and a meeting attached.</p><p className="mt-1 truncate text-brand">{url.replace(/^https?:\/\//, "")}</p></div>
          <div className="flex flex-wrap gap-2.5"><CopyButton size="default" text={url} label="Copy link" />{m.isAdmin && <Button variant="outline" asChild><Link href="/settings">Change address</Link></Button>}<Button asChild><a href={url} target="_blank" rel="noreferrer">View page</a></Button></div></Panel>
        <Section title="Where leads came from, last 90 days">{by.length ? <Table label="Leads by source" cols={[{ label: "Source", w: "w-40" }, { label: "New revenue a month" }, { label: "", right: true }, { label: "Leads", right: true }, { label: "Calls", right: true }, { label: "Clients won", right: true }]}
          rows={by.map((x) => ({ key: x.source, cells: [<span key="s" className="font-medium">{x.source}</span>, <Meter key="m" value={x.money} max={max} className="min-w-32" />, <span key="v" className={x.money ? "font-medium text-foreground" : ""}>{plainMoney(x.money)}</span>, x.leads, x.calls, x.won] }))} /> : <Empty>No leads in the last 90 days. Share your booking page to get the first one.</Empty>}</Section>
        {rows.length > 0 && <Section title="Newest leads"><Table label="Newest leads" cols={[{ label: "Lead" }, { label: "What they need", hide: true }, { label: "Source" }, { label: "Arrived", right: true }]}
          rows={rows.slice(0, 8).map((r) => ({ key: r.id, cells: [<ClientName key="c" id={r.id} name={String(r.name)} color={r.color as number} />, <span key="n" className="line-clamp-2">{String(r.challenge ?? "")}</span>, String(r.source ?? ""), <span key="a" className="inline-block first-letter:uppercase">{ago(r.created_at as string)}</span>] }))} /></Section>}
      </div>
    </PageShell>
  );
}
