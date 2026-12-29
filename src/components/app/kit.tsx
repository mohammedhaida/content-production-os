import { Sparkles, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { clientColor, initials } from "@/lib/look";
import { cn } from "@/lib/utils";
import { Avatar, Logo, Person } from "./faces";
import { Mark } from "./mark";

export { initials };
export { Avatar, Logo, Person };

export function ClientName({ id, name, color, sub, tail, size = 20, quiet }: { id?: string | null; name: string; color?: number; sub?: ReactNode; tail?: ReactNode; size?: number; quiet?: boolean }) {
  const body = <><Avatar name={name} color={color} size={size} /><span className="min-w-0"><span className={cn("block truncate", !quiet && "font-medium text-foreground")}>{name}</span>{sub && <span className="block truncate text-[13px] leading-[18px] text-faint">{sub}</span>}</span>{tail && <span className="shrink-0 text-[13px] leading-[18px] text-faint">{tail}</span>}</>;
  return id ? <Link href={`/clients/${id}`} className="inline-flex min-w-0 max-w-full items-center gap-2.5 underline-offset-4 hover:underline">{body}</Link> : <span className="inline-flex min-w-0 max-w-full items-center gap-2.5">{body}</span>;
}

/** One number. Several sit next to each other in `Stats`, as one line across the page. */
export const Stat = ({ label, value, sub, change }: { label: string; value: ReactNode; sub?: ReactNode; icon?: LucideIcon; change?: { text: string; good: boolean } | null }) =>
  <div className="min-w-0 border-r border-b px-4 py-3 last:border-r-0 sm:px-5"><div className="text-[13px] leading-[18px] text-faint">{label}</div>
    <div className="mt-1 flex flex-wrap items-baseline gap-x-2"><span className="text-[22px] leading-7 font-semibold tracking-[-0.02em] tabular-nums">{value}</span>{change && <span className={cn("text-[13px] leading-[18px] tabular-nums", change.good ? "text-good" : "text-bad")}>{change.text}</span>}{sub && <span className="min-w-0 text-[13px] leading-[18px] text-muted-foreground">{sub}</span>}</div></div>;
export const Stats = ({ children, three }: { children: ReactNode; three?: boolean }) => <div className={cn("grid grid-cols-2 bg-background max-[340px]:grid-cols-1", three ? "max-lg:[&>*:nth-child(3)]:col-span-full lg:grid-cols-3" : "max-lg:[&>*:nth-child(2)]:border-r-0 lg:grid-cols-4")}>{children}</div>;
/** A smaller number, inside a card. */
export const Figure = ({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) =>
  <div className="min-w-0"><div className="text-[13px] leading-[18px] text-muted-foreground">{label}</div><div className="mt-1 text-[22px] leading-7 font-semibold tracking-[-0.02em] tabular-nums">{value}</div>{sub && <div className="mt-0.5 text-[13px] text-faint">{sub}</div>}</div>;

/** A bordered box on a page that has its own padding. */
export const Panel = ({ children, className }: { children: ReactNode; className?: string }) => <div data-box className={cn("px-4 py-4", className)}>{children}</div>;
/** Rows from edge to edge, with a line between them. */
export const Rows = ({ children, className }: { children: ReactNode; className?: string }) => <ul data-frame className={cn("divide-y", className)}>{children}</ul>;
export const Lines = ({ children }: { children: ReactNode }) => <ul data-lines className="divide-y">{children}</ul>;

export const Facts = ({ children }: { children: ReactNode }) => <dl className="space-y-2.5">{children}</dl>;
export const Fact = ({ label, children, w = 102 }: { label: string; children: ReactNode; w?: number }) => children == null || children === "" ? null :
  <div className="flex gap-3"><dt className="shrink-0 text-[13px] leading-[18px] text-faint" style={{ width: w - 12 }}>{label}</dt><dd className="min-w-0 flex-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{children}</dd></div>;

export const Meter = ({ value, max, tone = "bg-brand", className }: { value: number; max: number; tone?: string; className?: string }) =>
  <span aria-hidden className={cn("block h-1.5 overflow-hidden rounded-full bg-secondary", className)}><span className={cn("block h-full rounded-full", tone)} style={{ width: `${max > 0 ? Math.min(100, (value / max) * 100) : 0}%` }} /></span>;
/** How far along something is, as separate steps. */
export const StepBar = ({ of, at }: { of: number; at: number }) => <span aria-hidden className="flex gap-1">{Array.from({ length: of }, (_, i) => <span key={i} className={cn("h-[3px] flex-1 rounded-full bg-secondary", i < at && "bg-brand")} />)}</span>;
export const DoneMark = ({ state, size = 14 }: { state: "done" | "now" | "later"; size?: number }) => <Mark of={state} size={size} label={{ done: "Done", now: "Now", later: "Not yet" }[state]} />;

export const Empty = ({ children }: { children: ReactNode }) => <p className="py-1 text-muted-foreground in-data-flush:border-b in-data-flush:px-4 in-data-flush:py-4 sm:in-data-flush:px-5">{children}</p>;
/** Nothing here yet, on a page of its own: what belongs here, and the button that starts it. */
export const Blank = ({ icon: Icon = Sparkles, title, action, children }: { icon?: LucideIcon; title?: string; action?: ReactNode; children?: ReactNode }) =>
  <div className="flex flex-col items-center px-5 py-20 text-center"><span aria-hidden className="grid size-10 place-items-center rounded-xl border bg-popover text-muted-foreground shadow-raised"><Icon className="size-[18px]" /></span>
    {title && <h2 className="mt-4 text-[15px] leading-[22px] font-semibold">{title}</h2>}{children && <p className={cn("max-w-md text-muted-foreground", title ? "mt-1" : "mt-3.5")}>{children}</p>}{action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}</div>;

const ART = [
  { art: "waves", bg: null, ink: "#0e0e0f", font: "var(--font-bricolage)", weight: 800 },
  { art: "arch", bg: "#efe2cb", ink: "#4a3218", font: "var(--font-fraunces)", weight: 600 },
  { art: "ring", bg: "#1e3b2d", ink: "#f3efe2", font: "var(--font-archivo)", weight: 400 },
] as const;
/** A post preview, always 4 by 5: its picture when there is one, otherwise a drawing in the client's own style. */
export function Cover({ title, color, image, className }: { title: string; color?: number | null; image?: string; className?: string }) {
  const n = (color ?? 0) % 10, a = ART[n === 1 || n === 2 ? n : 0], frame = "cover relative block aspect-[4/5] w-full shrink-0 overflow-hidden rounded-lg";
  // eslint-disable-next-line @next/next/no-img-element -- short-lived signed links of unknown size
  if (image) return <span className={cn(frame, "bg-muted", className)}><img src={image} alt="" draggable={false} className="size-full object-cover" /></span>;
  return <span className={cn(frame, className)} style={{ background: a.bg ?? clientColor(color), color: a.ink } as CSSProperties}>
    {/* eslint-disable-next-line @next/next/no-img-element -- a small drawing that fills the cover */}
    <img src={`/covers/${a.art}.svg`} alt="" draggable={false} className="absolute inset-0 size-full" />
    <span className="cover-title absolute inset-x-[9cqw] top-[7cqw] line-clamp-4 [overflow-wrap:anywhere]" style={{ fontFamily: a.font, fontWeight: a.weight }}>{title}</span></span>;
}

/** The picture on a card: wide, with a play sign and a length for videos, and the platforms it goes to. */
export const Thumb = ({ image, seconds, video, platforms, className }: { image: string; seconds?: number | null; video?: boolean; platforms?: ReactNode; className?: string }) =>
  <span className={cn("relative block aspect-[196/124] w-full overflow-hidden rounded-md bg-muted", className)}>
    {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed links of unknown size */}
    <img src={image} alt="" draggable={false} loading="lazy" className="size-full object-cover" />
    {video && <span aria-hidden className="absolute inset-0 grid place-items-center"><span className="grid size-8 place-items-center rounded-full bg-black/45"><svg viewBox="0 0 12 12" className="ml-0.5 size-3 fill-white"><path d="M2.5 1.2v9.6L10.5 6z" /></svg></span></span>}
    {platforms && <span className="absolute bottom-1.5 left-1.5 flex gap-1">{platforms}</span>}{seconds ? <span className="absolute right-1.5 bottom-1.5 rounded bg-black/60 px-1.5 py-px text-xs leading-4 font-medium text-white tabular-nums">{clock(seconds)}</span> : null}</span>;
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;

/** One bar per month, with its value on top. The last month stands out. */
export function MonthBars({ data, format }: { data: { label: string; value: number }[]; format: (n: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return <ol className="flex h-[212px] items-end gap-3 sm:gap-4">{data.map((d, i) => { const last = i === data.length - 1; return <li key={d.label} className="flex min-w-0 flex-1 flex-col items-center gap-2 text-[13px]">
    <span className={cn("tabular-nums", last ? "font-medium text-foreground" : "text-faint")}>{format(d.value)}</span>
    <span className={cn("w-full rounded-md", last ? "bg-brand" : "bg-secondary")} style={{ height: Math.max(4, (d.value / max) * 148) }} /><span className={last ? "font-medium" : "text-faint"}>{d.label}</span></li>; })}</ol>;
}

export type Col = { label: string; right?: boolean; hide?: boolean; w?: string };
/** The frame and header every table shares. */
export const TABLE = { frame: "overflow-x-auto", head: "border-b bg-sidebar text-left text-[13px] text-faint", th: "h-9 px-3 font-normal whitespace-nowrap first:pl-4 last:pr-4 sm:first:pl-5 sm:last:pr-5", row: "border-b transition-colors last:border-b-0 hover:bg-muted/60", td: "h-[46px] [&>*]:align-middle px-3 py-1.5 first:pl-4 last:pr-4 sm:first:pl-5 sm:last:pr-5" };
/** `bare` hides the row with column names, for tables under a grey line. */
export function Table({ cols, rows, label, bare }: { bare?: boolean; cols: Col[]; rows: { key: string; cells: ReactNode[] }[]; label: string }) {
  const cls = (c: Col) => cn(c.right && "text-right", c.hide && "hidden lg:table-cell", c.w);
  return <div data-frame className={TABLE.frame}><table aria-label={label} className={cn("w-full", bare && "border-b")}><thead className={cn(bare && "sr-only")}><tr className={TABLE.head}>{cols.map((c, i) => <th key={i} scope="col" className={cn(TABLE.th, cls(c))}>{c.label}</th>)}</tr></thead>
    <tbody>{rows.map((r) => <tr key={r.key} className={TABLE.row}>{r.cells.map((c, i) => <td key={i} className={cn(TABLE.td, i > 0 && "text-muted-foreground", cls(cols[i]))}>{c}</td>)}</tr>)}</tbody></table></div>;
}
