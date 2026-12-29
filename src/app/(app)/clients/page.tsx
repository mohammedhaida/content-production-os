import { redirect } from "next/navigation";
import { NewButton } from "@/components/app/new-record";
import { Blank, ClientName, Meter, Person, Stat, Stats, Table } from "@/components/app/kit";
import { PageShell } from "@/components/app/page";
import { Pill } from "@/components/app/tag";
import { list, lookups, type Search } from "@/lib/data";
import { count, isoDay, plainMoney } from "@/lib/format";
import type { Tone } from "@/lib/look";
import { requireMember } from "@/lib/session";

export const metadata = { title: "Clients" };
const ACTIVE = "Closed - Active Client", NEW = "Paid - Onboarding";
export default async function Clients({ searchParams }: { searchParams: Search }) {
  const { view, open } = await searchParams;
  if (open) redirect(`/clients/${open}`);
  const stage = view === "inactive" ? "Inactive" : view === "onboarding" ? NEW : ACTIVE, month = isoDay().slice(0, 7);
  const [m, all, lk, content] = await Promise.all([requireMember(), list("clients", (q) => q.in("stage", [ACTIVE, NEW, "Inactive", "Contract Signed", "Invoice Sent"]).order("name")), lookups("packages", "members"), list("content_items", undefined, "id,client_id,status,publish_date")]);
  const rows = all.filter((c) => c.stage === stage), active = all.filter((c) => c.stage === ACTIVE), coming = all.filter((c) => [NEW, "Contract Signed", "Invoice Sent"].includes(c.stage as string)).length, num = (l: typeof all, k: string) => l.reduce((a, r) => a + ((r[k] as number) ?? 0), 0);
  const out = (id?: string) => content.filter((x) => (id ? x.client_id === id : active.some((c) => c.id === x.client_id)) && x.status === "Published" && String(x.publish_date).startsWith(month)).length;
  const now = (c: (typeof all)[number]): [string, Tone] => { if (stage === "Inactive") return ["Past client", "neutral"]; if (stage === NEW) return c.onboarding_filled_at ? ["Form filled in", "good"] : ["No form yet", "warn"]; const n = (s: string) => content.filter((x) => x.client_id === c.id && x.status === s).length, r = n("Revisions"), w = n("Ready for Client Review"); return r ? [`${count(r, "change")} asked`, "warn"] : w ? [`${count(w, "post")} to approve`, "warn"] : ["All on track", "good"]; };
  return (
    <PageShell area="clients" current={stage === ACTIVE ? "/clients" : `/clients?view=${view}`} title="Clients" sub="Everyone you work with, and how each one is doing" actions={<NewButton entity="clients" defaults={{ owner_id: m.id }} label="Add client" />}>
      <Stats three><Stat label="Active clients" value={active.length} sub={coming ? `plus ${coming} on the way` : "nobody on the way"} /><Stat label="Every month" value={plainMoney(num(active, "monthly_retainer_cents"))} sub="from active clients" /><Stat label="Posts this month" value={`${out()} of ${num(active, "posts_per_month")}`} sub="published so far" /></Stats>
      {rows.length ? <Table label="Clients" cols={[{ label: "Client" }, { label: "Now" }, { label: "Posts this month", hide: true }, { label: "Contact", hide: true }, { label: "Owner", hide: true }, { label: "Monthly", right: true }]} rows={rows.map((c) => { const max = (c.posts_per_month as number) ?? 0, n = out(c.id), owner = lk.members?.[c.owner_id as string], [text, tone] = now(c);
        return { key: c.id, cells: [<ClientName key="n" id={c.id} name={String(c.name)} color={c.color as number} size={20} tail={lk.packages?.[c.package_id as string]} />, <Pill key="w" tone={tone}>{text}</Pill>, <span key="p" className="flex items-center gap-2.5 tabular-nums"><Meter value={n} max={max} className="w-[90px]" />{n} of {max}</span>, String(c.contact_name ?? ""), owner ? <Person key="o" name={owner} /> : "", <span key="m" className="text-foreground tabular-nums">{plainMoney(c.monthly_retainer_cents as number)}</span>] }; })} />
        : <Blank>Nobody here. Leads become clients when they pay their first invoice.</Blank>}
    </PageShell>
  );
}
