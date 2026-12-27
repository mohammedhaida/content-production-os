import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { isoDay, weekDay } from "@/lib/format";
import { clientColor, label } from "@/lib/look";
import { cn } from "@/lib/utils";

export type CalItem = { id: string; date: string; title: string; time?: string; status: string; color?: number; href?: string };
export const monthOf = (v: unknown) => (typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : isoDay().slice(0, 7));

function Entry({ it }: { it: CalItem }) {
  // meetings that are over step back: grey, with only an edge in the client's colour
  const over = !!it.time && ["Done", "Cancelled"].includes(it.status), color = clientColor(it.color);
  const cls = cn("block truncate rounded-md px-2 py-1 text-xs", over ? "border-l-[3px] bg-secondary text-muted-foreground" : "text-[#141414]", it.status === "Cancelled" && "line-through"), style = over ? { borderColor: color } : { background: color }, tip = `${it.time ? `${it.time}, ` : ""}${it.title}: ${label(it.status)}`;
  const text = <>{it.time && <span className="mr-1.5 font-semibold tabular-nums">{it.time}</span>}{it.title}</>;
  return it.href ? <Link href={it.href} scroll={false} title={tip} className={cn(cls, "hover:brightness-110")} style={style}>{text}</Link> : <div title={tip} className={cls} style={style}>{text}</div>;
}

/** `add` puts a plus on every day (only from client components). `agenda` shows phones a list of days instead of the grid, and is the text for an empty month. */
export function Calendar({ month, items, base, side, today = isoDay(), add, agenda }: { month: string; items: CalItem[]; base: string; side?: React.ReactNode; today?: string; add?: { label: string; run: (day: string) => void }; agenda?: string }) {
  const [y, m] = month.split("-").map(Number), at = (d: number) => new Date(Date.UTC(y, m - 1, d)), first = at(1), lead = (first.getUTCDay() + 6) % 7, days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const nav = (d: number) => `${base}${base.includes("?") ? "&" : "?"}month=${isoDay(new Date(Date.UTC(y, m - 1 + d, 1))).slice(0, 7)}`, byDay = Map.groupBy(items, (i) => i.date), listed = [...byDay].filter(([d]) => d.startsWith(month)).sort(([a], [b]) => a.localeCompare(b));
  const btn = "rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground";
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-1">
        <h2 className="mr-3 text-base font-semibold">{first.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}</h2>
        <Link href={nav(-1)} aria-label="Previous month" className={btn}><ChevronLeft className="size-4" /></Link><Link href={nav(1)} aria-label="Next month" className={btn}><ChevronRight className="size-4" /></Link>
        {month !== today.slice(0, 7) && <Link href={base} className={cn(btn, "px-2.5 text-[13px]")}>Today</Link>}</div>{side}</div>
      {agenda && <div className="space-y-5 sm:hidden">{listed.length ? listed.map(([d, l]) => <div key={d}><h3 className={cn("mb-2 text-[13px] text-faint", d === today && "font-medium text-foreground")}>{d === today ? "Today" : weekDay(d)}</h3><div className="space-y-1.5 [&_a]:py-2.5 [&_a]:text-[13px]">{l.map((it) => <Entry key={it.id} it={it} />)}</div></div>) : <p className="text-muted-foreground">{agenda}</p>}</div>}
      <div className={cn("overflow-x-auto", agenda && "hidden sm:block")}><div className="grid min-w-[760px] grid-cols-7">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="border-b px-2 pb-2 text-xs text-faint">{d}</div>)}
        {Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, i) => {
          const d = at(i - lead + 1), date = isoDay(d), inMonth = date.startsWith(month);
          return <div key={i} className={cn("group min-h-[124px] min-w-0 space-y-1.5 border-b p-2", i % 7 !== 6 && "border-r")}>
            <div className="flex h-5 items-center justify-between"><span className={cn("inline-block text-[13px] tabular-nums", !inMonth && "text-input", date === today && "rounded-md bg-primary px-1.5 font-medium text-primary-foreground")}>{d.getUTCDate()}</span>
              {add && inMonth && <button type="button" onClick={() => add.run(date)} aria-label={`${add.label} on ${weekDay(date)}`} title={add.label} className="rounded-md p-0.5 text-faint opacity-0 group-hover:opacity-100 hover:bg-secondary hover:text-foreground focus-visible:opacity-100"><Plus className="size-4" /></button>}</div>
            {inMonth && byDay.get(date)?.map((it) => <Entry key={it.id} it={it} />)}</div>;
        })}
      </div></div>
    </div>
  );
}
