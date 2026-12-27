"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { deleteRecord, updateField, type Result } from "@/app/actions/records";
import { remind, type Reminder } from "@/app/actions/remind";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { EntityKey } from "@/lib/entities";

const none = () => () => {};
/** False during server rendering, so dates can switch to the visitor's own time zone without a mismatch. */
export const useMounted = () => useSyncExternalStore(none, () => true, () => false);

export function LocalTime({ iso, short }: { iso: string; short?: boolean }) {
  const on = useMounted();
  return <time dateTime={iso}>{on ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", ...(short ? {} : { year: "numeric" }), hour: "numeric", minute: "2-digit" }) : ""}</time>;
}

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

export function ActionButton({ action, children, success, confirm, variant = "outline", size = "sm", title }: {
  action: () => Promise<Result<unknown>>; children: ReactNode; success?: string; confirm?: string; variant?: "default" | "outline" | "ghost" | "destructive"; size?: "sm" | "xs" | "default"; title?: string;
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
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setOpen(false)}>Go back</Button>
          <Button variant={variant === "destructive" ? "destructive" : "default"} disabled={pending} onClick={go}>{children}</Button></div>
      </DialogContent>
    </Dialog>
  );
}

export function CopyButton({ text, label = "Copy", size = "xs", variant = "outline" }: { text: string; label?: string; size?: "xs" | "sm" | "default"; variant?: "outline" | "ghost" }) {
  return <Button variant={variant} size={size} onClick={() => navigator.clipboard.writeText(text).then(() => toast.success("Copied"), () => toast.error("Couldn't copy"))}>{label}</Button>;
}

/** Emails the client after a confirmation that says who gets it. */
export const RemindButton = ({ what, id, label, to, variant = "outline", size = "sm" }: { what: Reminder; id: string; label: string; to?: string | null; variant?: "default" | "outline" | "ghost"; size?: "sm" | "default" }) =>
  <ActionButton variant={variant} size={size} success="Reminder sent" title="Send a reminder?" confirm={`${to || "The client"} gets an email with a link ${{ contract: "to sign the contract", invoice: "to pay the invoice", review: "to the posts waiting for approval", form: "to the onboarding form" }[what]}.`} action={() => remind(what, id)}>{label}</ActionButton>;

/** Moves a record to another status with one click. */
export const StatusButton = ({ entity, id, field = "status", to, children, variant = "default", size = "default", confirm, success }: { entity: EntityKey; id: string; field?: string; to: string; children: ReactNode; variant?: "default" | "outline" | "ghost" | "destructive"; size?: "sm" | "xs" | "default"; confirm?: string; success?: string }) =>
  <ActionButton variant={variant} size={size} confirm={confirm} success={success} action={() => updateField(entity, id, field, to)}>{children}</ActionButton>;

export function DeleteButton({ entity, id, name, back }: { entity: EntityKey; id: string; name: string; back: string }) {
  const router = useRouter();
  return <ActionButton variant="ghost" title={`Delete “${name}”?`} confirm="This can't be undone." action={async () => { const r = await deleteRecord(entity, id); if (r.ok) router.push(back); return r; }}>Delete</ActionButton>;
}

export function TaskCheck({ id, name, done }: { id: string; name: string; done: boolean }) {
  const { pending, run } = useAction();
  return <input type="checkbox" aria-label={`Done: ${name}`} checked={done !== pending} disabled={pending} onChange={() => run(() => updateField("tasks", id, "status", done ? "Not started" : "Done"))} className="size-4 shrink-0" />;
}

export function Greeting({ name }: { name: string }) {
  const h = useMounted() ? new Date().getHours() : null;
  return <>{h == null ? "Hello" : h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"}, {name}</>;
}
