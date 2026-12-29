import { monthName, shortMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Money in and out per month. This month stands out; what was spent sits beside what came in. */
export function InOut({ data }: { data: { month: string; revenue: number; expenses: number }[] }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.revenue, d.expenses])), h = (v: number) => (v ? Math.max(3, (v / max) * 224) : 2);
  return <ol className="flex h-[284px] items-end gap-2 sm:gap-4" aria-label="Received and spent by month">{data.map((d, i) => { const now = i === data.length - 1; return <li key={d.month} className="min-w-0 flex-1 text-center text-[13px]">
    <div className="flex items-end justify-center gap-[5px]"><div className="w-full max-w-[52px]" title={`Received: ${shortMoney(d.revenue)}`}><div className="pb-1.5 whitespace-nowrap tabular-nums"><span className="sr-only">Received </span>{d.revenue ? shortMoney(d.revenue) : ""}</div><div className={cn("rounded", "bg-brand", !now && "opacity-45")} style={{ height: h(d.revenue) }} /></div>
      <div className="w-5 shrink-0" title={`Spent: ${shortMoney(d.expenses)}`}><span className="sr-only">Spent {shortMoney(d.expenses)}</span><div className="rounded bg-faint/50" style={{ height: h(d.expenses) }} /></div></div>
    <div className="pt-2.5 text-faint">{monthName(d.month, { month: "short" })}</div></li>; })}</ol>;
}
