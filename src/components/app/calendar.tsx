import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { isoDay, weekDay } from "@/lib/format";
import { label } from "@/lib/look";
import { cn } from "@/lib/utils";
import { Avatar, Cover } from "./kit";
import { Mark } from "./mark";

/** With a `time` it's a call; otherwise a post, shown with its cover. */
export type CalItem = { id: string; date: string; title: string; time?: string; status: string; color?: number; href?: string; image?: string; note?: string };
export const monthOf = (v: unknown) => (typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : isoDay().slice(0, 7));

function Entry({ it }: { it: CalItem }) {
  const off = it.status === "Cancelled", next = !!it.time && it.status === "Scheduled", tip = `${it.time ? `${it.time}, ` : ""}${it.title}: ${label(it.status)}`;
  const cls = cn("flex gap-1.5 rounded-lg border bg-popover text-xs leading-4 shadow-raised", it.time ? "p-1.5" : "p-1", !next && it.time && "bg-transparent text-muted-foreground shadow-none");
  const body = it.time ? <><Avatar name={it.title} color={it.color} size={18} /><span className="min-w-0"><span className={cn("block font-medium [overflow-wrap:anywhere]", off && "line-through")}>{it.title}</span><span className="block text-faint tabular-nums">{it.time}</span></span></>
    : <><Cover title={it.title} color={it.color} image={it.image} className="w-[34px] rounded" /><span className="min-w-0 py-0.5"><span className="line-clamp-2 font-medium [overflow-wrap:anywhere]">{it.title}</span><span className="mt-0.5 flex items-center gap-1 text-faint">{!it.note && <Mark of={it.status} size={11} />}<span className="truncate">{it.note ?? label(it.status)}</span></span></span></>;
  return it.href ? <Link href={it.href} scroll={false} title={tip} className={cn(cls, "hover:border-input")}>{body}</Link> : <div title={tip} className={cls}>{body}</div>;
}

/** Today and two arrows, for the line above the calendar. */
/** Whether a day is on the page of this month, which also shows a few days of the ones around it. */
export const inView = (month: string, day: string) => { const t = Date.parse(day.slice(0, 10)), s = Date.parse(`${month}-01`); return t > s - 7 * 86400_000 && t < s + 44 * 86400_000; };
export function MonthNav({ month, base }: { month: string; base: string }) {
  const [y, m] = month.split("-").map(Number), btn = "grid size-[30px] place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground";
  const nav = (d: number) => `${base}${base.includes("?") ? "&" : "?"}month=${isoDay(new Date(Date.UTC(y, m - 1 + d, 1))).slice(0, 7)}`;
  return <div className="flex items-center gap-1"><h2 className="mr-1.5 font-medium whitespace-nowrap">{new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}</h2><Link href={base} className="flex h-[30px] items-center rounded-lg px-2.5 text-[13px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground">Today</Link>
    <Link href={nav(-1)} aria-label="Previous month" className={btn}><ChevronLeft className="size-4" /></Link><Link href={nav(1)} aria-label="Next month" className={btn}><ChevronRight className="size-4" /></Link></div>;
}
/** A month from edge to edge. `add` puts a plus on every day (only from client components). `agenda` is the text for a month with nothing in it; phones see a list of days instead of the grid. */
export function Calendar({ month, items, today = isoDay(), add, agenda = "Nothing planned this month." }: { month: string; items: CalItem[]; today?: string; add?: { label: string; run: (day: string) => void }; agenda?: string }) {
  const [y, m] = month.split("-").map(Number), at = (d: number) => new Date(Date.UTC(y, m - 1, d)), lead = (at(1).getUTCDay() + 6) % 7, days = new Date(Date.UTC(y, m, 0)).getUTCDate(), rows = Math.ceil((lead + days) / 7);
  const byDay = Map.groupBy(items, (i) => i.date), listed = [...byDay].filter(([d]) => d.startsWith(month)).sort(([a], [b]) => a.localeCompare(b));
  return <>
    <div className="space-y-5 px-4 py-4 sm:hidden">{listed.length ? listed.map(([d, l]) => <div key={d}><h3 className={cn("mb-2 text-[13px] text-faint", d === today && "font-medium text-foreground")}>{d === today ? "Today" : weekDay(d)}</h3><div className="space-y-1.5">{l.map((it) => <Entry key={it.id} it={it} />)}</div></div>) : <p className="text-muted-foreground">{agenda}</p>}</div>
    <div className="overflow-x-auto max-sm:hidden"><div className="grid min-w-[860px] grid-cols-7">
      {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="border-b bg-sidebar px-3 py-2 text-[13px] leading-[18px] text-faint">{d}</div>)}
      {Array.from({ length: rows * 7 }, (_, i) => { const d = at(i - lead + 1), date = isoDay(d), inMonth = date.startsWith(month);
        return <div key={i} className={cn("group min-h-[122px] min-w-0 space-y-1.5 border-b p-2", i % 7 !== 6 && "border-r", i % 7 > 4 && "bg-sidebar")}>
          <div className="flex h-6 items-center justify-between"><span className={cn("inline-grid h-6 min-w-6 place-items-center rounded-md text-[13px] font-medium tabular-nums", date === today ? "bg-brand px-1 text-white" : "px-1", !inMonth && "font-normal text-faint")}>{d.getUTCDate()}</span>
            {add && inMonth && <button type="button" onClick={() => add.run(date)} aria-label={`${add.label} on ${weekDay(date)}`} title={add.label} className="rounded-md p-0.5 text-faint opacity-0 group-hover:opacity-100 hover:bg-secondary hover:text-foreground focus-visible:opacity-100"><Plus className="size-4" /></button>}</div>
          {byDay.get(date)?.map((it) => <Entry key={it.id} it={it} />)}</div>;
      })}
    </div></div></>;
}
