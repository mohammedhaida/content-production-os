"use client";

import { ArrowUpRight, CalendarPlus, Clapperboard, FileSignature, Plus, Receipt, Search as Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { createRecord } from "@/app/actions/records";
import { search, type Found } from "@/app/actions/search";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useAction } from "./bits";
import { openContract } from "./contract-dialog";
import { CreateDialogs, type Kind } from "./create-menu";
import { Avatar } from "./kit";

/** Any button can open the search box; the box itself is on the page once. */
export const openSearch = () => { dispatchEvent(new Event("open-search")); };
const NONE: Found = { clients: [], others: [] };
type Row = { key: string; group: string; title: string; hint?: string; icon: ReactNode; go: () => void };
const Square = ({ children }: { children: ReactNode }) => <span className="grid size-5 shrink-0 place-items-center text-xs text-muted-foreground [&_svg]:size-4">{children}</span>;

export function Search({ pages, clients, isAdmin, me }: { me: string; pages: { href: string; label: string; area: string }[]; clients: { id: string; name: string; color: number }[]; isAdmin: boolean }) {
  const [open, setOpen] = useState(false), [q, setQ] = useState(""), [result, setFound] = useState<Found & { q: string }>({ q: "", ...NONE }), [at, setAt] = useState(0);
  const [kind, setKind] = useState<Kind | null>(null), router = useRouter(), { run } = useAction();
  const long = q.trim().length > 1, found = long ? result : NONE, busy = long && result.q !== q;
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); } };
    const show = () => setOpen(true);
    addEventListener("keydown", k); addEventListener("open-search", show); return () => { removeEventListener("keydown", k); removeEventListener("open-search", show); };
  }, []);
  useEffect(() => {
    if (q.trim().length < 2) return;
    let live = true;
    const t = setTimeout(() => void search(q).catch(() => NONE).then((r) => { if (live) setFound({ q, ...r }); }), 140);
    return () => { live = false; clearTimeout(t); };
  }, [q]);
  const type = (v: string) => { setQ(v); setAt(0); };
  const close = (o: boolean) => { setOpen(o); if (!o) type(""); };
  const to = (href: string) => () => { close(false); router.push(href); };
  const term = q.trim().toLowerCase(), one = found.clients.length === 1 ? found.clients[0] : null, rows: Row[] = [];
  const make: { kind: Kind; title: string; icon: ReactNode; admin?: boolean }[] = [{ kind: "content", title: "New post", icon: <Clapperboard /> }, { kind: "contract", title: "Send a contract", icon: <FileSignature />, admin: true }, { kind: "invoice", title: "New invoice", icon: <Receipt />, admin: true }, { kind: "meetings", title: "Schedule a meeting", icon: <CalendarPlus /> }];
  for (const x of make) if ((!x.admin || isAdmin) && !found.clients.length && (!term || x.title.toLowerCase().includes(term))) rows.push({ key: x.kind, group: "Do something", title: x.title, icon: <Square>{x.icon}</Square>, go: () => { close(false); if (x.kind === "contract") openContract(); else setKind(x.kind); } });
  if (term.length < 2) for (const c of clients) rows.push({ key: c.id, group: "Your clients", title: c.name, hint: "Open client", icon: <Avatar name={c.name} color={c.color} size={20} />, go: to(`/clients/${c.id}`) });
  for (const c of found.clients) rows.push({ key: c.id, group: "Client", title: c.title, hint: c.hint, icon: <Avatar name={c.title} color={c.client!.color} size={20} />, go: to(c.href) });
  if (one) {
    const g = `Do something for ${one.title}`;
    rows.push({ key: "post", group: g, title: "Create a post", hint: "Content", icon: <Square><Plus /></Square>, go: () => { close(false); run(() => createRecord("content", { client_id: one.id }), { then: (id) => router.push(`/content/${id}`) }); } });
    if (isAdmin) rows.push({ key: "inv", group: g, title: "Contract and invoices", hint: "Money", icon: <Square><Receipt /></Square>, go: to(`/clients/${one.id}?tab=money`) });
    rows.push({ key: "portal", group: g, title: "See their portal as they see it", hint: "Client portal", icon: <Square><ArrowUpRight /></Square>, go: to(`/portal/${one.id}`) });
  }
  for (const x of found.others) rows.push({ key: x.id, group: one ? `Found in ${one.title}` : "Found", title: x.title, hint: x.hint, icon: <Square>{x.title.replace(/[^\p{L}\p{N}]/gu, "")[0]?.toUpperCase()}</Square>, go: to(x.href) });
  for (const p of pages.filter((p) => !term || `${p.label} ${p.area}`.toLowerCase().includes(term))) rows.push({ key: p.href, group: "Go to", title: p.label, hint: p.area === p.label ? undefined : p.area, icon: <Square><ArrowUpRight /></Square>, go: to(p.href) });
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") { e.preventDefault(); if (!busy) rows[at]?.go(); }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const n = (at + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % Math.max(1, rows.length); setAt(n); document.getElementById(`hit-${n}`)?.scrollIntoView({ block: "nearest" }); }
  };
  return <>
    <Dialog open={open} onOpenChange={close}>
      <DialogContent showCloseButton={false} className="top-[12vh] max-h-[76vh] translate-y-0 grid-rows-[auto_1fr] gap-0 overflow-hidden p-0 sm:max-w-[640px]">
        <DialogTitle className="sr-only">Search</DialogTitle><DialogDescription className="sr-only">Find a client, a post or a page.</DialogDescription>
        <div className="flex items-center gap-2.5 border-b px-5"><Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" /><input autoFocus role="combobox" aria-expanded aria-controls="hits" aria-activedescendant={rows.length ? `hit-${at}` : undefined} aria-label="Search" value={q} onChange={(e) => type(e.target.value)} onKeyDown={keys} placeholder="Find a client, a post or a page" className="h-[54px] min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-faint" /><kbd className="rounded-full border bg-popover px-2 py-0.5 font-sans text-xs text-muted-foreground">Esc</kbd></div>
        <ul id="hits" role="listbox" aria-label="Results" className="overflow-y-auto p-2">
          {rows.map((r, i) => <li key={r.group + r.key} role="presentation">{r.group !== rows[i - 1]?.group && <div className="px-3 pt-3 pb-1.5 text-xs text-faint">{r.group}</div>}
            <div id={`hit-${i}`} role="option" aria-selected={i === at} onMouseMove={() => i !== at && setAt(i)} onClick={r.go} className={cn("flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 font-medium", i === at && "bg-secondary")}>{r.icon}<span className="min-w-0 truncate">{r.title}</span><span className="ml-auto shrink-0 text-[13px] font-normal text-faint">{r.hint}</span></div></li>)}
          {!rows.length && <li className="px-3 py-6 text-muted-foreground">{busy ? "Searching" : `Nothing found for “${q}”.`}</li>}
        </ul>
      </DialogContent>
    </Dialog>
    <CreateDialogs me={me} kind={kind} setKind={setKind} />
  </>;
}
