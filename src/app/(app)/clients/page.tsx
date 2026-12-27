import { redirect } from "next/navigation";
import { NewButton } from "@/components/app/new-record";
import { ClientName, Empty, Meter, Person, Stat, Table } from "@/components/app/kit";
import { PageShell } from "@/components/app/page";
import { Tag } from "@/components/app/tag";
import { list, lookups, type Search } from "@/lib/data";
import { count, isoDay, plainMoney } from "@/lib/format";
import { requireMember } from "@/lib/session";

export const metadata = { title: "Clients" };
export default async function Clients({ searchParams }: { searchParams: Search }) {
  const { view, open } = await searchParams;
  if (open) redirect(`/clients/${open}`);
  const stage = view === "inactive" ? "Inactive" : view === "onboarding" ? "Paid - Onboarding" : "Closed - Active Client", month = isoDay().slice(0, 7);
  const [m, rows, lk, content] = await Promise.all([requireMember(), list("clients", (q) => q.eq("stage", stage).order("name")), lookups("packages", "members"), list("content_items", undefined, "id,client_id,status,publish_date")]);
  const now = (id: string) => { const l = content.filter((c) => c.client_id === id), n = (s: string) => l.filter((c) => c.status === s).length; return n("Revisions") ? <Tag tone="bad">{count(n("Revisions"), "change", "changes") + " asked"}</Tag> : n("Ready for Client Review") ? <Tag tone="warn">{`${count(n("Ready for Client Review"), "post")} to approve`}</Tag> : n("In Production") ? <Tag>{`${n("In Production")} in production`}</Tag> : <Tag tone="good">All on track</Tag>; };
  return (
    <PageShell title="Clients" area="clients" current={view === "onboarding" || view === "inactive" ? `/clients?view=${view}` : "/clients"} actions={<NewButton entity="clients" defaults={{ owner_id: m.id }} label="Add client" />}>
      {rows.length ? <Table label="Clients" cols={[{ label: "Client" }, { label: "Now" }, { label: "Posts this month", hide: true }, { label: "Monthly", right: true }, { label: "Contact", hide: true }, { label: "Owner", right: true }]} rows={rows.map((c) => { const max = (c.posts_per_month as number) ?? 0, n = content.filter((x) => x.client_id === c.id && ["Scheduled", "Published"].includes(x.status as string) && String(x.publish_date).startsWith(month)).length, owner = lk.members?.[c.owner_id as string];
        return { key: c.id, cells: [<ClientName key="n" id={c.id} name={String(c.name)} color={c.color as number} sub={lk.packages?.[c.package_id as string]} />, <span key="w">{stage === "Closed - Active Client" ? now(c.id) : stage === "Inactive" ? <Tag>Inactive</Tag> : <Tag tone={c.onboarding_filled_at ? "good" : "warn"}>{c.onboarding_filled_at ? "Form filled in" : "Waiting for the form"}</Tag>}</span>, <span key="p" className="flex items-center gap-3"><Meter value={n} max={max} className="w-28" />{n} of {max}</span>, <span key="m" className="font-medium text-foreground tabular-nums">{plainMoney(c.monthly_retainer_cents as number)}</span>, String(c.contact_name ?? ""), owner ? <Person key="o" name={owner} /> : ""] }; })} />
        : <Empty>Nobody here. Leads become clients when they pay their first invoice.</Empty>}
      {rows.length > 0 && <div className="mt-7 flex gap-12"><Stat label={stage === "Inactive" ? "Past clients" : stage === "Paid - Onboarding" ? "Onboarding" : "Active clients"} value={rows.length} /><Stat label="Monthly revenue" value={plainMoney(rows.reduce((a, r) => a + ((r.monthly_retainer_cents as number) ?? 0), 0))} /></div>}
    </PageShell>
  );
}
