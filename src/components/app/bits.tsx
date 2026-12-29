"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { deleteRecord, updateField, type Result } from "@/app/actions/records";
import { remind } from "@/app/actions/remind";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { EntityKey } from "@/lib/entities";
import { reminderText, type Reminder } from "@/lib/remind-text";

type Look = "default" | "outline" | "ghost" | "soft";
const none = () => () => {};
/** False during server rendering, so dates can switch to the visitor's own time zone without a mismatch. */
export const useMounted = () => useSyncExternalStore(none, () => true, () => false);

export function LocalTime({ iso, short }: { iso: string; short?: boolean }) {
  const on = useMounted(), d = new Date(iso), day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), n = on && short ? Math.round((day(new Date()) - day(d)) / 86400_000) : 9;
  if (n === 0 || n === 1) return <time dateTime={iso}>{n ? "Yesterday" : "Today"}, {d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</time>;
  return <time dateTime={iso}>{on ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", ...(short ? {} : { year: "numeric" }), hour: "numeric", minute: "2-digit" }) : ""}</time>;
}

/** Only the hour, or only today's date, for whoever is looking. */
export function Clock({ iso }: { iso: string }) { const on = useMounted(); return <time dateTime={iso}>{on ? new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : ""}</time>; }
export function LocalDay({ iso }: { iso: string }) { const on = useMounted(); return <time dateTime={iso}>{on ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : ""}</time>; }
/** "Tuesday at 10:00 AM" within a week, the date after that. */
export function LocalWhen({ iso }: { iso: string }) {
  const on = useMounted(), d = new Date(iso);
  if (!on) return <time dateTime={iso} />;
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), n = Math.round((day(d) - day(new Date())) / 86400_000);
  return <time dateTime={iso}>{n === 0 ? "Today" : n === 1 ? "Tomorrow" : d.toLocaleDateString("en-US", n > 1 && n < 7 ? { weekday: "long" } : { month: "long", day: "numeric" })} at {d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</time>;
}
export function Today() { const on = useMounted(); return <>{on ? new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) : "Today"}</>; }

export function Greeting({ name }: { name: string }) { const on = useMounted(), h = on ? new Date().getHours() : 0; return <>{!on ? "Hello" : h < 5 ? "Hello" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"}, {name}</>; }

/** Runs a server action and reports the outcome. */
export function useAction() {
  const [pending, start] = useTransition();
  const run = <T,>(fn: () => Promise<Result<T>>, opts: { success?: string; then?: (data: T | undefined) => void } = {}) =>
    start(async () => {
      const r = await fn().catch(() => ({ ok: false as const, error: "Connection problem. Please try again." }));
      if (!r.ok) return void toast.error(r.error);
      if (opts.success) toast.success(opts.success);
      opts.then?.(r.data);
    });
  return { pending, run };
}

/** "2 hours ago" today, the day after that. */
export function When({ iso }: { iso: string }) {
  const on = useMounted();
  if (!on) return <time dateTime={iso} />;
  const d = new Date(iso), min = Math.floor((new Date().getTime() - d.getTime()) / 60_000), day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), n = Math.round((day(new Date()) - day(d)) / 86400_000);
  return <time dateTime={iso}>{min < 1 ? "just now" : min < 60 ? `${min} min ago` : n <= 0 ? `${Math.floor(min / 60)} ${min < 120 ? "hour" : "hours"} ago` : n === 1 ? "yesterday" : n < 7 ? `${n} days ago` : d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}</time>;
}

export function useOpen() {
  const path = usePathname(), params = useSearchParams(), router = useRouter();
  const href = (id: string | null) => { const p = new URLSearchParams(params); if (id) p.set("open", id); else p.delete("open"); return `${path}${p.size ? `?${p}` : ""}`; };
  return { href, open: (id: string) => router.push(href(id), { scroll: false }), close: () => router.push(href(null), { scroll: false }), current: params.get("open") };
}

/** Automations run in the background: check for their result while something is in progress. */
export function AutoRefresh({ active, every = 2 }: { active: boolean; every?: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), every * 1000);
    return () => clearInterval(t);
  }, [active, every, router]);
  return null;
}

export function ActionButton({ action, children, success, confirm, variant = "outline", size = "default", title }: {
  action: () => Promise<Result<unknown>>; children: ReactNode; success?: string; confirm?: string; variant?: Look | "destructive"; size?: "sm" | "xs" | "default"; title?: string;
}) {
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const go = () => run(action, { success, then: () => setOpen(false) });
  if (!confirm) return <Button variant={variant} size={size} disabled={pending} onClick={go}>{children}</Button>;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant={variant} size={size}>{children}</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{title ?? <>{children}?</>}</DialogTitle><DialogDescription>{confirm}</DialogDescription></DialogHeader>
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant={variant === "destructive" ? "destructive" : "default"} disabled={pending} onClick={go}>{children}</Button></div>
      </DialogContent>
    </Dialog>
  );
}

export function CopyButton({ text, label = "Copy", size = "xs", variant = "outline" }: { text: string; label?: string; size?: "xs" | "sm" | "default"; variant?: Look }) {
  return <Button variant={variant} size={size} onClick={() => navigator.clipboard.writeText(text).then(() => toast.success("Copied"), () => toast.error("Couldn't copy"))}>{label}</Button>;
}

export type Nudge = { what: Reminder; id: string; client?: string; to?: string | null; name?: string | null; amount?: string | null; due?: string | null; why?: string };
/** Emails the client. The pop-up shows who gets it and what it says, and both can be changed first. */
export function RemindButton({ label, variant = "outline", size = "default", ...n }: Nudge & { label: string; variant?: Look; size?: "sm" | "default" }) {
  const [open, setOpen] = useState(false), { pending, run } = useAction();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant={variant} size={size}>{label}</Button></DialogTrigger>
      <DialogContent><DialogHeader><DialogTitle>{n.client ? `Remind ${n.client}` : "Send a reminder"}</DialogTitle><DialogDescription>{n.why ?? "They get an email with the link in it."}</DialogDescription></DialogHeader>
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); run(() => remind(n.what, n.id, { to: String(f.get("to")), message: String(f.get("message")) }), { success: "Reminder sent", then: () => setOpen(false) }); }}>
          <div className="space-y-1.5"><Label htmlFor="r-to">Send to</Label><Input id="r-to" name="to" required defaultValue={n.to ?? ""} placeholder="name@company.com" /></div>
          <div className="space-y-1.5"><Label htmlFor="r-message">Message</Label><Textarea id="r-message" name="message" required defaultValue={reminderText(n.what, n)} /><p className="text-xs text-faint">The link is added as a button under the message.</p></div>
          <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={pending}>{pending ? "Sending" : "Send reminder"}</Button></div></form>
      </DialogContent>
    </Dialog>
  );
}

/** Moves a record to another status with one click. */
export const StatusButton = ({ entity, id, field = "status", to, children, variant = "default", size = "default", confirm, success }: { entity: EntityKey; id: string; field?: string; to: string; children: ReactNode; variant?: Look | "destructive"; size?: "sm" | "xs" | "default"; confirm?: string; success?: string }) =>
  <ActionButton variant={variant} size={size} confirm={confirm} success={success} action={() => updateField(entity, id, field, to)}>{children}</ActionButton>;

export function DeleteButton({ entity, id, name, back }: { entity: EntityKey; id: string; name: string; back: string }) {
  const router = useRouter();
  return <ActionButton variant="ghost" title={`Delete “${name}”?`} confirm="This can't be undone." action={async () => { const r = await deleteRecord(entity, id); if (r.ok) router.push(back); return r; }}>Delete</ActionButton>;
}

export function TaskCheck({ id, name, done, was = "Not started" }: { id: string; name: string; done: boolean; was?: string }) {
  const { pending, run } = useAction();
  return <input type="checkbox" aria-label={`Done: ${name}`} checked={done !== pending} disabled={pending} onChange={() => run(() => updateField("tasks", id, "status", done ? "Not started" : "Done"), { then: () => { if (!done) toast.success("Task done", { description: name, action: { label: "Undo", onClick: () => run(() => updateField("tasks", id, "status", was)) } }); } })} className="size-5 shrink-0" />;
}
