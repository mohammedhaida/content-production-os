import { ChevronRight, House } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";
import { Greeting, LocalTime, LocalWhen, RemindButton, TaskCheck, Today } from "@/components/app/bits";
import { SendContractButton } from "@/components/app/contract-dialog";
import { GettingStarted } from "@/components/app/getting-started";
import { NewButton } from "@/components/app/new-record";
import { Avatar, Cover, Empty, Lines, StepBar } from "@/components/app/kit";
import { More, PageShell, Section } from "@/components/app/page";
import { Tag } from "@/components/app/tag";
import { Button } from "@/components/ui/button";
import { list } from "@/lib/data";
import { addDays, count, dueBy, dueIn, isoDay, monthName, plainMoney, shortDay } from "@/lib/format";
import { label } from "@/lib/look";
import { posters } from "@/lib/media";
import { workspace } from "@/lib/needs";
import { admin } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";
import { first } from "@/lib/words";

export const metadata = { title: "Home" };
const WAY = ["Contract", "Invoice", "Form"], stepOf = (s: string) => (s === "Contract Sent" ? 0 : ["Contract Signed", "Invoice Sent"].includes(s) ? 1 : s === "Paid - Onboarding" ? 2 : -1);

/** What the app did on its own, as a sentence. Steps that were skipped are never claimed. */
function said(type: string, name: string, runs: { handler: string; result: string | null }[]): string | null {
  const did = (h: string) => runs.some((r) => r.handler === h && !/^(Skipped|Nobody|Already|Nothing)/.test(r.result ?? ""));
  if (type === "contract.signed") return did("Create first invoice") ? `${name} signed, so their first invoice went out.` : `${name} signed their contract.`;
  if (type === "invoice.paid") return did("Send welcome email") ? `${name} paid, so their onboarding form went out.` : `${name} paid their invoice.`;
  if (type === "onboarding.submitted") return `${name} filled in the onboarding form${did("Activate client") ? " and is now an active client" : ""}.`;
  if (type === "meeting.booked") return `${name} booked a call, so it's on your calendar.`;
  if (type === "content.ready_for_review") return did("Tell client content is ready") ? `${name} got an email about posts to approve.` : null;
  if (type === "content.changes_requested") return did("Create revision task") ? `${name} asked for changes, so a task was made.` : null;
  if (type === "invoice.overdue") return `${name}'s invoice is now late.`;
  return null;
}
const TOLD = ["contract.signed", "invoice.paid", "onboarding.submitted", "meeting.booked", "content.ready_for_review", "content.changes_requested", "invoice.overdue"];

/** What a new workspace still needs. Nothing once it's all there, or once you hid it. */
async function firstSteps(m: Awaited<ReturnType<typeof workspace>>["m"], hasClient: boolean) {
  if (!m.isAdmin || (await cookies()).has("hide-start")) return null;
  const any = (t: "packages" | "contracts" | "content_items") => admin().from(t).select("id", { count: "exact", head: true }).eq("agency_id", m.agencyId).then((r) => (r.count ?? 0) > 0);
  const [pack, contract, post] = await Promise.all([any("packages"), any("contracts"), any("content_items")]);
  const steps = [{ title: "Create a package", text: "What you sell: a price, and how many posts they get.", href: "/packages", button: "Create package", done: pack }, { title: "Add your first lead", text: "Someone you're talking to, or a client you already have.", href: "/pipeline", button: "Add lead", done: hasClient },
    { title: "Send a contract", text: "They sign online, and the first invoice goes out by itself.", href: "/contracts", button: "Send contract", done: contract }, { title: "Plan your first post", text: "Clients approve posts in their own portal.", href: "/content", button: "Plan a post", done: post }];
  return steps.every((s) => s.done) ? null : steps;
}

export default async function Home() {
  const { m, needs, clients, unpaid } = await workspace(), today = isoDay(), month = today.slice(0, 7), move = needs.filter((n) => n.yours), waiting = needs.filter((n) => !n.yours), asked = move.flatMap((n) => (n.post ? [n.post.id] : [])), me = first(m.name, "there");
  const [meetings, tasks, paid, log, reviews, setup, pics] = await Promise.all([list("meetings", (q) => q.eq("status", "Scheduled").gte("starts_at", today).lt("starts_at", addDays(15)).order("starts_at")),
    list("tasks", (q) => q.eq("assignee_id", m.id).in("status", ["Not started", "In progress"]).order("due_date", { nullsFirst: false })), m.isAdmin ? list("invoices", (q) => q.eq("status", "Paid").gte("paid_at", `${month}-01`), "id,amount_cents") : [],
    m.isAdmin ? admin().from("events").select("id,type,created_at,clients(name),event_runs(handler,result)").eq("agency_id", m.agencyId).eq("status", "done").in("type", TOLD).order("created_at", { ascending: false }).limit(12).then((r) => r.data ?? []) : [],
    asked.length ? list("content_reviews", (q) => q.in("content_id", asked).eq("decision", "changes_requested").order("created_at", { ascending: false })) : [], firstSteps(m, clients.length > 0), posters(asked)]);
  const sum = (l: { id: string }[]) => l.reduce((a, r) => a + Number((r as { amount_cents?: number }).amount_cents), 0), got = sum(paid), open = sum(unpaid), next = unpaid.find((i) => i.due_on && i.due_on >= today), by = (id: unknown) => clients.find((c) => c.id === id);
  // your own tasks for a post are already in "Your move", as the post itself
  const mine = tasks.filter((t) => !t.content_id || !asked.includes(String(t.content_id))), soon = clients.filter((c) => stepOf(c.stage) >= 0).sort((a, b) => stepOf(a.stage) - stepOf(b.stage)), handled = log.flatMap((e) => { const t = e.clients && said(e.type, e.clients.name, e.event_runs); return t ? [{ id: e.id, t, at: e.created_at }] : []; }).filter((x, i, l) => l.findIndex((y) => y.t === x.t) === i).slice(0, 4);
  // eslint-disable-next-line react-hooks/purity -- read once per request, on the server
  const call = meetings.find((x) => Date.parse(String(x.starts_at)) > Date.now() - 1800_000), who = by(call?.client_id), owe = next && by(next.client_id)?.name, fresh = !!setup && !clients.length;
  const actions = <><NewButton entity="clients" defaults={{ owner_id: m.id }} label="Add lead" variant="outline" /><NewButton entity="content" defaults={{ assignee_id: m.id }} label="New post" /></>;
  if (fresh) return <PageShell icon={House} title="Home" sub="Your first day" actions={actions}><GettingStarted steps={setup} name={me} fresh /></PageShell>;
  return (
    <PageShell icon={House} title="Home" sub={<Today />} actions={actions} side={<>
        {m.isAdmin && <Section title={`Money in ${monthName(month)}`}><div className="text-[22px] leading-7 font-semibold tracking-[-0.02em] tabular-nums">{plainMoney(got)}</div><div className="mt-2.5"><StepBar of={10} at={got + open ? Math.min(open ? 9 : 10, Math.round((got / (got + open)) * 10)) : 0} /></div><p className="mt-2.5 text-[13px] leading-[18px] text-muted-foreground">Received.{open > 0 && ` ${plainMoney(open)} still to come${owe ? `, next from ${owe}, due ${dueBy(next!.due_on!)}` : ""}.`}</p></Section>}
        {soon.length > 0 && <Section title="New clients on the way" note={soon.length}><ul className="space-y-3">{soon.slice(0, 6).map((c) => { const at = stepOf(c.stage); return <li key={c.id}><Link href={`/clients/${c.id}`} className="group block"><span className="mb-2 flex items-center gap-2"><Avatar name={c.name} color={c.color} size={20} /><span className="min-w-0 flex-1 truncate font-medium group-hover:underline">{c.name}</span><span className="text-[13px] leading-[18px] text-faint">{WAY[at]}</span></span><StepBar of={4} at={at + 1} /></Link></li>; })}</ul></Section>}
        {call && <Section title="Next meeting" action={<More href="/meetings">All</More>}><div data-box className="space-y-2 px-3.5 py-3.5"><p className="flex items-center gap-2 font-medium">{who && <Avatar name={who.name} color={who.color} size={20} />}<Link href={`/meetings?open=${call.id}`} className="truncate hover:underline">{who?.name ?? String(call.name)}</Link></p><p className="text-[13px] leading-[18px] text-muted-foreground">{label(String(call.type))}{who?.contact_name && ` with ${who.contact_name}`}</p><p className="text-[13px] leading-[18px] text-muted-foreground"><LocalWhen iso={String(call.starts_at)} /></p>{call.call_url ? <Button variant="outline" asChild><a href={String(call.call_url)} target="_blank" rel="noreferrer">Join call</a></Button> : null}</div></Section>}
        {handled.length > 0 && <Section title="Handled for you"><ul className="space-y-2.5">{handled.map((e) => <li key={e.id} className="text-[13px] leading-[18px]"><p className="text-muted-foreground">{e.t}</p><p className="text-xs text-faint"><LocalTime iso={e.at} short /></p></li>)}</ul></Section>}</>}>
      {setup && <div className="border-b"><GettingStarted steps={setup} name={me} fresh={false} /></div>}
      <div className="border-b px-4 py-5 sm:px-5"><h2 className="text-[22px] leading-7 font-semibold tracking-[-0.015em]"><Greeting name={me} />. {move.length ? count(move.length, "thing needs", "things need") : "Nothing needs"} you.</h2><p className="mt-0.5 text-muted-foreground">{move.length ? "Start at the top. Everything else is moving by itself." : waiting.length ? "The next step is with your clients." : "You're all caught up."}</p></div>
      {move.length > 0 && <Section flush title="Your move" mark="move" count={move.length} note={move.some((n) => n.post) ? "Clients asked for changes" : undefined}><Lines>{move.slice(0, 25).map((n) => { const r = n.post && reviews.find((x) => x.content_id === n.post!.id), pic = n.post && pics[n.post.id]; return <li key={n.key} className="group relative flex min-h-12 items-center gap-3 py-2 hover:bg-muted/60 md:gap-4">
          <span className="md:hidden">{n.post ? <Cover title={n.title} color={n.client?.color ?? 8} image={pic?.image} className="w-8 rounded" /> : <Avatar name={n.client?.name ?? "!"} color={n.client?.color ?? 8} size={32} />}</span>
          <span className="flex min-w-0 flex-1 flex-col md:flex-row md:items-center md:gap-4"><Link href={n.link} className="truncate font-medium after:absolute after:inset-0 md:w-[30%] md:shrink-0">{n.title}</Link>
            <span className="flex min-w-0 items-center gap-2 text-muted-foreground max-md:hidden md:w-[21%] md:shrink-0">{n.client && <><Avatar name={n.client.name} color={n.client.color} size={20} /><span className="truncate">{n.client.name}</span></>}</span>
            <span className="min-w-0 flex-1 truncate max-md:text-[13px] max-md:text-muted-foreground" title={r?.feedback ? String(r.feedback) : undefined}>{r ? `${first(n.client?.contact_name, "The client")}: ${String(r.feedback ?? "asked for changes")}` : n.post ? "Changes asked" : n.detail}</span></span>
          <span className="relative shrink-0 text-right max-md:hidden md:w-[120px]">{n.contract ? <SendContractButton clientId={n.contract} variant="outline" /> : <Button variant="outline" asChild><Link href={n.link}>{n.button}</Link></Button>}</span><ChevronRight aria-hidden className="size-4 shrink-0 text-faint md:hidden" /></li>; })}</Lines></Section>}
      {waiting.length > 0 && <Section flush title="Waiting on clients" mark="waiting" count={waiting.length} note="Longest wait first"><Lines>{waiting.slice(0, 25).map((n) => <li key={n.key} className="flex min-h-12 items-center gap-3 py-2 md:gap-4"><span className="shrink-0 md:hidden"><Avatar name={n.title} color={n.client?.color ?? 8} size={24} /></span>
          <span className="flex min-w-0 flex-1 flex-col md:flex-row md:items-center md:gap-4"><Link href={n.link} className="flex min-w-0 items-center gap-2 font-medium hover:underline md:w-[25%] md:shrink-0"><span className="flex max-md:hidden"><Avatar name={n.title} color={n.client?.color ?? 8} size={20} /></span><span className="truncate">{n.title}</span></Link><span className="min-w-0 flex-1 truncate text-muted-foreground max-md:text-[13px]">{n.what}<span className="md:hidden">{n.days ? `, ${count(n.days, "day")}` : ""}</span></span></span>
          <span className="flex shrink-0 items-center justify-end gap-2 md:w-[200px]"><span className="max-md:hidden">{n.days == null ? null : <Tag tone={n.days >= 7 ? "bad" : undefined} quiet={n.days < 7}>{n.days ? count(n.days, "day") : "Today"}</Tag>}</span>{n.remind ? <RemindButton {...n.remind} label={n.button} /> : <Button variant="outline" asChild><Link href={n.link}>{n.button}</Link></Button>}</span></li>)}</Lines></Section>}
      <Section flush title="Your tasks" mark="open" count={mine.length} action={<More href="/tasks?view=mine">See all</More>}>{mine.length ? <Lines>{mine.slice(0, 8).map((t) => { const c = by(t.client_id), late = !!t.due_date && String(t.due_date) < today; return <li key={t.id} className="flex min-h-[42px] items-center gap-3 py-1.5"><TaskCheck was={String(t.status) === "In progress" ? "In progress" : "Not started"} id={t.id} name={String(t.name)} done={false} /><Link href={`/tasks?open=${t.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">{String(t.name)}</Link>{c && <Avatar name={c.name} color={c.color} size={20} />}<span className={cn("w-20 shrink-0 text-right text-muted-foreground", late && "text-bad")}>{t.due_date ? (late ? shortDay(String(t.due_date)) : dueIn(String(t.due_date))) : "No date"}</span></li>; })}</Lines> : <Empty>Nothing on your list.</Empty>}</Section>
    </PageShell>
  );
}
