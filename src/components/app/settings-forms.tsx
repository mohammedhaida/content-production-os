"use client";

import { useState, type ReactNode } from "react";
import { addWebhook, connect, disconnect, inviteMember, saveAgency, saveWelcome, testWelcome } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Provider } from "@/lib/integrations";
import { ActionButton, CopyButton, useAction } from "./bits";
import { Tag } from "./tag";

const values = (f: HTMLFormElement) => Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, String(v)]));
function F({ name, label, hint, area, ...p }: { name: string; label: string; hint?: string; area?: boolean } & React.ComponentProps<typeof Input>) {
  return <div className="space-y-1.5"><Label htmlFor={`s-${name}`}>{label}</Label>{area ? <Textarea id={`s-${name}`} name={name} defaultValue={p.defaultValue} placeholder={p.placeholder} className="max-h-96" /> : <Input id={`s-${name}`} name={name} {...p} />}{hint && <p className="text-xs text-muted-foreground">{hint}</p>}</div>;
}

export function InviteDialog({ canAddAdmin }: { canAddAdmin: boolean }) {
  const { pending, run } = useAction(), [open, setOpen] = useState(false);
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button>Invite someone</Button></DialogTrigger><DialogContent><DialogHeader><DialogTitle>Invite someone</DialogTitle><DialogDescription>They get an email with a link to log in.</DialogDescription></DialogHeader>
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; run(() => inviteMember(values(f)), { success: "Invite sent", then: () => setOpen(false) }); }}>
      <F name="name" label="Name" required /><F name="email" type="email" label="Email" required />
      <div className="space-y-1.5"><Label htmlFor="s-role">Role</Label><select id="s-role" name="role" className="h-10 w-full rounded-lg border border-input bg-card px-2.5"><option value="member">Member: clients and content</option>{canAddAdmin && <option value="admin">Admin: also money and settings</option>}</select></div>
      <div className="flex justify-end"><Button disabled={pending}>Send invite</Button></div></form></DialogContent></Dialog>;
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => <section className="space-y-4"><h2 className="text-base font-semibold">{title}</h2>{children}</section>;
export function AgencyForm({ a, bookingBase, template }: { a: Record<string, string | number | null>; bookingBase: string; template: string }) {
  const { pending, run } = useAction(), d = (k: string) => a[k] ?? "";
  return <form className="grid gap-x-12 gap-y-9 lg:grid-cols-2" onSubmit={(e) => { e.preventDefault(); const v = values(e.currentTarget); run(() => saveAgency(v), { success: "Saved" }); }}>
    <div className="space-y-9">
      <Group title="Your agency"><F name="name" label="Agency name" required defaultValue={d("name")} /><F name="slug" label="Booking page address" required defaultValue={d("slug")} hint={`${bookingBase}/${d("slug")}`} />
        <F name="cal_link" label="Cal.com link" defaultValue={d("cal_link")} placeholder="cal.com/you/discovery" hint="Shown on your booking page. Without it, the page shows a simple contact form." /></Group>
      <Group title="Emails to clients"><F name="sender_name" label="Sender name" defaultValue={d("sender_name")} /><F name="sender_email" type="email" label="Sender address" defaultValue={d("sender_email")} hint="Used once Resend is connected. The domain must be verified there." /></Group>
      <Group title="Invoices"><F name="payment_terms_days" type="number" min={0} max={90} label="Payment is due after (days)" required defaultValue={d("payment_terms_days")} /></Group>
    </div>
    <div className="space-y-6"><Group title="Contract template"><F area name="contract_template" label="Text of the contract" defaultValue={d("contract_template") || template} hint="Start a heading with #. The words in {{brackets}} are filled in from the client. Have a lawyer check the text before you use it." /></Group>
      <Button disabled={pending}>Save changes</Button></div></form>;
}

export function WelcomeForm({ agency, message, from, user }: { agency: string; message: string; from: string; user: string }) {
  const { pending, run } = useAction(), [text, setText] = useState(message);
  return <div className="grid gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); run(() => saveWelcome(text), { success: "Saved" }); }}><p className="text-muted-foreground">Sent to every new client as soon as the first invoice is paid.</p>
      <div className="space-y-1.5"><Label htmlFor="welcome">Message</Label><Textarea id="welcome" value={text} onChange={(e) => setText(e.target.value)} placeholder={HELLO} className="min-h-36" /></div>
      <div><div className="text-[13px] text-faint">Sent from</div><p>{from}</p></div><div className="flex gap-2.5"><Button disabled={pending}>Save</Button><Button type="button" variant="outline" disabled={pending} onClick={() => run(() => testWelcome(text), { success: "Test sent to you" })}>Send me a test</Button></div></form>
    <div aria-label="Preview" role="group" className="self-start rounded-xl bg-white p-8 text-[15px] leading-6 text-[#444] sm:p-10"><p className="mb-4 text-[22px] leading-8 font-semibold text-[#111]">Welcome on board, {user}!</p><p className="mb-4 whitespace-pre-wrap">{text || HELLO}</p><p className="mb-4"><b>1. Fill in the onboarding form.</b> It takes about 20 minutes, and everything we make for you builds on it.</p><span className="mb-4 inline-block rounded-lg bg-[#111] px-4 py-2.5 font-medium text-white">Fill in the form</span><p><b>2. Open your client portal.</b> You&apos;ll approve content and follow results there.</p><p className="mt-6 border-t border-[#eee] pt-4 text-[13px] text-[#777]">{agency}</p></div></div>;
}
const HELLO = "Thanks for your payment. We're excited to start working with you. Here are your next steps.";

export function Integration({ provider, name, what, connected, info, fields = [], children, oauth }: { provider: Provider; name: string; what: string; connected: boolean; info?: string; fields?: { name: string; label: string; hint?: string; secret?: boolean; placeholder?: string; defaultValue?: string }[]; children?: ReactNode; oauth?: string }) {
  const [open, setOpen] = useState(false), { pending, run } = useAction();
  return <li className="p-4">
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3"><span aria-hidden className="grid size-10 place-items-center rounded-lg bg-secondary font-medium">{name[0]}</span><div className="min-w-48 flex-1"><h3 className="font-medium">{name}</h3><p className="text-muted-foreground">{what}</p></div>{connected && <Tag tone="good">{`Connected${info ? `, ${info}` : ""}`}</Tag>}
      <div className="flex gap-2">{connected && <ActionButton variant="ghost" confirm={`Automations that use ${name} stop working until you connect it again.`} action={() => disconnect(provider)}>Disconnect</ActionButton>}
        {oauth && !connected ? <Button size="sm" asChild><a href={oauth}>Connect with {name}</a></Button> : <Button size="sm" variant={connected ? "outline" : "default"} aria-expanded={open} onClick={() => setOpen(!open)}>{connected ? "Manage" : "Connect"}</Button>}</div></div>
    {open && <div className="mt-4 space-y-4 border-t pt-4">{children}
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const v = values(e.currentTarget); run(() => connect(provider, v), { success: `${name} connected`, then: () => provider !== "cal" && provider !== "documenso" && setOpen(false) }); }}>
        {fields.map(({ secret, ...f }) => <F key={f.name} {...f} type={secret ? "password" : "text"} autoComplete="off" placeholder={f.placeholder ?? (connected && secret ? "Saved. Leave empty to keep it." : undefined)} />)}
        {!(provider === "cal" && connected) && <Button size="sm" disabled={pending}>{pending ? "Checking…" : provider === "cal" ? "Create webhook secret" : "Save and test"}</Button>}</form></div>}
  </li>;
}

export function WebhookForm({ events }: { events: readonly string[] }) {
  const { pending, run } = useAction(), [secret, setSecret] = useState("");
  return <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget, d = new FormData(f); run(() => addWebhook(String(d.get("url")), d.getAll("events").map(String)), { success: "Webhook added", then: (s) => { setSecret(s ?? ""); f.reset(); } }); }}>
    <F name="url" label="Endpoint URL" required placeholder="https://hook.eu2.make.com/…" />
    <details className="text-sm"><summary className="cursor-pointer text-muted-foreground">Only send some events (default: all)</summary><div className="mt-2 grid gap-1 sm:grid-cols-3">{events.map((e) => <label key={e} className="flex items-center gap-2 text-xs"><input type="checkbox" name="events" value={e} />{e}</label>)}</div></details>
    <Button size="sm" disabled={pending}>Add webhook</Button>
    {secret && <p className="flex flex-wrap items-center gap-2 rounded-lg bg-muted p-3 text-sm">Signing secret, shown only once: <code className="break-all">{secret}</code><CopyButton text={secret} /></p>}</form>;
}
