"use client";

import { CalendarDays, ChevronDown, ClipboardCheck, Clapperboard, ContactRound, House, LogOut, Menu, Settings, TrendingUp, Users, Wallet, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { logout, switchAgency } from "@/app/actions/auth";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { Bell } from "./bell";
import { Avatar, Person } from "./kit";
import { AREA } from "./page";
import { Search } from "./search";

const NAV = [
  { href: "/", label: "Home", icon: House, area: null }, { href: "/meetings", label: "Meetings", icon: CalendarDays, area: null },
  { href: "/pipeline", label: "Sales", icon: TrendingUp, area: "sales" }, { href: "/onboarding", label: "Onboarding", icon: ClipboardCheck, area: "onboarding" },
  { href: "/clients", label: "Clients", icon: ContactRound, area: "clients" }, { href: "/content", label: "Content", icon: Clapperboard, area: "content" }, { href: "/money", label: "Money", icon: Wallet, area: "money", admin: true }, { href: "/team", label: "Team", icon: Users, area: "team" },
] as const;
const inArea = (path: string, area: keyof typeof AREA) => AREA[area].some((t) => { const p = t.href.split("?")[0]; return path === p || path.startsWith(`${p}/`); });
type C = { id: string; name: string; color: number };

export function Sidebar({ agencies, current, isAdmin, user, sandbox, failed, counts, salesOpen, clients, leads }: { agencies: { id: string; name: string }[]; current: string; isAdmin: boolean; user: string; sandbox: boolean; failed: number; counts: Record<string, number>; salesOpen: boolean; clients: C[]; leads: string[] }) {
  const path = usePathname(), [open, setOpen] = useState(false), [sales, setSales] = useState(salesOpen), agency = agencies.find((a) => a.id === current) ?? agencies[0], pinned = clients.find((c) => path === `/clients/${c.id}`), lead = leads.some((id) => path === `/clients/${id}`);
  const row = (on: boolean) => cn("flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium text-muted-foreground hover:bg-card hover:text-foreground", on && "bg-secondary text-foreground hover:bg-secondary");
  const items = NAV.filter((n) => !("admin" in n) || isAdmin);
  const toggleSales = () => { document.cookie = `nav-sales=${sales ? "closed" : "open"}; path=/; max-age=31536000; samesite=lax`; setSales(!sales); };
  const pages = [...items.flatMap((n): { href: string; label: string; area: string }[] => (n.area ? AREA[n.area].map((t) => ({ ...t, area: n.label })) : [{ href: n.href, label: n.label, area: n.label }])), ...(isAdmin ? AREA.settings.map((t) => ({ ...t, area: "Settings" })) : [])];
  const logo = <span className="grid size-6 shrink-0 place-items-center rounded-md bg-primary text-xs font-medium text-primary-foreground">{agency?.name[0]}</span>;
  return (
    <>
      <button className="fixed top-5 right-4 z-20 rounded-lg border bg-card p-2 md:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu className="size-5" /></button>
      {open && <div className="fixed inset-0 z-40 bg-black/70 md:hidden" onClick={() => setOpen(false)} />}
      <nav aria-label="Main" className={cn("fixed inset-y-0 left-0 z-50 flex w-64 flex-col overflow-y-auto border-r bg-background p-3 md:sticky md:top-0 md:z-auto md:flex md:h-screen md:w-[232px] md:shrink-0", !open && "hidden")}>
        <div className="mb-3 flex h-9 items-center gap-2 px-1.5">
          {agencies.length > 1 ? <DropdownMenu><DropdownMenuTrigger className="flex min-w-0 flex-1 items-center gap-2.5 text-left font-medium outline-none">{logo}<span className="truncate">{agency?.name}</span><ChevronDown className="ml-auto size-4 text-faint" /></DropdownMenuTrigger>
            <DropdownMenuContent>{agencies.map((a) => <DropdownMenuItem key={a.id} onSelect={() => void switchAgency(a.id)}>{a.name}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>
            : <span className="flex min-w-0 flex-1 items-center gap-2.5 font-medium">{logo}<span className="truncate">{agency?.name}</span></span>}
          <Bell /><button className="md:hidden" aria-label="Close menu" onClick={() => setOpen(false)}><X className="size-4" /></button>
        </div>
        <div className="mb-4"><Search pages={pages} clients={clients} isAdmin={isAdmin} /></div>
        <div className="space-y-0.5">{items.map(({ href, label, icon: Icon, area }) => {
          const on = !area ? path === href : lead ? area === "sales" : !pinned && inArea(path, area), n = counts[href];
          // Sales only opens and closes: its pages sit under it. Closed, it stands in for whichever of them you're on.
          if (area === "sales") return <div key={href}>
            <button type="button" onClick={toggleSales} aria-expanded={sales} aria-controls="nav-sales" className={cn(row(on && !sales), "w-full", on && "text-foreground")}><Icon className="size-4" />{label}<span className="ml-auto flex items-center gap-1.5 text-xs font-normal text-faint tabular-nums">{!sales && n > 0 && n}<ChevronDown className={cn("size-4 transition-transform", !sales && "-rotate-90")} /></span></button>
            <div id="nav-sales" hidden={!sales} className="mt-0.5 ml-[17px] space-y-0.5 border-l pl-2">{AREA.sales.map((t) => { const here = lead ? t.href === "/pipeline" : path === t.href;
              return <Link key={t.href} href={t.href} onClick={() => setOpen(false)} aria-current={here ? "page" : undefined} className={cn(row(here), "h-8")}>{t.label}{t.href === href && n > 0 && <span className="ml-auto text-xs font-normal text-faint tabular-nums">{n}</span>}</Link>; })}</div></div>;
          return <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={on ? "page" : undefined} className={row(on)}><Icon className="size-4" />{label}{n > 0 && <span className="ml-auto text-xs font-normal text-faint tabular-nums">{n}</span>}</Link>;
        })}</div>
        {clients.length > 0 && <div className="mt-5 space-y-0.5"><div className="px-2.5 pb-1.5 text-xs text-faint">Your clients</div>{clients.map((c) => <Link key={c.id} href={`/clients/${c.id}`} onClick={() => setOpen(false)} aria-current={path === `/clients/${c.id}` ? "page" : undefined} className={row(path === `/clients/${c.id}`)}><Avatar name={c.name} color={c.color} size={20} /><span className="truncate">{c.name}</span></Link>)}</div>}
        <div className="mt-auto space-y-0.5 pt-6">
          {sandbox && <p className="mb-2 px-2.5 text-xs text-faint">Test mode: services you haven&apos;t connected are simulated.</p>}
          {isAdmin && <Link href="/settings" onClick={() => setOpen(false)} aria-current={path === "/settings" ? "page" : undefined} className={row(path === "/settings")}><Settings className="size-4" />Settings{failed > 0 && <span className="ml-auto rounded-md bg-bad-soft px-1.5 text-xs text-bad" title="Automatic steps that didn't run">{failed}</span>}</Link>}
          <DropdownMenu><DropdownMenuTrigger className={cn(row(false), "w-full outline-none")} aria-label={`Account: ${user}`}><Person name={user} size={20} /><span className="truncate">{user}</span></DropdownMenuTrigger>
            <DropdownMenuContent side="top"><DropdownMenuItem onSelect={() => void logout()}><LogOut />Log out</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
        </div>
      </nav>
    </>
  );
}
