import { NewButton } from "@/components/app/new-record";
import { Calendar, MonthNav, monthOf } from "@/components/app/calendar";
import { PickBox } from "@/components/app/filters";
import { Platform } from "@/components/app/platforms";
import { Blank, Stat, Stats, Table } from "@/components/app/kit";
import { Chips, PageShell } from "@/components/app/page";
import { RecordPanel } from "@/components/app/panel";
import { DataTable } from "@/components/app/table";
import { clientOptions, PostName } from "@/components/app/thumb";
import { list, lookups, record, type Search } from "@/lib/data";
import { count, lastMonths, monthName, shortDay } from "@/lib/format";
import { posters } from "@/lib/media";
import { change } from "@/lib/say";

export const metadata = { title: "Results" };
export default async function Results({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams, { view = "published", open, client } = sp, month = monthOf(sp.month);
  const [every, lk, row] = await Promise.all([list("posts", (q) => q.order("publish_date", { ascending: false, nullsFirst: false })), lookups("clients"), record("posts", open)]);
  const at = (v: unknown, c?: unknown) => { const p = new URLSearchParams(); if (v !== "published") p.set("view", String(v)); if (c) p.set("client", String(c)); return `/posts${p.size ? `?${p}` : ""}`; }, here = at(view, client), see = (id: string) => `${here}${here.includes("?") ? "&" : "?"}open=${id}`;
  const rows = client ? every.filter((r) => r.client_id === client) : every, published = rows.filter((r) => r.status === "Published").sort((a, b) => (b.reach as number) - (a.reach as number)), [prev, cur] = lastMonths(2), of = (mo: string) => published.filter((r) => String(r.publish_date).startsWith(mo)), sum = (l: typeof rows, ...k: string[]) => l.reduce((a, r) => a + k.reduce((b, x) => b + ((r[x] as number) ?? 0), 0), 0);
  const than = (b: number) => (b ? `${monthName(prev)} was ${b.toLocaleString("en-US")}` : "Your first month of results"), now = of(cur), before = of(prev), reach = sum(now, "reach"), eng = sum(now, "likes", "comments", "shares", "saves"), two = (k: string) => [sum(now, k), sum(before, k)] as const, max = Math.max(1, ...published.map((r) => r.reach as number));
  const pics = view === "all" ? {} : await posters([...new Set((view === "calendar" ? rows : published).map((r) => r.content_id as string).filter(Boolean))]), n = (v: unknown) => <span className="text-foreground tabular-nums">{Number(v ?? 0).toLocaleString("en-US")}</span>;
  return (
    <PageShell title="Content" area="content" current="/posts" sub="How published posts are doing" actions={<NewButton entity="posts" label="Add result" />} tools={<><Chips label="Show" current={here} items={[["published", "Published"], ["all", "All posts"], ["calendar", "Calendar"]].map(([k, l]) => ({ href: at(k, client), label: l }))} /><PickBox name="client" label="Client" all="All clients" kind="client" options={clientOptions(every.map((r) => r.client_id), lk.clients, lk.colors)} />{view === "calendar" && <MonthNav month={month} base={at("calendar", client)} />}</>}>
      {view === "published" && <Stats><Stat label={`Reach in ${monthName(cur)}`} value={reach.toLocaleString("en-US")} change={change(...two("reach"))} sub={than(sum(before, "reach"))} /><Stat label="Impressions" value={two("impressions")[0].toLocaleString("en-US")} change={change(...two("impressions"))} sub={than(sum(before, "impressions"))} />
        <Stat label="Likes, comments, shares, saves" value={eng.toLocaleString("en-US")} sub={reach ? `${((eng / reach) * 100).toFixed(1)}% of people reached` : "Nothing yet"} /><Stat label="Published" value={count(now.length, "post")} sub={now.length ? `on ${count(new Set(now.map((r) => r.platform)).size, "platform")}` : "this month"} /></Stats>}
      {view === "calendar" ? <Calendar month={month} agenda="No posts this month." items={rows.filter((r) => r.publish_date).map((r) => ({ id: r.id, date: String(r.publish_date), title: String(r.name), status: String(r.status), note: String(r.platform), image: pics[r.content_id as string]?.image, color: lk.colors?.[r.client_id as string] ?? 8, href: `${at("calendar", client)}&month=${month}&open=${r.id}` }))} />
        : view === "all" ? <DataTable entity="posts" rows={rows} columns={["name", "status", "platform", "client_id", "publish_date", "url"]} lookups={lk} empty="No posts yet." />
        : published.length ? <Table label="Results" cols={[{ label: "Post" }, { label: "Platform" }, { label: "Date", hide: true }, { label: "Reach", w: "w-[30%]", hide: true }, { label: "", right: true }, { label: "Likes", right: true, hide: true }, { label: "Saves", right: true, hide: true }]}
          rows={published.map((r) => ({ key: r.id, cells: [<PostName key="p" href={see(r.id)} title={String(r.name)} color={lk.colors?.[r.client_id as string] ?? 8} image={pics[r.content_id as string]?.image} sub={lk.clients?.[r.client_id as string]} />, r.platform ? <Platform key="f" of={String(r.platform)} name /> : "", <span key="d" className="whitespace-nowrap">{shortDay(r.publish_date as string)}</span>, <span key="b" aria-hidden className="block h-1 rounded-full bg-brand" style={{ width: `${((r.reach as number) / max) * 100}%` }} />, <span key="r"><span className="sr-only">Reach </span>{n(r.reach)}</span>, n(r.likes), n(r.saves)] }))} />
        : <Blank>Published posts and their numbers show up here.</Blank>}
      {row && <RecordPanel entity="posts" row={row} lookups={lk} />}
    </PageShell>
  );
}
