import { monthName, shortMoney } from "@/lib/format";

/** Money in and out per month. Every bar carries its value, so nothing depends on colour alone. */
export function InOut({ data }: { data: { month: string; revenue: number; expenses: number }[] }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.revenue, d.expenses])), h = (v: number) => Math.max(3, (v / max) * 220);
  return <ol className="flex items-end gap-3 overflow-x-auto sm:gap-6" aria-label="Received and spent by month">{data.map((d) => <li key={d.month} className="min-w-0 flex-1 sm:min-w-16 text-center text-xs text-faint">
    <div className="flex items-end gap-1">{([["Received", d.revenue, "bg-brand"], ["Spent", d.expenses, "bg-input"]] as const).map(([l, v, c]) => <div key={l} title={`${l}: ${shortMoney(v)}`} className="min-w-0 flex-1"><div className={`pb-1.5 whitespace-nowrap tabular-nums ${l === "Spent" ? "max-sm:invisible max-sm:w-0" : ""}`}><span className="sr-only">{l} </span>{v ? shortMoney(v) : ""}</div><div className={`rounded-md ${c}`} style={{ height: h(v) }} /></div>)}</div>
    <div className="pt-2.5">{monthName(d.month, { month: "short" })}</div></li>)}</ol>;
}
