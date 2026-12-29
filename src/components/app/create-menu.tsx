"use client";

import { CalendarPlus, Clapperboard, FileSignature, ListChecks, Plus, Receipt, UserPlus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { EntityKey } from "@/lib/entities";
import { InvoiceDialog } from "./client-actions";
import { openContract } from "./contract-dialog";
import { NewDialog } from "./new-record";

export type Kind = "clients" | "content" | "tasks" | "meetings" | "contract" | "invoice";
const ITEMS: { kind: Kind; label: string; hint: string; icon: typeof Plus; admin?: boolean }[] = [
  { kind: "clients", label: "Lead or client", hint: "Someone new you're talking to", icon: UserPlus },
  { kind: "content", label: "Post", hint: "An idea or something to make", icon: Clapperboard },
  { kind: "tasks", label: "Task", hint: "For you or your team", icon: ListChecks },
  { kind: "meetings", label: "Meeting", hint: "Put a call on the calendar", icon: CalendarPlus },
  { kind: "contract", label: "Contract", hint: "They sign it online", icon: FileSignature, admin: true },
  { kind: "invoice", label: "Invoice", hint: "For one-off work", icon: Receipt, admin: true },
];

/** The box that opens for whatever was picked. */
export function CreateDialogs({ me, kind, setKind }: { me: string; kind: Kind | null; setKind: (k: Kind | null) => void }) {
  const close = (o: boolean) => { if (!o) setKind(null); }, start: Partial<Record<Kind, Record<string, unknown>>> = { clients: { owner_id: me }, content: { assignee_id: me }, tasks: { assignee_id: me } };
  return <>
    {kind && kind !== "invoice" && kind !== "contract" && <NewDialog key={kind} entity={kind as EntityKey} defaults={start[kind]} open onOpenChange={close} goto={kind === "tasks" || kind === "meetings" ? `/${kind}` : undefined} />}
    {kind === "invoice" && <InvoiceDialog control={{ open: true, onOpenChange: close }} />}
  </>;
}

/** Starts anything from any page, so nobody has to know which page it lives on. */
export function CreateMenu({ me, isAdmin, side = "bottom", align = "end", className, children }: { me: string; isAdmin: boolean; side?: "top" | "bottom"; align?: "center" | "end" | "start"; className: string; children: ReactNode }) {
  const [kind, setKind] = useState<Kind | null>(null);
  return <>
    <DropdownMenu><DropdownMenuTrigger aria-label="Create something new" className={className}>{children}</DropdownMenuTrigger>
      <DropdownMenuContent side={side} align={align} sideOffset={8} className="w-[270px]">{ITEMS.filter((i) => !i.admin || isAdmin).map(({ kind: k, label, hint, icon: Icon }) => <DropdownMenuItem key={k} onSelect={() => (k === "contract" ? openContract() : setKind(k))} className="items-start gap-2.5 py-1.5">
        <Icon aria-hidden className="mt-0.5 size-4" /><span className="min-w-0"><span className="block leading-5 font-medium">{label}</span><span className="block text-xs text-faint">{hint}</span></span></DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>
    <CreateDialogs me={me} kind={kind} setKind={setKind} />
  </>;
}
