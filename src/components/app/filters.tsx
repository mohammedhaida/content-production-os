"use client";

import { Check, ContactRound, ListFilter, Search, Users } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef, useTransition } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { Avatar, Person } from "./faces";

function useParam() {
  const path = usePathname(), params = useSearchParams(), router = useRouter(), [busy, start] = useTransition();
  return { params, busy, set: (k: string, v: string) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); start(() => router.replace(`${path}${p.size ? `?${p}` : ""}`, { scroll: false })); } };
}

/** Narrows the list below while you type. The page reads it as `q`. */
export function SearchBox({ label }: { label: string }) {
  const { params, busy, set } = useParam(), wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  return <div className="relative w-full min-w-28 sm:w-44"><Search aria-hidden className="pointer-events-none absolute top-2 left-2.5 size-3.5 text-muted-foreground" />
    <input type="search" aria-label={label} placeholder={label} defaultValue={params.get("q") ?? ""} onChange={(e) => { const v = e.target.value.trim(); clearTimeout(wait.current); wait.current = setTimeout(() => set("q", v), 250); }}
      className={cn("h-[30px] w-full rounded-lg border bg-popover pr-2 pl-[30px] text-[13px] outline-none placeholder:text-faint focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25", busy && "text-muted-foreground")} /></div>;
}

type Option = { value: string; label: string; color?: number };
/** Picks one of many, such as an owner. `all` is what it says when nothing is picked; `kind` shows logos or photos. */
export function PickBox({ name, label, all, options, kind }: { name: string; label: string; all: string; options: Option[]; kind?: "client" | "person" }) {
  const { params, set } = useParam(), now = options.find((o) => o.value === params.get(name)), Icon = kind === "client" ? ContactRound : kind === "person" ? Users : ListFilter;
  const face = (o: Option) => (kind === "client" ? <Avatar name={o.label} color={o.color} size={18} /> : kind === "person" ? <Person name={o.label} size={18} /> : null);
  return <DropdownMenu><DropdownMenuTrigger aria-label={`${label}: ${now?.label ?? all}`} className={cn("flex h-[30px] shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[13px] leading-[18px] font-medium whitespace-nowrap text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", now && "bg-secondary text-foreground")}>{(now && face(now)) || <Icon aria-hidden className="size-3.5" />}{now?.label ?? all}</DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="max-h-[60vh] min-w-48 overflow-y-auto"><DropdownMenuItem onSelect={() => set(name, "")}>{all}{!now && <Check className="ml-auto" />}</DropdownMenuItem>{options.map((o) => <DropdownMenuItem key={o.value} onSelect={() => set(name, o.value)}>{face(o)}{o.label}{o === now && <Check className="ml-auto" />}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>;
}
