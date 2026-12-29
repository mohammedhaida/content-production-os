import { Link2, Magnet } from "lucide-react";
import { CopyButton } from "@/components/app/bits";
import { NewButton } from "@/components/app/new-record";
import { Blank, ClientName, Meter, Table } from "@/components/app/kit";
import { Group, More, PageShell } from "@/components/app/page";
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
  const max = Math.max(...by.map((x) => x.money), 1), num = (n: number) => <span className="text-foreground tabular-nums">{n}</span>;
  return (
    <PageShell icon={Magnet} title="Lead gen" sub="Where your leads come from, and which places bring clients" actions={<NewButton entity="clients" defaults={{ owner_id: m.id }} label="Add lead" />}>
      <div className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 border-b px-4 py-2.5 sm:px-5"><Link2 aria-hidden className="size-4 shrink-0" /><h2 className="font-medium">Your booking page</h2><p className="min-w-0 flex-1 basis-60 text-muted-foreground">Everyone who books here becomes a lead, with their answers attached.</p>
        <span className="flex gap-2"><Button variant="ghost" asChild><a href={url} target="_blank" rel="noreferrer">View page</a></Button><CopyButton size="default" text={url} label="Copy link" /></span></div>
      <Group title="Where leads came from" count={by.length} note="Last 90 days">{by.length ? <Table label="Leads by source" cols={[{ label: "Source", w: "w-[15%]" }, { label: "New revenue a month" }, { label: "", right: true }, { label: "Leads", right: true }, { label: "Calls", right: true }, { label: "Clients won", right: true }]}
        rows={by.map((x) => ({ key: x.source, cells: [<span key="s" className="font-medium">{x.source}</span>, <Meter key="m" value={x.money} max={max} className="min-w-32" />, <span key="v" className="text-foreground tabular-nums">{plainMoney(x.money)}</span>, num(x.leads), num(x.calls), num(x.won)] }))} /> : <Blank>No leads in the last 90 days. Share your booking page to get the first one.</Blank>}</Group>
      {rows.length > 0 && <Group title="Newest leads" count={Math.min(8, rows.length)} action={<More href="/pipeline?view=active">See all</More>}><Table label="Newest leads" cols={[{ label: "Lead" }, { label: "What they need", hide: true }, { label: "Source" }, { label: "Arrived", right: true }]}
        rows={rows.slice(0, 8).map((r) => ({ key: r.id, cells: [<ClientName key="c" id={r.id} name={String(r.name)} color={r.color as number} />, <span key="n" className={r.challenge ? "line-clamp-1" : "text-faint"}>{String(r.challenge || "No answers yet")}</span>, String(r.source ?? ""), <span key="a" className="inline-block first-letter:uppercase">{ago(r.created_at as string)}</span>] }))} /></Group>}
    </PageShell>
  );
}
