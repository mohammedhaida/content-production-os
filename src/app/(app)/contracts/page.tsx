import { ClipboardCheck, FileSignature } from "lucide-react";
import Link from "next/link";
import { AutoRefresh, RemindButton } from "@/components/app/bits";
import { ContractBody } from "@/components/app/contract-body";
import { SendContractButton } from "@/components/app/contract-dialog";
import { ContractTracker } from "@/components/app/contract-tracker";
import { SearchBox } from "@/components/app/filters";
import { Blank, ClientName, Stat, Stats, Table } from "@/components/app/kit";
import { PageShell, Section } from "@/components/app/page";
import { Drawer } from "@/components/app/panel";
import { Pill } from "@/components/app/tag";
import { Button } from "@/components/ui/button";
import { contractText, type Terms } from "@/lib/contract-text";
import { loadTrack } from "@/lib/contract-track";
import { list, record, type Search } from "@/lib/data";
import { count, daysTo, isoDay, monthName, plainMoney, shortDay } from "@/lib/format";
import type { Tone } from "@/lib/look";
import { workspace } from "@/lib/needs";
import { admin, must } from "@/lib/supabase/admin";
import { userDb } from "@/lib/supabase/server";
import { finds } from "@/lib/words";

export const metadata = { title: "Contracts" };
export default async function Contracts({ searchParams }: { searchParams: Search }) {
  const { open, view: v, q } = await searchParams, view = v === "waiting" || v === "signed" ? v : "all", [{ m, clients }, rows, row] = await Promise.all([workspace(), list("contracts", (q) => q.order("sent_at", { ascending: false, nullsFirst: true })), record("contracts", open)]);
  const waiting = rows.filter((r) => ["Preparing", "Sent"].includes(r.status as string)), month = isoDay().slice(0, 7), signed = rows.filter((r) => r.status === "Signed"), now = signed.filter((r) => String(r.signed_at).startsWith(month)), sum = (l: typeof rows) => l.reduce((a, r) => a + ((r.monthly_retainer_cents as number) ?? 0), 0);
  const [track, agency, seen] = await Promise.all([row ? loadTrack(m.agencyId, row.id) : null, row && !row.body ? (await userDb()).from("agencies").select("contract_template").eq("id", m.agencyId).single().then((r) => r.data) : null,
    waiting.length ? admin().from("contract_events").select("contract_id").eq("agency_id", m.agencyId).eq("kind", "viewed").in("contract_id", waiting.slice(0, 100).map((r) => r.id)).then(must) : []]);
  const took = signed.filter((r) => r.sent_at && r.signed_at).map((r) => (Date.parse(r.signed_at as string) - Date.parse(r.sent_at as string)) / 86400_000), avg = took.length ? Math.max(1, Math.round(took.reduce((a, b) => a + b, 0) / took.length)) : 0, oldest = waiting.filter((r) => r.sent_at).at(-1);
  const by = (id: unknown) => clients.find((c) => c.id === id), shown = rows.filter((r) => (view === "all" || (view === "signed" ? r.status === "Signed" : waiting.includes(r))) && finds(q, by(r.client_id)?.name, r.name)), wait = (r: (typeof rows)[number]) => (r.sent_at ? -daysTo(r.sent_at as string) : 0);
  const say = (r: (typeof rows)[number]): [string, Tone] => { const n = wait(r), d = r.signed_at as string; if (r.status === "Signed") return [daysTo(d) === 0 ? "Signed today" : `Signed ${shortDay(d)}`, "good"]; if (r.status === "Sent") return [`${seen.some((e) => e.contract_id === r.id) ? "Opened" : "Not opened"}${n ? `, ${count(n, "day")}` : ", sent today"}`, n >= 7 ? "bad" : "warn"]; return [String(r.status), r.status === "Declined" ? "bad" : "neutral"]; };
  const at = (k: string) => { const p = new URLSearchParams(); if (k !== "all") p.set("view", k); if (q) p.set("q", String(q)); return `/contracts${p.size ? `?${p}` : ""}`; }, here = at(view), see = (id: string) => `${here}${here.includes("?") ? "&" : "?"}open=${id}`;
  return (
    <PageShell icon={FileSignature} title="Contracts" sub="Who signed, who opened it and who needs a nudge" actions={m.isAdmin && <SendContractButton />} tabs={[["all", "All"], ["waiting", "Waiting"], ["signed", "Signed"]].map(([k, label]) => ({ href: at(k), label }))} current={here} tools={<SearchBox label="Search" />}>
      <AutoRefresh active={rows.some((r) => r.status === "Preparing")} />
      <Stats three><Stat label="Waiting for a signature" value={waiting.length} sub={oldest ? `${by(oldest.client_id)?.name ?? "Client"}, ${wait(oldest) ? count(wait(oldest), "day") : "sent today"}` : "Nothing out right now"} /><Stat label={`Signed in ${monthName(month)}`} value={now.length} sub={`${plainMoney(sum(now))} a month`} /><Stat label="Time to sign" value={avg ? count(avg, "day") : "None yet"} sub={avg ? "on average" : "Shows after the first signature"} /></Stats>
      {shown.length ? <Table label="Contracts" cols={[{ label: "Client" }, { label: "Package", hide: true }, { label: "Monthly", right: true }, { label: "Status" }, { label: "Sent", hide: true }, { label: "", right: true }]} rows={shown.map((r) => { const c = by(r.client_id), [text, tone] = say(r);
        return { key: r.id, cells: [<ClientName key="c" id={c?.id} name={c?.name ?? String(r.name)} color={c?.color} />, String((r.terms as { package?: string } | null)?.package ?? "Custom"), <span key="m" className="text-foreground tabular-nums">{plainMoney(r.monthly_retainer_cents as number)}</span>, <Pill key="s" tone={tone}>{text}</Pill>, shortDay(r.sent_at as string | null),
          r.status === "Sent" && m.isAdmin && wait(r) > 0 ? <RemindButton key="a" label="Send reminder" what="contract" id={r.id} client={c?.name} to={(r.sent_to as string) || c?.email} name={c?.contact_name} why={`Their contract has been waiting for ${count(wait(r), "day")}.`} /> : <Button key="a" variant="ghost" asChild><Link href={see(r.id)} scroll={false} aria-label={`View the contract for ${c?.name ?? r.name}`}>View</Link></Button>] }; })} />
        : rows.length ? <Blank title="No contracts match">Try another name.</Blank> : <Blank icon={ClipboardCheck} title="No contracts yet" action={m.isAdmin && <SendContractButton label="Send your first contract" />}>Pick a client and a package. They get it by email and sign online.</Blank>}
      {row && <Drawer key={row.id} id={row.id} name={String(row.name)}>
        <div><h2 className="text-[22px] leading-7 font-semibold tracking-[-0.015em]">{String(row.name)}</h2><Link href={`/clients/${row.client_id}`} className="text-brand hover:underline">Open {by(row.client_id)?.name ?? "client"}</Link></div>
        <ContractTracker id={row.id} initial={track} isAdmin={m.isAdmin} />
        <Section title="What they agreed to"><ContractBody text={String(row.body || contractText(agency?.contract_template, row.terms as unknown as Terms))} className="text-[13px] leading-[18px]" /></Section>
      </Drawer>}
    </PageShell>
  );
}
