import { NewButton } from "@/components/app/new-record";
import { Calendar, monthOf } from "@/components/app/calendar";
import { Stat, Stats } from "@/components/app/kit";
import { Chips, PageShell } from "@/components/app/page";
import { RecordPanel } from "@/components/app/panel";
import { DataTable } from "@/components/app/table";
import { list, lookups, record, type Search } from "@/lib/data";
import { count, lastMonths, monthName } from "@/lib/format";
import { clientColor } from "@/lib/look";

export const metadata = { title: "Results" };
const METRICS = ["reach", "impressions", "likes", "comments", "shares", "saves", "clicks"];
export default async function Results({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams, { view = "published", open, client } = sp, month = monthOf(sp.month);
  const [every, lk, row, clients] = await Promise.all([list("posts", (q) => q.order("publish_date", { ascending: false, nullsFirst: false })), lookups("clients"), record("posts", open), list("clients", (q) => q.eq("stage", "Closed - Active Client"), "id,posts_per_month")]);
  const at = (v: unknown, c?: unknown) => { const p = new URLSearchParams(); if (v !== "published") p.set("view", String(v)); if (c) p.set("client", String(c)); return `/posts${p.size ? `?${p}` : ""}`; };
  const rows = client ? every.filter((r) => r.client_id === client) : every, published = rows.filter((r) => r.status === "Published"), [prev, cur] = lastMonths(2), of = (mo: string) => published.filter((r) => String(r.publish_date).startsWith(mo)), sum = (l: typeof rows, ...k: string[]) => l.reduce((a, r) => a + k.reduce((b, x) => b + (r[x] as number), 0), 0);
  const than = (a: number, b: number) => (b ? `${monthName(prev)} was ${b.toLocaleString("en-US")}` : null), now = of(cur), before = of(prev), likes = ["likes", "comments", "shares", "saves"], reach = sum(now, "reach"), eng = sum(now, ...likes), promised = clients.filter((c) => !client || c.id === client).reduce((a, c) => a + ((c.posts_per_month as number) ?? 0), 0);
  const people = [...new Set(every.map((r) => r.client_id as string).filter(Boolean))].sort((a, b) => (lk.clients?.[a] ?? "").localeCompare(lk.clients?.[b] ?? ""));
  return (
    <PageShell title="Content" area="content" current="/posts" actions={<NewButton entity="posts" label="Add post" />}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><Chips label="Client" current={at(view, client)} items={[{ href: at(view), label: "All clients" }, ...people.map((c) => ({ href: at(view, c), label: lk.clients?.[c] ?? "Client", icon: <span aria-hidden className="size-2.5 rounded-[3px]" style={{ background: clientColor(lk.colors?.[c]) }} /> }))]} />
        <Chips label="Show" current={at(view, client)} items={[["published", "Published"], ["all", "All posts"], ["calendar", "Calendar"]].map(([k, l]) => ({ href: at(k, client), label: l }))} /></div>
      {view === "published" && <div className="mb-7"><Stats><Stat label={`Reach in ${monthName(cur)}`} value={reach.toLocaleString("en-US")} sub={than(reach, sum(before, "reach"))} /><Stat label="Impressions" value={sum(now, "impressions").toLocaleString("en-US")} sub={than(0, sum(before, "impressions"))} />
        <Stat label="Likes, comments, shares, saves" value={eng.toLocaleString("en-US")} sub={reach ? `${((eng / reach) * 100).toFixed(1)}% of people reached` : null} /><Stat label="Posts published" value={now.length} sub={promised ? `${count(promised, "post")} promised this month` : null} /></Stats></div>}
      {view === "calendar" ? <Calendar month={month} base={at("calendar", client)} items={rows.filter((r) => r.publish_date).map((r) => ({ id: r.id, date: String(r.publish_date), title: `${r.platform}: ${r.name}`, status: String(r.status), color: lk.colors?.[r.client_id as string] ?? 8, href: `${at("calendar", client)}&month=${month}&open=${r.id}` }))} />
        : view === "all" ? <DataTable entity="posts" rows={rows} columns={["name", "status", "platform", "client_id", "publish_date", "url"]} lookups={lk} empty="No posts yet." />
        : <DataTable entity="posts" rows={[...published].sort((a, b) => (b.reach as number) - (a.reach as number))} columns={["name", ...(client ? [] : ["client_id"]), "platform", "publish_date", ...METRICS]} lookups={lk} sum={METRICS} empty="Published posts and their numbers show up here." />}
      {row && <RecordPanel entity="posts" row={row} lookups={lk} />}
    </PageShell>
  );
}
