import Link from "next/link";
import type { ReactNode } from "react";
import { clientColor } from "@/lib/look";
import { cn } from "@/lib/utils";

/** The client's letter on the client's colour. */
export const Avatar = ({ name, color, size = 28 }: { name: string; color?: number | null; size?: number }) =>
  <span aria-hidden className="inline-grid shrink-0 place-items-center font-medium text-[#141414]" style={{ width: size, height: size, background: clientColor(color), borderRadius: size > 30 ? 8 : 6, fontSize: size > 30 ? 14 : size > 20 ? 12 : 10 }}>{name.trim()[0]?.toUpperCase() ?? "?"}</span>;
export const initials = (name: string) => name.trim().split(/[\s@.]+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
export const Person = ({ name, size = 24 }: { name: string; size?: number }) =>
  <span title={name} aria-label={name} role="img" className="inline-grid shrink-0 place-items-center rounded-full bg-input text-foreground" style={{ width: size, height: size, fontSize: size > 28 ? 13 : 10 }}>{initials(name)}</span>;

export function ClientName({ id, name, color, sub, size = 28 }: { id?: string | null; name: string; color?: number; sub?: ReactNode; size?: number }) {
  const body = <><Avatar name={name} color={color} size={size} /><span className="min-w-0"><span className="block truncate font-medium text-foreground">{name}</span>{sub && <span className="block truncate text-[13px] text-faint">{sub}</span>}</span></>;
  return id ? <Link href={`/clients/${id}`} className="inline-flex min-w-0 max-w-full items-center gap-3 underline-offset-4 hover:underline">{body}</Link> : <span className="inline-flex min-w-0 max-w-full items-center gap-3">{body}</span>;
}

export const Stat = ({ label, value, sub, small }: { label: string; value: ReactNode; sub?: ReactNode; small?: boolean }) =>
  <div className="min-w-0"><div className="text-[13px] text-faint">{label}</div><div className={cn("font-semibold tabular-nums", small ? "text-base" : "text-[26px] leading-[34px] tracking-tight")}>{value}</div>{sub && <div className="text-[13px] text-muted-foreground">{sub}</div>}</div>;
export const Stats = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">{children}</div>;

export const Panel = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cn("rounded-xl border bg-card p-5", className)}>{children}</div>;
/** Rows inside one bordered card. */
export const Rows = ({ children, className }: { children: ReactNode; className?: string }) => <ul className={cn("divide-y overflow-hidden rounded-xl border bg-card", className)}>{children}</ul>;
/** Rows directly on the page. */
export const Lines = ({ children }: { children: ReactNode }) => <ul className="divide-y border-b">{children}</ul>;

export const Facts = ({ children }: { children: ReactNode }) => <dl className="space-y-2">{children}</dl>;
export const Fact = ({ label, children, w = 120 }: { label: string; children: ReactNode; w?: number }) => children == null || children === "" ? null :
  <div className="flex gap-3"><dt className="shrink-0 text-faint" style={{ width: w }}>{label}</dt><dd className="min-w-0 flex-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{children}</dd></div>;

export const Meter = ({ value, max, tone = "bg-brand", className }: { value: number; max: number; tone?: string; className?: string }) =>
  <span aria-hidden className={cn("block h-1.5 overflow-hidden rounded-full bg-secondary", className)}><span className={cn("block h-full rounded-full", tone)} style={{ width: `${max > 0 ? Math.min(100, (value / max) * 100) : 0}%` }} /></span>;

export const Empty = ({ children }: { children: ReactNode }) => <p className="py-3 text-muted-foreground">{children}</p>;

/** A post preview: its first image when there is one, otherwise its title on the client's colour. */
export function Cover({ title, foot, color, image, muted, className }: { title: string; foot?: string | null; color?: number; image?: string; muted?: boolean; className?: string }) {
  return <span className={cn("relative flex h-36 flex-col justify-between overflow-hidden rounded-xl p-3", muted && "border bg-card", className)} style={muted ? undefined : { background: clientColor(color), color: "#141414" }}>
    {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed links of unknown size */}
    {image && <img src={image} alt="" className="absolute inset-0 size-full object-cover" />}
    {image && <span className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/10 to-black/60" />}
    <span className={cn("relative line-clamp-4 text-base leading-6 font-semibold tracking-tight [overflow-wrap:anywhere]", image && "text-white")} style={muted && !image ? { color: clientColor(color) } : undefined}>{title}</span>
    {foot && <span className={cn("relative text-xs", image ? "text-white" : muted && "text-muted-foreground")}>{foot}</span>}
  </span>;
}

/** One bar per month, with its value on top. The last month stands out. */
export function MonthBars({ data, format }: { data: { label: string; value: number }[]; format: (n: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return <ol className="flex h-52 items-end gap-3 sm:gap-4">{data.map((d, i) => { const last = i === data.length - 1; return <li key={d.label} className="flex min-w-0 flex-1 flex-col items-center gap-2 text-[13px]">
    <span className={cn("tabular-nums", last ? "text-foreground" : "text-faint")}>{format(d.value)}</span>
    <span className={cn("w-full rounded-lg", last ? "bg-brand" : "bg-secondary")} style={{ height: Math.max(4, (d.value / max) * 148) }} /><span className="text-faint">{d.label}</span></li>; })}</ol>;
}

export type Col = { label: string; right?: boolean; hide?: boolean; w?: string };
export function Table({ cols, rows, label }: { cols: Col[]; rows: { key: string; cells: ReactNode[] }[]; label: string }) {
  const cls = (c: Col) => cn(c.right && "text-right", c.hide && "hidden lg:table-cell", c.w);
  return <div className="overflow-x-auto"><table aria-label={label} className="w-full"><thead><tr className="border-b text-left text-[13px] text-faint">{cols.map((c, i) => <th key={i} scope="col" className={cn("h-9 pr-4 font-normal whitespace-nowrap last:pr-0", cls(c))}>{c.label}</th>)}</tr></thead>
    <tbody>{rows.map((r) => <tr key={r.key} className="border-b transition-colors hover:bg-card">{r.cells.map((c, i) => <td key={i} className={cn("h-[52px] py-2 pr-4 last:pr-0", i > 0 && "text-muted-foreground", cls(cols[i]))}>{c}</td>)}</tr>)}</tbody></table></div>;
}
