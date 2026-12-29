"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { scheduleMeeting } from "@/app/actions/meetings";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { entity } from "@/lib/entities";
import { label } from "@/lib/look";
import { useAction, useOpen } from "./bits";
import { useOptions, type Options } from "./options";

type Props = { defaults: Record<string, unknown>; open: boolean; onOpenChange: (open: boolean) => void; goto?: string };
export function ScheduleDialog({ defaults, open, onOpenChange, goto }: Props) {
  const { data, error } = useOptions(open);
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent onInteractOutside={(e) => e.preventDefault()} className="max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>Schedule a meeting</DialogTitle><DialogDescription>They get an invite by email with the call link.</DialogDescription></DialogHeader>
    {error ? <p role="alert" className="text-bad">This didn&apos;t load. Close it and try again.</p> : !data ? <p role="status" className="py-6 text-muted-foreground">Loading.</p> : <Form o={data} defaults={defaults} goto={goto} close={() => onOpenChange(false)} />}</DialogContent></Dialog>;
}

const select = "h-9 w-full rounded-lg border border-input bg-popover px-3 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25", types = entity("meetings").fields.find((f) => f.key === "type")!.options!;
function Form({ o, defaults, goto, close }: { o: Options; defaults: Record<string, unknown>; goto?: string; close: () => void }) {
  const at = String(defaults.starts_at ?? ""), mail = (id: string) => o.clients.find((c) => c.id === id)?.email ?? "", first = String(defaults.client_id ?? "");
  const [f, set] = useState({ client: first, type: String(defaults.type ?? "Discovery Call"), day: at.slice(0, 10), time: at.slice(11, 16) || "10:00", url: "", email: mail(first) }), { pending, run } = useAction(), { href } = useOpen(), router = useRouter();
  const on = (k: keyof typeof f) => (e: { target: { value: string } }) => set({ ...f, [k]: e.target.value });
  const send = () => run(() => scheduleMeeting({ client_id: f.client, type: f.type, name: [o.clients.find((c) => c.id === f.client)?.name, label(f.type)].filter(Boolean).join(": "), starts_at: f.day ? new Date(`${f.day}T${f.time || "10:00"}`).toISOString() : "", call_url: f.url, email: f.email, zone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
    { then: (r) => { close(); if (r) toast.success(r.note, { action: { label: "Open", onClick: () => router.push(goto ? `${goto}?open=${r.id}` : href(r.id), { scroll: false }) } }); } });
  return <form className="space-y-3.5" onSubmit={(e) => { e.preventDefault(); send(); }}>
    <div className="space-y-1.5"><Label htmlFor="m-client">Client or lead</Label><select id="m-client" value={f.client} onChange={(e) => set({ ...f, client: e.target.value, email: mail(e.target.value) })} className={select}><option value="">Nobody, just us</option>{o.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
    <div className="space-y-1.5"><Label htmlFor="m-type">What for</Label><select id="m-type" value={f.type} onChange={on("type")} className={select}>{types.map((t) => <option key={t} value={t}>{label(t)}</option>)}</select></div>
    <div className="grid grid-cols-2 gap-3"><div className="space-y-1.5"><Label htmlFor="m-day">Day</Label><Input id="m-day" type="date" value={f.day} onChange={on("day")} /></div><div className="space-y-1.5"><Label htmlFor="m-time">Time</Label><Input id="m-time" type="time" value={f.time} onChange={on("time")} /></div></div>
    <div className="space-y-1.5"><Label htmlFor="m-url">Call link (optional)</Label><Input id="m-url" type="url" value={f.url} onChange={on("url")} placeholder="https://meet.google.com/..." /></div>
    <div className="space-y-1.5"><Label htmlFor="m-email">Send the invite to</Label><Input id="m-email" type="email" value={f.email} onChange={on("email")} placeholder="name@company.com" /><p className="text-xs text-faint">{f.day ? "Leave empty to add the meeting without an email." : "Without a day, the meeting waits under “Needs a date” and no email goes out."}</p></div>
    <div className="flex justify-end gap-2 pt-1.5"><Button type="button" variant="ghost" onClick={close}>Cancel</Button><Button disabled={pending}>{pending ? "Scheduling" : "Schedule meeting"}</Button></div></form>;
}
