import Link from "next/link";
import { redirect } from "next/navigation";
import { NewButton } from "@/components/app/new-record";
import { Board } from "@/components/app/board";
import { Calendar, monthOf } from "@/components/app/calendar";
import { covers } from "@/components/app/client-page";
import { Avatar, Person } from "@/components/app/kit";
import { Chips, PageShell, Section } from "@/components/app/page";
import { DataTable } from "@/components/app/table";
import { list, lookups, type Search } from "@/lib/data";
import { CONTENT_STATUSES } from "@/lib/entities";
import { shortDay } from "@/lib/format";
import { clientColor, label } from "@/lib/look";
import { requireMember } from "@/lib/session";

export const metadata = { title: "Content" };
const LIST = [["active", "In progress"], ["team", "By person"], ["published", "Published"], ["declined", "Declined"], ["all", "All"]];
export default async function Content({ searchParams }: { searchParams: Search }) {
  const m = await requireMember(), sp = await searchParams, { view = "board", open, client } = sp, month = monthOf(sp.month);
  if (open) redirect(`/content/${open}`);
  const [every, lk] = await Promise.all([list("content_items", (q) => q.order("publish_date", { nullsFirst: false })), lookups("clients", "members")]);
  const rows = client ? every.filter((r) => r.client_id === client) : every, active = rows.filter((r) => !["Published", "Declined"].includes(r.status as string)), at = (v: unknown, c?: unknown) => { const p = new URLSearchParams(); if (v !== "board") p.set("view", String(v)); if (c) p.set("client", String(c)); return `/content${p.size ? `?${p}` : ""}`; };
  const cols = ["title", "status", "client_id", "assignee_id", "platforms", "format", "publish_date"], listed = LIST.some(([k]) => k === view), shown = view === "published" ? rows.filter((r) => r.status === "Published").reverse() : view === "declined" ? rows.filter((r) => r.status === "Declined") : view === "all" ? rows : active;
  const people = [...new Set(every.map((r) => r.client_id as string).filter(Boolean))].sort((a, b) => (lk.clients?.[a] ?? "").localeCompare(lk.clients?.[b] ?? ""));
  const chips = <Chips label="Client" current={at(view, client)} items={[{ href: at(view), label: "All clients" }, ...people.map((c) => ({ href: at(view, c), label: lk.clients?.[c] ?? "Client", icon: <span aria-hidden className="size-2.5 rounded-[3px]" style={{ background: clientColor(lk.colors?.[c]) }} /> }))]} />;
  const visible = ["Revisions", "Ready for Client Review", "Client Approved", "Scheduled"], pics = view === "board" ? await covers(active.filter((r) => visible.includes(r.status as string)).map((r) => r.id)) : {};
  return (
    <PageShell title="Content" area="content" current={view === "calendar" ? "/content?view=calendar" : listed ? "/content?view=active" : "/content"} actions={<><NewButton entity="content" defaults={{ ...(client ? { client_id: client } : {}) }} label="New idea" variant="outline" /><NewButton entity="content" defaults={{ status: "In Production", assignee_id: m.id, ...(client ? { client_id: client } : {}) }} label="New post" /></>}>
      {view === "calendar" ? <Calendar month={month} base={at("calendar", client)} side={chips} items={rows.filter((r) => r.publish_date && r.status !== "Declined").map((r) => ({ id: r.id, date: String(r.publish_date), title: String(r.title), status: String(r.status), color: lk.colors?.[r.client_id as string] ?? 8, href: `/content/${r.id}` }))} />
        : <div className="space-y-5"><div className="flex flex-wrap items-center justify-between gap-3">{chips}{listed && <Chips label="Show" current={at(view, client)} items={LIST.map(([k, l]) => ({ href: at(k, client), label: l }))} />}</div>
          {!listed ? <Board entity="content" group="status" columns={CONTENT_STATUSES.slice(0, 6).map((s) => ({ key: s, label: s === "Idea" ? "Ideas" : label(s) }))} items={active.map((r) => { const name = lk.clients?.[r.client_id as string], who = lk.members?.[r.assignee_id as string], color = lk.colors?.[r.client_id as string] ?? 8;
            return { id: r.id, name: String(r.title), value: String(r.status), node: <Link href={`/content/${r.id}`} draggable={false} className="block">{visible.includes(r.status as string) && (pics[r.id]
              // eslint-disable-next-line @next/next/no-img-element -- short-lived signed link
              ? <img src={pics[r.id]} alt="" draggable={false} className="h-14 w-full object-cover" /> : <span className="block h-14" style={{ background: clientColor(color) }} />)}<span className="block p-3"><span className="line-clamp-3 font-medium [overflow-wrap:anywhere]">{String(r.title)}</span><span className="mt-2 flex items-center gap-2 text-[13px] text-faint">{name && <Avatar name={name} color={color} size={20} />}<span className="min-w-0 flex-1 truncate">{[r.format && label(String(r.format)), r.publish_date && shortDay(String(r.publish_date))].filter(Boolean).join(", ")}</span>{who && <Person name={who} size={22} />}</span></span></Link> }; })} />
          : view === "team" ? <div className="space-y-9">{[...Map.groupBy(active, (r) => (r.assignee_id as string) ?? "")].sort((a, b) => (a[0] ? 0 : 1) - (b[0] ? 0 : 1)).map(([k, l]) => <Section key={k} title={lk.members?.[k] ?? "Not assigned"}><DataTable entity="content" rows={l} columns={cols.filter((c) => c !== "assignee_id")} lookups={lk} /></Section>)}</div>
          : <DataTable entity="content" rows={shown} columns={cols} lookups={lk} empty="No posts here." />}</div>}
    </PageShell>
  );
}
