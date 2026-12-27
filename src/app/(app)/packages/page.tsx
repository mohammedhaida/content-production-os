import Link from "next/link";
import { NewButton } from "@/components/app/new-record";
import { Avatar, Empty, Fact, Facts, Panel } from "@/components/app/kit";
import { PageShell } from "@/components/app/page";
import { RecordPanel } from "@/components/app/panel";
import { Button } from "@/components/ui/button";
import { list, record, type Search } from "@/lib/data";
import { plainMoney } from "@/lib/format";
import { requireMember } from "@/lib/session";

export const metadata = { title: "Packages" };
export default async function Packages({ searchParams }: { searchParams: Search }) {
  const m = await requireMember(), { open } = await searchParams;
  const [rows, clients, row] = await Promise.all([list("packages", (q) => q.order("monthly_retainer_cents")), list("clients", (q) => q.in("stage", ["Paid - Onboarding", "Closed - Active Client"]).order("name"), "id,name,color,package_id"), record("packages", open)]);
  return (
    <PageShell title="Packages" actions={m.isAdmin ? <NewButton entity="packages" label="New package" /> : null}>
      <p className="mb-5 text-muted-foreground">Pick a package on a lead, and the contract, invoice and content limits are filled in for you.</p>
      {!rows.length && <Empty>No packages yet.</Empty>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{rows.map((p) => { const used = clients.filter((c) => c.package_id === p.id); return <Panel key={p.id} className="flex flex-col">
        <h2 className="text-base font-semibold">{String(p.name)}</h2><p className="mb-1"><span className="text-4xl leading-[44px] font-semibold tracking-tight tabular-nums">{plainMoney(p.monthly_retainer_cents as number)}</span> <span className="text-faint">a month</span></p>{p.description ? <p className="text-muted-foreground">{String(p.description)}</p> : null}
        <div className="my-5"><Facts><Fact label="Posts">{`${p.posts_per_month} a month`}</Fact><Fact label="Platforms">{String(p.platforms_count)}</Fact><Fact label="Revisions">{`${p.max_revisions} per post`}</Fact></Facts></div>
        <p className="text-[13px] text-faint">Used by</p><div className="mt-2 mb-5 flex min-h-7 flex-wrap gap-1.5">{used.length ? used.map((c) => <Link key={c.id} href={`/clients/${c.id}`} title={String(c.name)} aria-label={String(c.name)}><Avatar name={String(c.name)} color={c.color as number} /></Link>) : <span className="text-muted-foreground">Nobody yet</span>}</div>
        {m.isAdmin && <div className="mt-auto"><Button variant="outline" asChild><Link href={`/packages?open=${p.id}`} scroll={false}>Edit package</Link></Button></div>}</Panel>; })}</div>
      {row && <RecordPanel entity="packages" row={row} lookups={{}} canDelete={m.isAdmin} />}
    </PageShell>
  );
}
