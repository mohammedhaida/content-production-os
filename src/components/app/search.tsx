"use client";

import { ArrowUpRight, Plus, Receipt, Search as Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { createRecord } from "@/app/actions/records";
import { search, type Found } from "@/app/actions/search";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useAction } from "./bits";
import { Avatar } from "./kit";

const NONE: Found = { clients: [], others: [] };
type Row = { key: string; group: string; title: string; hint?: string; icon: ReactNode; go: () => void };
const Square = ({ children }: { children: ReactNode }) => <span className="grid size-7 shrink-0 place-items-center rounded-md bg-secondary text-xs text-muted-foreground [&_svg]:size-3.5">{children}</span>;

export function Search({ pages, clients, isAdmin }: { pages: { href: string; label: string; area: string }[]; clients: { id: string; name: string; color: number }[]; isAdmin: boolean }) {
  const [open, setOpen] = useState(false), [q, setQ] = useState(""), [result, setFound] = useState<Found & { q: string }>({ q: "", ...NONE }), [at, setAt] = useState(0);
  const router = useRouter(), { run } = useAction();
  const long = q.trim().length > 1, found = long ? result : NONE, busy = long && result.q !== q;
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); } };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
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
  if (term.length < 2) for (const c of clients) rows.push({ key: c.id, group: "Your clients", title: c.name, hint: "Open client", icon: <Avatar name={c.name} color={c.color} />, go: to(`/clients/${c.id}`) });
  for (const c of found.clients) rows.push({ key: c.id, group: "Client", title: c.title, hint: c.hint, icon: <Avatar name={c.title} color={c.client!.color} />, go: to(c.href) });
  if (one) {
    const g = `Do something for ${one.title}`;
    rows.push({ key: "post", group: g, title: "Create a post", hint: "Content", icon: <Square><Plus /></Square>, go: () => { close(false); run(() => createRecord("content", { client_id: one.id }), { then: (id) => router.push(`/content/${id}`) }); } });
    if (isAdmin) rows.push({ key: "inv", group: g, title: "Contract and invoices", hint: "Money", icon: <Square><Receipt /></Square>, go: to(`/clients/${one.id}?tab=money`) });
    rows.push({ key: "portal", group: g, title: "See their portal as they see it", hint: "Client portal", icon: <Square><ArrowUpRight /></Square>, go: to(`/portal/${one.id}`) });
  }
  for (const x of found.others) rows.push({ key: x.id, group: one ? `Found in ${one.title}` : "Found", title: x.title, hint: x.hint, icon: <Square>{x.title.replace(/[^\p{L}\p{N}]/gu, "")[0]?.toUpperCase()}</Square>, go: to(x.href) });
  for (const p of pages.filter((p) => !term || `${p.label} ${p.area}`.toLowerCase().includes(term))) rows.push({ key: p.href, group: "Go to", title: p.label, hint: p.area === p.label ? undefined : p.area, icon: <Square>{p.label[0]}</Square>, go: to(p.href) });
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") { e.preventDefault(); if (!busy) rows[at]?.go(); }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const n = (at + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % Math.max(1, rows.length); setAt(n); document.getElementById(`hit-${n}`)?.scrollIntoView({ block: "nearest" }); }
  };
  return <>
    <button onClick={() => setOpen(true)} className="flex h-9 w-full items-center gap-2 rounded-lg border bg-card px-2.5 text-[13px] text-faint hover:text-foreground"><Icon className="size-4" />Search or jump to<kbd className="ml-auto font-sans text-xs">⌘K</kbd></button>
    <Dialog open={open} onOpenChange={close}>
      <DialogContent showCloseButton={false} className="top-[12vh] max-h-[76vh] translate-y-0 grid-rows-[auto_1fr] gap-0 overflow-hidden p-0 sm:max-w-[640px]">
        <DialogTitle className="sr-only">Search</DialogTitle><DialogDescription className="sr-only">Find a client, a post or a page.</DialogDescription>
        <div className="flex items-center gap-3 border-b px-5"><input autoFocus role="combobox" aria-expanded aria-controls="hits" aria-activedescendant={rows.length ? `hit-${at}` : undefined} aria-label="Search" value={q} onChange={(e) => type(e.target.value)} onKeyDown={keys} placeholder="Search clients, posts, invoices, pages" className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-faint" /><span className="text-xs text-faint">Esc to close</span></div>
        <ul id="hits" role="listbox" aria-label="Results" className="overflow-y-auto p-2">
          {rows.map((r, i) => <li key={r.group + r.key} role="presentation">{r.group !== rows[i - 1]?.group && <div className="px-3 pt-3 pb-1.5 text-xs text-faint">{r.group}</div>}
            <div id={`hit-${i}`} role="option" aria-selected={i === at} onMouseMove={() => i !== at && setAt(i)} onClick={r.go} className={cn("flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2", i === at && "bg-secondary")}>{r.icon}<span className="min-w-0 truncate">{r.title}</span><span className="ml-auto shrink-0 text-[13px] text-faint">{r.hint}</span></div></li>)}
          {!rows.length && <li className="px-3 py-6 text-muted-foreground">{busy ? "Searching" : `Nothing found for “${q}”.`}</li>}
        </ul>
      </DialogContent>
    </Dialog>
  </>;
}
