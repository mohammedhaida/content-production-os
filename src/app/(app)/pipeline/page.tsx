import { SquareKanban } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Board, CardMenu } from "@/components/app/board";
import { CopyButton, LocalTime } from "@/components/app/bits";
import { PickBox, SearchBox } from "@/components/app/filters";
import { Avatar, Blank, Lines, Person, Stat, Stats } from "@/components/app/kit";
import { NewButton } from "@/components/app/new-record";
import { NextSteps, type Step } from "@/components/app/next-steps";
import { PageShell, Section } from "@/components/app/page";
import { Tag } from "@/components/app/tag";
import { list, lookups, type Search } from "@/lib/data";
import { env } from "@/lib/env";
import { ago, count, daysTo, dueBy, isoDay, monthName, plainMoney } from "@/lib/format";
import { dotOf, label, type Tone } from "@/lib/look";
import { workspace } from "@/lib/needs";
import { finds } from "@/lib/words";

export const metadata = { title: "Pipeline" };
const COLS = [["Lead Captured", "New lead"], ["Call Booked", "Call booked"], ["Qualified", "Qualified"], ["Contract Sent", "Contract", "Contract Signed"], ["Invoice Sent", "Invoice"], ["Paid - Onboarding", "Onboarding"]] as const;

const END = ["Closed - Active Client", "Lost", "Inactive"];
export default async function Pipeline({ searchParams }: { searchParams: Search }) {
  const { view: v = "board", open, q, owner } = await searchParams, view = v === "active" || v === "closed" ? v : "board";
  if (open) redirect(`/clients/${open}`);
  const [{ m, needs, unpaid }, rows, lk] = await Promise.all([workspace(), list("clients", (q) => q.order("created_at", { ascending: false })), lookups("members", "packages")]);
  type Row = (typeof rows)[number];
  const stages: string[] = COLS.flatMap((c) => [c[0], ...(c[2] ? [c[2]] : [])]), live = rows.filter((r) => stages.includes(r.stage as string)), sum = (l: Row[]) => l.reduce((a, r) => a + ((r.monthly_retainer_cents as number) ?? 0), 0);
  const fits = (r: Row) => finds(q, r.name, r.contact_name, r.email) && (!owner || r.owner_id === owner), shown = live.filter(fits), closed = rows.filter((r) => !live.includes(r) && fits(r)), month = isoDay().slice(0, 7);
  const out = live.filter((r) => /Contract|Invoice/.test(r.stage as string)), signed = rows.filter((r) => String(r.contract_signed_at).startsWith(month));
  const paid = rows.filter((r) => r.first_meeting_at && r.invoice_paid_at).map((r) => (Date.parse(r.invoice_paid_at as string) - Date.parse(r.first_meeting_at as string)) / 86400_000).filter((d) => d >= 0);
  /** What happened last, and how it's going. */
  const say = (r: Row): [React.ReactNode, string, Tone] => {
    const s = r.stage, since = (k: string) => (r[k] ? ago(r[k] as string) : ""), old = (k: string) => (r[k] ? -daysTo(r[k] as string) : 0), bill = unpaid.find((i) => i.client_id === r.id), call = r.first_meeting_at as string | null;
    if (s === "Call Booked") return call && daysTo(call) < 0 ? [`First call was ${ago(call)}`, "Decide", "warn"] : call ? [<>Call <LocalTime iso={call} short /></>, "On track", "good"] : ["No date for the call yet", "Pick a date", "warn"];
    if (s === "Qualified") return [r.package_id ? `Wants ${lk.packages?.[r.package_id as string]}` : "No package picked yet", "Send contract", "accent"];
    if (s === "Contract Sent") return [`Contract sent ${since("contract_sent_at")}`, "Not signed", old("contract_sent_at") >= 7 ? "bad" : "warn"];
    if (s === "Contract Signed") return [`Signed ${since("contract_signed_at")}`, "Signed", "good"];
    if (s === "Invoice Sent") return [bill?.due_on ? `First invoice due ${dueBy(bill.due_on)}` : `Invoice sent ${since("invoice_sent_at")}`, bill?.status === "Overdue" ? "Late" : "Not paid", bill?.status === "Overdue" ? "bad" : "warn"];
    if (s === "Paid - Onboarding") return r.onboarding_filled_at ? ["Form filled in", "On track", "good"] : [`Form sent ${since("onboarding_sent_at")}`, "No form yet", old("onboarding_sent_at") >= 7 ? "bad" : "warn"];
    return [`Arrived ${since("created_at")}`, "New", "neutral"];
  };
  const inPipe = (id?: string | null) => live.find((r) => r.id === id), dot = (r?: Row) => dotOf(String(r?.stage ?? "Lead Captured"));
  const steps: Step[] = [...needs.filter((n) => inPipe(n.client?.id) && !n.post && n.remind?.what !== "review").map((n) => ({ key: n.key, name: n.client!.name, dot: dot(inPipe(n.client!.id)), text: n.detail.replace(/([^.])$/, "$1."), remind: n.remind, contract: n.contract, link: n.link, button: n.button })),
    ...unpaid.filter((i) => inPipe(i.client_id)?.stage === "Invoice Sent" && i.due_on && daysTo(i.due_on) >= 0 && daysTo(i.due_on) <= 3).map((i) => ({ key: i.id, name: String(inPipe(i.client_id)!.name), dot: dot(inPipe(i.client_id)), text: `Their first invoice, ${plainMoney(i.amount_cents)}, is due ${dueBy(i.due_on!)}.`, link: `/invoices?open=${i.id}`, button: "Open invoice" }))];
  const people = Object.entries(lk.members ?? {}).map(([value, label]) => ({ value, label })), keep = (k: string) => { const p = new URLSearchParams(); if (k !== "board") p.set("view", k); if (q) p.set("q", String(q)); if (owner) p.set("owner", String(owner)); return `/pipeline${p.size ? `?${p}` : ""}`; };
  const a = (n: number, one: string) => `a month, ${count(n, one)}`;
  const face = (r: Row, size = 20) => <Avatar name={String(r.name)} color={r.color as number} size={size} />, owned = (r: Row) => { const who = lk.members?.[r.owner_id as string]; return who ? <Person name={who} /> : <span aria-label="No owner" className="size-[22px] rounded-full border border-dashed border-input" />; };
  const none = live.length ? <Blank title="No leads match">Try another name, or pick Everyone.</Blank> : <Blank icon={SquareKanban} title="No leads yet" action={<><NewButton entity="clients" defaults={{ owner_id: m.id }} label="Add your first lead" /><CopyButton size="default" label="Copy booking link" text={`${env.appUrl}/book/${m.agency.slug}`} /></>}>Add someone you&apos;re talking to, or share your booking link. Everyone who books shows up here.</Blank>;
  return (
    <PageShell icon={SquareKanban} title="Pipeline" sub="Every lead, from first call to first payment" canvas={view === "board"} tabs={[{ href: keep("board"), label: "Board" }, { href: keep("active"), label: "List" }, { href: keep("closed"), label: "Won and lost" }]} current={keep(view)}
      actions={<><span className="max-sm:hidden"><CopyButton size="default" label="Copy booking link" text={`${env.appUrl}/book/${m.agency.slug}`} /></span><NewButton entity="clients" defaults={{ owner_id: m.id }} label="Add lead" /></>}
      tools={<><SearchBox label="Search leads" />{people.length > 1 && <PickBox name="owner" label="Owner" all="Everyone" kind="person" options={people} />}<NextSteps steps={steps} /></>}>
      {view === "board" && <Stats><Stat label="In the pipeline" value={plainMoney(sum(live))} sub={a(live.length, "lead")} /><Stat label="Contract or invoice out" value={plainMoney(sum(out))} sub={a(out.length, "lead")} /><Stat label={`Signed in ${monthName(month)}`} value={plainMoney(sum(signed))} sub={a(signed.length, "contract")} /><Stat label="From call to payment" value={paid.length ? count(Math.round(paid.reduce((x, y) => x + y, 0) / paid.length), "day") : "None yet"} sub={paid.length ? "on average" : ""} /></Stats>}
      {!(view === "closed" ? closed : shown).length ? (view === "closed" ? <Blank title="Nobody here">Leads you win or lose are kept here.</Blank> : none)
        : view === "board" ? <Board entity="clients" group="stage" columns={COLS.map(([key, label, also]) => ({ key, label, match: also ? [key, also] : [key], add: key === "Paid - Onboarding" || /Contract|Invoice/.test(key) ? undefined : <NewButton entity="clients" defaults={{ owner_id: m.id, stage: key }} label={`Add a lead to ${label}`} bare /> }))}
            items={shown.map((r) => { const [text, word, tone] = say(r), name = String(r.name); return { id: r.id, name, value: String(r.stage), node: <div className="p-3"><div className="flex items-center gap-2">{face(r)}<Link href={`/clients/${r.id}`} draggable={false} className="min-w-0 flex-1 truncate font-medium after:absolute after:inset-0 after:rounded-lg">{name}</Link>
              <CardMenu entity="clients" id={r.id} group="stage" name={name} href={`/clients/${r.id}`} moves={COLS.filter(([k, , also]) => k !== r.stage && also !== r.stage).map(([to, label]) => ({ to, label }))} end={{ to: "Lost", label: "Mark as lost" }} /></div>
              <ul className="mt-2 space-y-0.5 text-[13px] leading-[18px] text-muted-foreground"><li className="truncate text-faint">{r.contact_name ? String(r.contact_name) : "No contact yet"}</li><li className={r.monthly_retainer_cents ? "font-medium text-foreground" : "text-faint"}>{r.monthly_retainer_cents ? `${plainMoney(r.monthly_retainer_cents as number)} a month` : "No price yet"}</li><li>{text}</li></ul>
              <div className="mt-2.5 flex items-center justify-between gap-2"><Tag tone={tone}>{word}</Tag>{owned(r)}</div></div> }; })} />
        : (view === "closed" ? [...Map.groupBy(closed, (r) => String(r.stage))].sort(([x], [y]) => END.indexOf(x) - END.indexOf(y)).map(([k, l]) => ({ key: k, title: label(k), l })) : COLS.map(([key, title, also]) => ({ key: key as string, title: title as string, l: shown.filter((r) => r.stage === key || r.stage === also) }))).filter((g) => g.l.length).map((g) => <Section flush key={g.key} title={g.title} mark={g.key} count={g.l.length} note={sum(g.l) ? `${plainMoney(sum(g.l))} a month` : undefined}><Lines>{g.l.map((r) => { const [text, word, tone] = view === "closed" ? [r.contact_name ? String(r.contact_name) : "", "", "neutral" as Tone] : say(r); return <li key={r.id} className="relative flex min-h-[42px] items-center gap-3 py-1.5 hover:bg-muted/60 sm:gap-4">
            <span className="flex min-w-0 flex-1 items-center gap-2 sm:w-[26%] sm:flex-none">{face(r)}<Link href={`/clients/${r.id}`} className="truncate font-medium after:absolute after:inset-0">{String(r.name)}</Link></span><span className="min-w-0 flex-1 truncate text-muted-foreground max-sm:hidden">{text}</span>{word && <Tag tone={tone}>{word}</Tag>}
            <span className="w-20 shrink-0 text-right tabular-nums max-sm:hidden">{r.monthly_retainer_cents ? plainMoney(r.monthly_retainer_cents as number) : <span className="text-faint">No price</span>}</span>{owned(r)}</li>; })}</Lines></Section>)}
    </PageShell>
  );
}
