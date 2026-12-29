import Link from "next/link";
import type { ReactNode } from "react";
import { Cover } from "./kit";

/** A post in a table: a small cover, its title and one line under it. */
export const PostName = ({ href, title, color, image, sub }: { href: string; title: string; color: number; image?: string; sub?: ReactNode }) =>
  <Link href={href} scroll={false} className="flex min-w-44 items-center gap-2.5 hover:underline"><Cover title={title} color={color} image={image} className="w-[30px] rounded" /><span className="min-w-0"><span className="block font-medium text-foreground [overflow-wrap:anywhere]">{title}</span>{sub && <span className="block text-[13px] leading-[18px] text-faint">{sub}</span>}</span></Link>;

/** The clients in a list, for the "All clients" menu above it. */
export const clientOptions = (ids: unknown[], clients: Record<string, string> = {}, colors: Record<string, number> = {}) =>
  [...new Set(ids.filter((x): x is string => typeof x === "string"))].map((id) => ({ value: id, label: clients[id] ?? "Client", color: colors[id] })).sort((a, b) => a.label.localeCompare(b.label));
/** Bars with a name in front and a number behind. */
export const Bars = ({ rows, w = "sm:w-48" }: { rows: { key: string; name: ReactNode; sub?: ReactNode; value: number }[]; w?: string }) => { const max = Math.max(1, ...rows.map((r) => r.value));
  return <ul className="space-y-3">{rows.map((r) => <li key={r.key} className="flex items-center gap-3"><span className={`min-w-0 flex-1 sm:flex-none ${w}`}><span className="block truncate">{r.name}</span>{r.sub && <span className="block truncate text-[13px] leading-[18px] text-faint">{r.sub}</span>}</span><span aria-hidden className="hidden h-1 flex-1 sm:block"><span className="block h-full rounded-full bg-brand" style={{ width: `${(r.value / max) * 75}%` }} /></span><span className="w-16 shrink-0 text-right tabular-nums">{r.value.toLocaleString("en-US")}</span></li>)}</ul>; };
