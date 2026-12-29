"use client";

import { Bell as Icon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { LocalTime } from "./bits";

type Notice = { id: string; title: string; detail: string | null; link: string; read_at: string | null; created_at: string };

/** News for the person who is logged in. New items also pop up in the corner. */
export function Bell() {
  const [list, setList] = useState<Notice[]>([]), known = useRef<Set<string> | null>(null), router = useRouter(), unread = list.filter((n) => !n.read_at).length;
  useEffect(() => {
    let on = true;
    const load = async () => {
      if (document.visibilityState !== "visible") return;
      const r = await fetch("/api/notices").then((x) => (x.ok ? (x.json() as Promise<Notice[]>) : null), () => null);
      if (!on || !r) return;
      const fresh = known.current ? r.filter((n) => !n.read_at && !known.current!.has(n.id)) : [];
      known.current = new Set(r.map((n) => n.id));
      setList(r);
      for (const n of fresh.slice(0, 3)) toast(n.title, { description: n.detail, duration: 10_000, action: { label: "Open", onClick: () => router.push(n.link) } });
      if (fresh.length) router.refresh();
    };
    void load();
    const t = setInterval(load, 10_000);
    document.addEventListener("visibilitychange", load);
    return () => { on = false; clearInterval(t); document.removeEventListener("visibilitychange", load); };
  }, [router]);
  // stay highlighted while the list is open; they count as seen once it closes
  const closed = (open: boolean) => { if (!open && unread) { setList((l) => l.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() }))); void fetch("/api/notices", { method: "POST" }).catch(() => {}); } };
  return (
    <DropdownMenu onOpenChange={closed}>
      <DropdownMenuTrigger aria-label={unread ? `Notifications, ${unread} new` : "Notifications"} className="relative grid size-7 shrink-0 place-items-center rounded-[7px] text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring max-md:size-9"><Icon className="size-4 max-md:size-[18px]" />{unread > 0 && <span className="absolute -top-0.5 -right-0.5 grid h-[15px] min-w-[15px] place-items-center rounded-full bg-brand px-1 text-[10px] leading-none font-medium text-white tabular-nums">{unread}</span>}</DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-[70vh] w-[340px] max-w-[calc(100vw-1rem)] overflow-y-auto">
        {!list.length && <p className="px-3 py-5 text-sm text-muted-foreground">Nothing yet. You&apos;ll hear here when a client opens or signs a contract, pays, or answers.</p>}
        {list.map((n) => <DropdownMenuItem key={n.id} asChild><Link href={n.link} className="flex items-start gap-2.5 py-2.5"><span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-brand")} /><span className="min-w-0 flex-1"><span className="block font-medium">{n.title}</span>{n.detail && <span className="line-clamp-2 text-[13px] text-muted-foreground">{n.detail}</span>}<span className="text-xs text-faint"><LocalTime iso={n.created_at} short /></span></span></Link></DropdownMenuItem>)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
