import { Clapperboard } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { NewButton } from "@/components/app/new-record";
import { Board } from "@/components/app/board";
import { Calendar, inView, MonthNav, monthOf } from "@/components/app/calendar";
import { PickBox } from "@/components/app/filters";
import { Mark } from "@/components/app/mark";
import { Platforms } from "@/components/app/platforms";
import { Avatar, Blank, Cover, Lines, Person, Thumb } from "@/components/app/kit";
import { Chips, PageShell, Section } from "@/components/app/page";
import { Tag } from "@/components/app/tag";
import { clientOptions } from "@/components/app/thumb";
import { list, lookups, type Search } from "@/lib/data";
import type { Rec } from "@/components/app/field";
import { count, daysTo, shortDay } from "@/lib/format";
import { label } from "@/lib/look";
import { posters } from "@/lib/media";
import { requireMember } from "@/lib/session";
import { admin, must } from "@/lib/supabase/admin";

export const metadata = { title: "Content" };
const LIST = [["active", "In progress"], ["team", "By person"], ["published", "Published"], ["declined", "Declined"], ["all", "All"]];
const COLS = [["Idea", "Ideas"], ["In Production", "Being made"], ["Revisions", "Changes asked"], ["Ready for Client Review", "With client"], ["Client Approved", "Approved"], ["Scheduled", "Scheduled"]] as const, SHOW = 8;
const ORDER = ["Revisions", "Ready for Client Review", "Client Approved", "Scheduled", "In Production", "Idea", "Published", "Declined"];
export default async function Content({ searchParams }: { searchParams: Search }) {
  const m = await requireMember(), sp = await searchParams, { view = "board", open, client } = sp, month = monthOf(sp.month);
  if (open) redirect(`/content/${open}`);
  const [every, lk] = await Promise.all([list("content_items", (q) => q.order("publish_date", { nullsFirst: false })), lookups("clients", "members")]);
  const rows = client ? every.filter((r) => r.client_id === client) : every, active = rows.filter((r) => !["Published", "Declined"].includes(r.status as string)), at = (v: unknown, c?: unknown) => { const p = new URLSearchParams(); if (v !== "board") p.set("view", String(v)); if (c) p.set("client", String(c)); return `/content${p.size ? `?${p}` : ""}`; };
  const listed = LIST.some(([k]) => k === view), cal = view === "calendar", of = (s: string) => active.filter((r) => r.status === s), shown = view === "published" ? rows.filter((r) => r.status === "Published").reverse() : view === "declined" ? rows.filter((r) => r.status === "Declined") : view === "all" ? rows : active;
  const onBoard = COLS.flatMap(([k]) => of(k).slice(0, SHOW)), dated = rows.filter((r) => r.publish_date && r.status !== "Declined"), with_ = of("Ready for Client Review").map((r) => r.id);
  const [pics, sent] = await Promise.all([posters((cal ? dated.filter((r) => inView(month, String(r.publish_date))) : listed ? shown.slice(0, 300) : onBoard).map((r) => r.id)),
    !cal && with_.length ? admin().from("events").select("entity_id,created_at").eq("agency_id", m.agencyId).eq("type", "content.ready_for_review").in("entity_id", with_.slice(0, 100)).order("created_at", { ascending: false }).then(must) : []]);
  const color = (r: Rec) => lk.colors?.[r.client_id as string] ?? 8, named = (r: Rec) => lk.clients?.[r.client_id as string], maker = (r: Rec) => lk.members?.[r.assignee_id as string], start = client ? { client_id: client } : {};
  const when = (r: Rec) => { const s = r.status, d = r.publish_date as string | null; if (s === "Ready for Client Review") { const e = sent.find((x) => x.entity_id === r.id), n = e ? -daysTo(e.created_at) : 0; return n > 0 ? count(n, "day") : "Sent today"; } return d ? (daysTo(d) === 0 ? "Today" : shortDay(d)) : ["Client Approved", "Scheduled"].includes(s as string) ? "Pick a date" : r.format ? label(String(r.format)) : "Post"; };
  const lines = (l: Rec[], face = true) => <Lines>{l.map((r) => { const name = named(r), who = maker(r), pic = pics[r.id]; return <li key={r.id} className="relative flex min-h-[42px] items-center gap-3 py-1.5 hover:bg-muted/60 sm:gap-4"><span className="flex items-center gap-3"><Mark of={String(r.status)} label={label(String(r.status))} /><Cover title={String(r.title)} color={color(r)} image={pic?.image} className="w-[22px] rounded-[4px]" /></span><Link href={`/content/${r.id}`} className="min-w-0 flex-1 truncate font-medium after:absolute after:inset-0">{String(r.title)}</Link>
    {name && <span className="hidden w-36 items-center gap-2 text-muted-foreground md:flex"><Avatar name={name} color={color(r)} size={20} /><span className="truncate">{name}</span></span>}<span className="hidden w-24 lg:flex"><Platforms of={r.platforms} /></span><span className="hidden w-24 sm:block">{r.format ? <Tag tone="neutral">{String(r.format)}</Tag> : null}</span><span className="w-20 shrink-0 text-right text-muted-foreground">{r.publish_date ? shortDay(String(r.publish_date)) : when(r)}</span>{face && (who ? <Person name={who} /> : <span aria-label="Nobody yet" className="size-[22px] shrink-0 rounded-full border border-dashed border-input" />)}</li>; })}</Lines>;
  const none = <Blank icon={Clapperboard} title="No posts here" action={<NewButton entity="content" defaults={start} label="New post" />}>Start with an idea. You can fill in the rest later.</Blank>;
  return (
    <PageShell title="Content" sub={cal || listed ? "Every post, from idea to published" : "Drag a card to move it on"} area="content" canvas={!cal && !listed} current={cal ? "/content?view=calendar" : listed ? "/content?view=active" : "/content"} actions={<><span className="max-sm:hidden"><NewButton entity="content" defaults={start} label="New idea" variant="outline" /></span><NewButton entity="content" defaults={{ status: "In Production", assignee_id: m.id, ...start }} label="New post" /></>}
      tools={<>{listed && <Chips label="Show" current={at(view, client)} items={LIST.map(([k, l]) => ({ href: at(k, client), label: l }))} />}<PickBox name="client" label="Client" all="All clients" kind="client" options={clientOptions(every.map((r) => r.client_id), lk.clients, lk.colors)} />{cal && <MonthNav month={month} base={at("calendar", client)} />}</>}>
      {cal ? <Calendar month={month} agenda="No posts this month." items={dated.map((r) => ({ id: r.id, date: String(r.publish_date), title: String(r.title), status: String(r.status), color: color(r), image: pics[r.id]?.image, href: `/content/${r.id}` }))} />
        : !listed ? !active.length ? none : <Board entity="content" group="status" columns={COLS.map(([key, l]) => ({ key, label: l, count: of(key).length, more: of(key).length > SHOW ? { href: at("active", client), n: of(key).length - SHOW } : undefined, add: key === "Idea" || key === "In Production" ? <NewButton entity="content" defaults={{ ...start, status: key }} label={`Add to ${l}`} bare /> : undefined }))} items={onBoard.map((r) => { const name = named(r), who = maker(r), pic = pics[r.id];
            return { id: r.id, name: String(r.title), value: String(r.status), node: <Link href={`/content/${r.id}`} draggable={false} className="block rounded-xl p-2.5 outline-none">{pic && <Thumb image={pic.image} video={pic.video} seconds={pic.seconds} platforms={<Platforms of={r.platforms} size={18} />} className="mb-2.5" />}<span className="line-clamp-2 px-0.5 font-medium [overflow-wrap:anywhere]">{String(r.title)}</span><span className="mt-1.5 flex items-center gap-2 px-0.5 text-[13px] leading-[18px] text-faint">{name && <Avatar name={name} color={color(r)} size={18} />}<span className="min-w-0 flex-1 truncate">{when(r)}</span>{who && <Person name={who} size={20} />}</span></Link> }; })} />
        : !shown.length ? none : view === "team" ? [...Map.groupBy(active, (r) => (r.assignee_id as string) ?? "")].sort((a, b) => (a[0] ? 0 : 1) - (b[0] ? 0 : 1)).map(([k, l]) => <Section flush key={k} title={<span className="flex items-center gap-2">{lk.members?.[k] && <Person name={lk.members[k]} size={20} />}{lk.members?.[k] ?? "Nobody assigned"}</span>} count={l.length}>{lines(l, false)}</Section>)
        : ORDER.map((k) => [k, shown.filter((r) => r.status === k)] as const).filter(([, l]) => l.length).map(([k, l]) => <Section flush key={k} title={label(k) === "Idea" ? "Ideas" : label(k)} mark={k} count={l.length}>{lines(l)}</Section>)}
    </PageShell>
  );
}
