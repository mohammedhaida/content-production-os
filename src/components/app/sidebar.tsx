"use client";

import { CalendarDays, ChevronDown, ClipboardCheck, Clapperboard, ContactRound, FileSignature, House, LogOut, Magnet, MoreHorizontal, Package, Plus, Search as Magnifier, Settings, SquareKanban, Users, Wallet, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { logout, switchAgency } from "@/app/actions/auth";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { Bell } from "./bell";
import { CreateMenu } from "./create-menu";
import { Avatar, Faces, Logo, Person, type FaceMap } from "./faces";
import { AREA } from "./page";
import { usePhone } from "./phone-tools";
import { openSearch, Search } from "./search";
import { ThemePicker } from "./theme";

type Link_ = { href: string; label: string; icon: typeof House; area?: keyof typeof AREA; admin?: boolean };
const HOME: Link_ = { href: "/", label: "Home", icon: House }, PIPELINE: Link_ = { href: "/pipeline", label: "Pipeline", icon: SquareKanban }, CONTENT: Link_ = { href: "/content", label: "Content", icon: Clapperboard, area: "content" };
const GROUPS: { key: string; label?: string; items: Link_[] }[] = [
  { key: "top", items: [HOME, { href: "/meetings", label: "Meetings", icon: CalendarDays }] },
  { key: "sales", label: "Sales", items: [PIPELINE, { href: "/leads", label: "Lead gen", icon: Magnet }, { href: "/packages", label: "Packages", icon: Package }, { href: "/contracts", label: "Contracts", icon: FileSignature }] },
  { key: "delivery", label: "Delivery", items: [{ href: "/onboarding", label: "Onboarding", icon: ClipboardCheck, area: "onboarding" }, { href: "/clients", label: "Clients", icon: ContactRound, area: "clients" }, CONTENT] },
  { key: "agency", label: "Agency", items: [{ href: "/money", label: "Money", icon: Wallet, area: "money", admin: true }, { href: "/team", label: "Team", icon: Users, area: "team" }] },
];
/** What a count means, for people who can't see the page it belongs to. */
const MEANS: Record<string, string> = { "/": "need you", "/pipeline": "in progress", "/contracts": "waiting for a signature", "/onboarding": "starting", "/content": "with changes asked", "/money": "late" };
const inArea = (path: string, area: keyof typeof AREA) => AREA[area].some((t) => { const p = t.href.split("?")[0]; return path === p || path.startsWith(`${p}/`); });

type Props = { agencies: { id: string; name: string }[]; current: string; me: string; isAdmin: boolean; user: string; sandbox: boolean; failed: number; counts: Record<string, number>; shut: string[]; faces: FaceMap; clients: { id: string; name: string; color: number }[]; leads: string[]; children: ReactNode };

/** The menu on the left and the page beside it, on a sheet of its own. */
export function Shell({ agencies, current, me, isAdmin, user, sandbox, failed, counts, shut: closed, faces, clients, leads, children }: Props) {
  const path = usePathname(), phone = usePhone(), [open, setOpen] = useState(false), [folded, setFolded] = useState(closed), agency = agencies.find((a) => a.id === current) ?? agencies[0], pinned = clients.find((c) => path === `/clients/${c.id}`), lead = leads.some((id) => path === `/clients/${id}`);
  const row = (on: boolean) => cn("flex h-7 w-full items-center gap-[9px] rounded-[7px] px-2 text-[13px] leading-[18px] font-medium text-muted-foreground outline-none hover:bg-accent/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring max-md:h-9", on && "bg-accent text-foreground hover:bg-accent");
  const shut = () => setOpen(false), fold = (k: string) => { const next = folded.includes(k) ? folded.filter((x) => x !== k) : [...folded, k]; document.cookie = `nav-shut=${next.join(".")}; path=/; max-age=31536000; samesite=lax`; setFolded(next); };
  const isOn = (l: Link_) => (l.href === "/pipeline" && lead) || (!lead && !pinned && (l.area ? inArea(path, l.area) : path === l.href)), groups = GROUPS.map((g) => ({ ...g, items: g.items.filter((l) => !l.admin || isAdmin) }));
  const pages = [...groups.flatMap((g) => g.items.flatMap((l): { href: string; label: string; area: string }[] => (l.area ? AREA[l.area].map((t) => ({ ...t, area: l.label })) : [{ href: l.href, label: l.label, area: g.label ?? l.label }]))), ...(isAdmin ? AREA.settings.map((t) => ({ ...t, area: "Settings" })) : [])];
  const num = (href: string) => (counts[href] > 0 ? <span className="ml-auto text-xs text-faint tabular-nums">{counts[href]}<span className="sr-only"> {MEANS[href]}</span></span> : null);
  const head = (k: string, text: string) => <button type="button" onClick={() => fold(k)} aria-expanded={!folded.includes(k)} aria-controls={`nav-${k}`} className="flex h-8 w-full items-center gap-1 rounded-[7px] px-2 pt-2 pb-1 text-xs text-faint outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">{text}<ChevronDown aria-hidden className={cn("size-3 transition-transform", folded.includes(k) && "-rotate-90")} /></button>;
  const bar = (l: Link_) => { const on = isOn(l), n = l.href === "/pipeline" ? 0 : counts[l.href]; return <Link key={l.href} href={l.href} aria-current={on ? "page" : undefined} className={cn("flex h-[58px] flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground", on && "text-brand")}><span className="relative"><l.icon className="size-5" />{n > 0 && <span className="absolute -top-1.5 -right-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[10px] leading-none text-white tabular-nums">{n}</span>}</span>{l.label}</Link>; };
  const button = "flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-input bg-popover text-[13px] leading-[18px] font-medium shadow-raised outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <Faces value={faces}><div className="bg-canvas md:flex md:h-screen md:overflow-hidden">
      {open && <div className="fixed inset-0 z-40 bg-scrim md:hidden" onClick={shut} />}
      <nav aria-label="Main" className={cn("fixed inset-y-0 left-0 z-50 flex w-[288px] flex-col bg-canvas px-3 pt-3 pb-2.5 md:static md:z-auto md:flex md:w-60 md:shrink-0", !open && "hidden")}>
        <div className="flex items-center gap-1"><DropdownMenu><DropdownMenuTrigger aria-label={`${agency?.name}, logged in as ${user}`} className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-[7px] px-1.5 outline-none hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring"><Logo name={agency?.name ?? "C"} size={22} /><span className="truncate text-[13px] font-semibold">{agency?.name}</span><ChevronDown aria-hidden className="size-3 shrink-0 text-faint" /></DropdownMenuTrigger>
            <DropdownMenuContent className="min-w-[230px]"><DropdownMenuLabel className="flex items-center gap-2 text-[13px] font-medium"><Person name={user} size={20} /><span className="truncate">{user}</span></DropdownMenuLabel><ThemePicker /><DropdownMenuSeparator />
              {agencies.length > 1 && <>{agencies.map((a) => <DropdownMenuItem key={a.id} onSelect={() => void switchAgency(a.id)}>{a.id === current ? <Logo name={a.name} size={18} /> : <span aria-hidden className="grid size-[18px] place-items-center rounded-[5px] bg-secondary text-[10px]">{a.name[0]}</span>}{a.name}</DropdownMenuItem>)}<DropdownMenuSeparator /></>}
              {isAdmin && <DropdownMenuItem asChild><Link href="/settings" onClick={shut}><Settings />Agency settings</Link></DropdownMenuItem>}<DropdownMenuItem onSelect={() => void logout()}><LogOut />Log out</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
          {phone === false && <Bell />}<button className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground md:hidden" aria-label="Close menu" onClick={shut}><X className="size-5" /></button></div>
        <div className="flex gap-1.5 pt-2 pb-2.5"><CreateMenu me={me} isAdmin={isAdmin} align="start" className={button}><Plus className="size-4" />Create</CreateMenu><button type="button" onClick={() => { shut(); openSearch(); }} title="Search, or press ⌘K" className={button}><Magnifier className="size-3.5" />Search</button></div>
        <div className="-mx-3 min-h-0 flex-1 overflow-y-auto px-3 pb-2 [scrollbar-width:thin]">
          {groups.map((g) => <div key={g.key}>{g.label && head(g.key, g.label)}<div id={`nav-${g.key}`} hidden={!!g.label && folded.includes(g.key)}>{g.items.map((l) => <Link key={l.href} href={l.href} onClick={shut} aria-current={isOn(l) ? "page" : undefined} className={row(isOn(l))}><l.icon className="size-4" />{l.label}{num(l.href)}</Link>)}</div></div>)}
          {clients.length > 0 && <div>{head("clients", "Your clients")}<div id="nav-clients" hidden={folded.includes("clients")}>{clients.map((c) => <Link key={c.id} href={`/clients/${c.id}`} onClick={shut} aria-current={path === `/clients/${c.id}` ? "page" : undefined} className={row(path === `/clients/${c.id}`)}><Avatar name={c.name} color={c.color} size={16} /><span className="truncate">{c.name}</span></Link>)}</div></div>}</div>
        <div className="pt-1.5">
          {sandbox && (isAdmin ? <Link href="/settings?view=integrations" onClick={shut} title="Emails and payments are practice until you connect your own accounts" className={row(false)}><span aria-hidden className="mx-1 size-2 shrink-0 rounded-full bg-[var(--dot-amber)]" />Test mode<span className="ml-auto text-[13px] text-faint">Connect</span></Link> : <p className="flex items-center gap-[9px] px-2 py-1 text-xs text-faint"><span aria-hidden className="mx-1 size-2 shrink-0 rounded-full bg-[var(--dot-amber)]" />Test mode, nothing is real yet</p>)}
          {isAdmin && <Link href="/settings" onClick={shut} aria-current={path === "/settings" ? "page" : undefined} className={row(path === "/settings")}><Settings className="size-4" />Settings{failed > 0 && <span className="ml-auto flex items-center gap-1.5 text-xs text-bad" title="Automatic steps that didn't run"><span aria-hidden className="size-[7px] rounded-full bg-[var(--dot-red)]" />{failed}</span>}</Link>}
        </div>
      </nav>
      <div className="min-w-0 bg-background max-md:min-h-screen md:my-2 md:mr-2 md:flex-1 md:overflow-hidden md:rounded-xl md:border">{children}</div>
      <nav aria-label="Shortcuts" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden">
        {bar(HOME)}{bar(PIPELINE)}
        <CreateMenu me={me} isAdmin={isAdmin} side="top" align="center" className="flex h-[58px] flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"><Plus className="size-5" />Create</CreateMenu>
        {bar(CONTENT)}
        <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" className="flex h-[58px] flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground"><MoreHorizontal className="size-5" />More</button>
      </nav>
      <Search me={me} pages={pages} clients={clients} isAdmin={isAdmin} />
    </div></Faces>
  );
}
