import Link from "next/link";
import { Greeting, LocalTime, RemindButton, TaskCheck } from "@/components/app/bits";
import { SendContractButton } from "@/components/app/contract-dialog";
import { NewButton } from "@/components/app/new-record";
import { covers } from "@/components/app/client-page";
import { Avatar, Cover, Empty, Lines, Meter, Rows } from "@/components/app/kit";
import { PageShell, Section, Split } from "@/components/app/page";
import { Tag } from "@/components/app/tag";
import { Button } from "@/components/ui/button";
import { list } from "@/lib/data";
import { addDays, dueIn, isoDay, monthName, plainMoney, weekDay } from "@/lib/format";
import { eventName, label } from "@/lib/look";
import { workspace } from "@/lib/needs";
import { admin } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";

export const metadata = { title: "Home" };
const WAY = ["Contract", "Invoice", "Onboarding", "Active"], stepOf = (s: string) => (s === "Contract Sent" ? 0 : ["Contract Signed", "Invoice Sent"].includes(s) ? 1 : s === "Paid - Onboarding" ? 2 : -1);

export default async function Home() {
  const { m, needs, clients } = await workspace(), today = isoDay(), month = today.slice(0, 7);
  const [week, tasks, invoices, log] = await Promise.all([list("content_items", (q) => q.gte("publish_date", today).lt("publish_date", addDays(7)).order("publish_date")), list("tasks", (q) => q.eq("assignee_id", m.id).in("status", ["Not started", "In progress"]).order("due_date", { nullsFirst: false })),
    m.isAdmin ? list("invoices", (q) => q.in("status", ["Paid", "Sent", "Overdue"]), "id,status,amount_cents,issued_on,paid_at") : [],
    m.isAdmin ? admin().from("events").select("id,type,created_at,clients(name)").eq("agency_id", m.agencyId).eq("status", "done").order("created_at", { ascending: false }).limit(6).then((r) => r.data ?? []) : []]);
  const pics = await covers(week.map((c) => c.id)), sum = (l: typeof invoices) => l.reduce((a, r) => a + (r.amount_cents as number), 0), got = sum(invoices.filter((i) => String(i.paid_at).startsWith(month) && i.status === "Paid")), asked = got + sum(invoices.filter((i) => i.status !== "Paid"));
  const soon = clients.filter((c) => stepOf(c.stage) >= 0).sort((a, b) => stepOf(a.stage) - stepOf(b.stage)), by = (id: unknown) => clients.find((c) => c.id === id);
  return (
    <PageShell title={<Greeting name={m.name.split(" ")[0]} />} actions={<><NewButton entity="clients" defaults={{ owner_id: m.id }} label="Add lead" variant="outline" /><NewButton entity="content" defaults={{ assignee_id: m.id }} label="New post" /></>}>
      <Split side={<>
        {m.isAdmin && <Section title={monthName(month)}><div className="text-4xl leading-[44px] font-semibold tracking-tight tabular-nums">{plainMoney(got)}</div><p className="mb-3 text-muted-foreground">received{asked > got ? `, ${plainMoney(asked - got)} still to come` : ""}</p><Meter value={got} max={asked} /></Section>}
        {soon.length > 0 && <Section title="New clients on the way"><ul className="space-y-4">{soon.slice(0, 6).map((c) => { const at = stepOf(c.stage); return <li key={c.id}><Link href={`/clients/${c.id}`} className="flex items-center gap-3 hover:opacity-80"><Avatar name={c.name} color={c.color} /><span className="min-w-0 flex-1"><span className="flex justify-between gap-2"><span className="truncate font-medium">{c.name}</span><span className="text-[13px] text-faint">{WAY[at]}</span></span><span aria-hidden className="mt-1.5 grid grid-cols-4 gap-1">{WAY.map((w, i) => <span key={w} className={cn("h-1 rounded-full bg-secondary", i < at && "bg-brand", i === at && "bg-primary")} />)}</span></span></Link></li>; })}</ul></Section>}
        {log.length > 0 && <Section title="Done for you"><ul className="space-y-3">{log.map((e) => <li key={e.id} className="flex justify-between gap-3"><span className="min-w-0"><span className="block font-medium">{eventName(e.type)}</span><span className="block truncate text-[13px] text-faint">{e.clients?.name}</span></span><span className="shrink-0 text-[13px] text-faint"><LocalTime iso={e.created_at} short /></span></li>)}</ul></Section>}</>}>
        <Section title="Needs you">{needs.length ? <Rows>{needs.slice(0, 25).map((n) => <li key={n.key} className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4 py-3.5"><Avatar name={n.client?.name ?? "!"} color={n.client?.color ?? 8} size={32} /><Link href={n.link} className="min-w-48 flex-1 hover:opacity-80"><span className="block font-medium">{n.title}</span><span className="block truncate text-muted-foreground">{n.detail}</span></Link>
          {n.remind ? <RemindButton size="default" what={n.remind.what} id={n.remind.id} label={n.button} to={n.client?.email} /> : n.contract ? <SendContractButton clientId={n.contract} variant="outline" /> : <Button variant="outline" asChild><Link href={n.link}>{n.button}</Link></Button>}</li>)}</Rows> : <Empty>All clear. Nothing is waiting for you.</Empty>}</Section>
        <Section title="Going out this week" action={<Link href="/content?view=calendar" className="text-[13px] text-muted-foreground hover:text-foreground">Calendar</Link>}>{week.length ? <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-5">{week.slice(0, 10).map((c) => <Link key={c.id} href={`/content/${c.id}`} className="group min-w-0"><span className="mb-2 block text-[13px] text-faint">{c.publish_date === today ? "Today" : weekDay(String(c.publish_date))}</span><Cover title={String(c.title)} foot={c.format ? label(String(c.format)) : by(c.client_id)?.name} color={by(c.client_id)?.color ?? 8} image={pics[c.id]} className="group-hover:brightness-110" /><span className="mt-2 block"><Tag>{String(c.status)}</Tag></span></Link>)}</div> : <Empty>No posts are planned for the next 7 days.</Empty>}</Section>
        {tasks.length > 0 && <Section title="Your tasks" action={<Link href="/tasks?view=mine" className="text-[13px] text-muted-foreground hover:text-foreground">See all</Link>}><Lines>{tasks.slice(0, 6).map((t) => <li key={t.id} className="flex items-center gap-3 py-3"><TaskCheck id={t.id} name={String(t.name)} done={false} /><Link href={`/tasks?open=${t.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">{String(t.name)}</Link><span className={cn("shrink-0 text-[13px] text-muted-foreground", !!t.due_date && String(t.due_date) < today && "text-bad")}>{t.due_date ? dueIn(String(t.due_date)) : ""}</span></li>)}</Lines></Section>}
      </Split>
    </PageShell>
  );
}
