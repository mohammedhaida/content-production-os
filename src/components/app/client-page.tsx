import Link from "next/link";
import { Button } from "@/components/ui/button";
import { loadTrack } from "@/lib/contract-track";
import { list, lookups } from "@/lib/data";
import { env } from "@/lib/env";
import { signedUrls } from "@/lib/files";
import { addDays, compact, count, dueBy, dueIn, isoDay, lastMonths, monthName, plainMoney, shortDay } from "@/lib/format";
import { eventName, label } from "@/lib/look";
import { requireMember } from "@/lib/session";
import { admin } from "@/lib/supabase/admin";
import { CopyButton, DeleteButton, LocalTime, RemindButton, TaskCheck } from "./bits";
import { NewButton } from "./new-record";
import { InvoiceDialog, PortalAccess } from "./client-actions";
import { SendContractButton } from "./contract-dialog";
import { ContractTracker } from "./contract-tracker";
import type { Rec } from "./field";
import { Fields, TitleField } from "./fields";
import { AutoStatus, automations, steps, type Auto } from "./history";
import { Avatar, Cover, Empty, Lines, MonthBars, Panel, Person, Stat, Stats } from "./kit";
import { Chips, PageShell, Section, Split } from "./page";
import { DataTable } from "./table";
import { Tag } from "./tag";

const TABS = [["overview", "Overview"], ["content", "Content"], ["work", "Meetings and tasks"], ["money", "Contract and invoices"], ["brand", "Brand and files"], ["activity", "Activity"]] as const;
const mine = (id: string, o: string, ascending = false) => (q: Parameters<NonNullable<Parameters<typeof list>[1]>>[0]) => q.eq("client_id", id).order(o, { ascending });
type P = { row: Rec; m: Awaited<ReturnType<typeof requireMember>>; lk: Awaited<ReturnType<typeof lookups>>; events: Auto[] };

export async function ClientPage({ row, tab: t, show }: { row: Rec; tab: string; show: string }) {
  const m = await requireMember(), id = row.id, tab = TABS.find((x) => x[0] === t)?.[0] ?? "overview", href = (k: string) => `/clients/${id}${k === "overview" ? "" : `?tab=${k}`}`;
  const [lk, events] = await Promise.all([lookups("members", "packages", "clients"), m.isAdmin ? automations(m.agencyId, id) : []]), p = { row, m, lk, events };
  const pack = lk.packages?.[row.package_id as string], since = row.start_date ?? row.created_at;
  const primary = tab === "work" ? <NewButton entity="tasks" defaults={{ client_id: id, assignee_id: m.id }} label="New task" goto="/tasks" /> : tab === "money" && m.isAdmin ? <InvoiceDialog clientId={id} /> : <NewButton entity="content" defaults={{ client_id: id }} label="New post" />;
  return (
    <PageShell tabs={TABS.map(([k, l]) => ({ href: href(k), label: l }))} current={href(tab)} before={<Avatar name={String(row.name)} color={row.color as number} size={36} />} title={<TitleField entity="clients" row={row} />}
      after={<><Tag>{String(row.stage)}</Tag><span className="text-[13px] text-faint">{[pack, `since ${monthName(String(since), { month: "long", year: "numeric" })}`].filter(Boolean).join(", ")}</span></>}
      actions={<><Button variant="outline" asChild><a href={`/portal/${id}`} target="_blank" rel="noreferrer">View portal</a></Button>{row.slack_channel_id && row.slack_channel_id !== "sandbox" ? <Button variant="outline" asChild><a href={`https://slack.com/app_redirect?channel=${row.slack_channel_id}`} target="_blank" rel="noreferrer">Open Slack</a></Button> : null}{primary}</>}>
      <AutoStatus events={events} />
      {tab === "overview" ? <Overview {...p} /> : tab === "content" ? <Content {...p} /> : tab === "work" ? <Work {...p} /> : tab === "money" ? <Money {...p} /> : tab === "brand" ? <Brand {...p} /> : <Activity {...p} show={show} />}
    </PageShell>
  );
}

const PostCover = ({ c, color, image, foot, solid = true }: { c: Rec; color: number; image?: string; foot: string; solid?: boolean }) =>
  <Link href={`/content/${c.id}`} className="group min-w-0"><Cover title={String(c.title)} foot={c.format ? label(String(c.format)) : null} color={color} image={image} muted={!solid} className="group-hover:brightness-110" /><span className="mt-2 block truncate text-[13px] text-muted-foreground">{foot}</span></Link>;
/** The first picture of each post, for its cover. */
export async function covers(ids: string[]): Promise<Record<string, string>> {
  if (!ids.length) return {};
  const files = (await list("files", (q) => q.in("content_id", ids.slice(0, 80)).order("created_at"), "id,content_id,path,mime")).filter((f) => /^image\/(png|jpe?g|webp|gif|avif)$/.test(String(f.mime ?? "")));
  const firsts = new Map(files.reverse().map((f) => [f.content_id as string, f.path as string])), urls = await signedUrls([...firsts.values()]);
  return Object.fromEntries([...firsts].map(([k, v]) => [k, urls[v]]).filter((x) => x[1]));
}
const when = (c: Rec) => [c.publish_date ? dueIn(String(c.publish_date)).replace("Late, ", "") : "No date yet", ...(c.platforms as string[])].join(", ");

async function Overview({ row, m, lk }: P) {
  const id = row.id, month = isoDay().slice(0, 7), months = lastMonths(6);
  const [content, posts, meetings, invoices, portal, asked, tasks] = await Promise.all([list("content_items", mine(id, "publish_date", true)), list("posts", mine(id, "publish_date"), "id,reach,publish_date,status"), list("meetings", mine(id, "starts_at", true)), m.isAdmin ? list("invoices", mine(id, "issued_on")) : [],
    admin().from("client_users").select("id,email").eq("agency_id", m.agencyId).eq("client_id", id).order("created_at").then((r) => r.data ?? []),
    admin().from("events").select("entity_id,created_at").eq("agency_id", m.agencyId).eq("client_id", id).eq("type", "content.ready_for_review").order("created_at", { ascending: false }).limit(300).then((r) => r.data ?? []), list("tasks", mine(id, "due_date", true))]);
  const waiting = content.filter((c) => c.status === "Ready for Client Review"), out = content.filter((c) => ["Scheduled", "Published"].includes(c.status as string) && String(c.publish_date).startsWith(month)), who = String(row.contact_name ?? "").split(" ")[0] || "the client";
  const [reviews, pics] = await Promise.all([content.length ? list("content_reviews", (q) => q.in("content_id", content.slice(0, 100).map((c) => c.id))) : [], covers(waiting.map((c) => c.id))]);
  const took = reviews.map((r) => { const e = asked.find((x) => x.entity_id === r.content_id && x.created_at < String(r.created_at)); return e ? (Date.parse(String(r.created_at)) - Date.parse(e.created_at)) / 86400_000 : null; }).filter((x) => x != null), avg = took.length ? took.reduce((a, b) => a + b, 0) / took.length : null;
  const reach = months.map((x) => ({ label: monthName(x, { month: "short" }), value: posts.filter((p) => p.status === "Published" && String(p.publish_date).startsWith(x)).reduce((a, p) => a + (p.reach as number), 0) })), [prev, cur] = reach.slice(-2).map((r) => r.value);
  const due = invoices.find((i) => ["Sent", "Overdue"].includes(i.status as string)), today = isoDay(), soon = addDays(30);
  const coming = [...content.filter((c) => ["Scheduled", "Client Approved"].includes(c.status as string) && c.publish_date && String(c.publish_date) >= today && String(c.publish_date) <= soon).map((c) => ({ k: c.id, d: String(c.publish_date), t: `Post goes out: ${c.title}`, h: `/content/${c.id}` })), ...meetings.filter((x) => x.status === "Scheduled" && x.starts_at && String(x.starts_at) >= today).map((x) => ({ k: x.id, d: String(x.starts_at), t: label(String(x.type)), h: `/meetings?open=${x.id}` })), ...(due?.due_on ? [{ k: due.id, d: String(due.due_on), t: `Invoice due, ${plainMoney(due.amount_cents as number)}`, h: `/invoices?open=${due.id}` }] : [])].sort((a, b) => a.d.localeCompare(b.d)).slice(0, 5);
  const team = [...new Set([row.owner_id, ...content.filter((c) => !["Published", "Declined"].includes(c.status as string)).map((c) => c.assignee_id), ...tasks.filter((x) => x.status !== "Done").map((x) => x.assignee_id)])].filter((x): x is string => !!x && !!lk.members?.[x as string]);
  return <><div className="mb-8"><Stats>
    <Stat label="Monthly" value={plainMoney(row.monthly_retainer_cents as number) || "Not set"} sub={!m.isAdmin ? null : due ? `${due.status === "Overdue" ? "Late" : "Invoice sent"}, ${plainMoney(due.amount_cents as number)} open` : "Nothing owed"} />
    <Stat label="Posts this month" value={`${out.length}${row.posts_per_month ? ` of ${row.posts_per_month}` : ""}`} sub={waiting.length ? `${count(waiting.length, "is", "are")} waiting for approval` : "Nothing waiting for approval"} />
    <Stat label="Reach this month" value={cur.toLocaleString("en-US")} sub={prev ? `${monthName(months[4])} was ${prev.toLocaleString("en-US")}` : null} />
    <Stat label="Time to approve" value={avg == null ? "None yet" : avg < 1 ? count(Math.max(1, Math.round(avg * 24)), "hour") : `${avg.toFixed(1)} days`} sub={avg == null ? "Shows after the first review" : `Across ${count(took.length, "review")}`} /></Stats></div>
    <Split side={<><Section title="Contact"><Fields entity="clients" row={row} lookups={lk} keys={["contact_name", "email", "slack_channel_name", "stage", "owner_id"]} w={92} names={{ contact_name: "Name", slack_channel_name: "Slack" }} /></Section>
      <Section title="Coming up">{coming.length ? <ul className="space-y-3">{coming.map((x) => <li key={x.k}><Link href={x.h} className="font-medium hover:underline">{x.t}</Link><div className="text-[13px] text-faint">{dueIn(x.d)}</div></li>)}</ul> : <Empty>Nothing planned in the next 30 days.</Empty>}</Section>
      {team.length > 0 && <Section title="Your team on this"><ul className="space-y-2.5">{team.map((x) => <li key={x} className="flex items-center gap-2.5 text-muted-foreground"><Person name={lk.members![x]} />{lk.members![x]}{x === row.owner_id && ", owner"}</li>)}</ul></Section>}
      <Section title="Who can open the portal"><PortalAccess clientId={id} users={portal} url={`${env.appUrl}/portal/${id}`} /></Section></>}>
      {waiting.length > 0 && <Panel><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-semibold">Waiting for {who} to approve</h2><p className="text-muted-foreground">{waiting[0].publish_date ? `The first one goes out ${dueBy(String(waiting[0].publish_date))}.` : "They got an email with a link."}</p></div><RemindButton variant="default" size="default" what="review" id={id} to={portal.map((u) => u.email).join(", ")} label={`Nudge ${who}`} /></div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">{waiting.slice(0, 6).map((c) => <PostCover key={c.id} c={c} color={row.color as number} image={pics[c.id]} foot={when(c)} />)}</div></Panel>}
      <Section title="Reach by month">{reach.some((r) => r.value) ? <MonthBars data={reach} format={compact} /> : <Empty>Reach shows up here once posts are published and their numbers are filled in.</Empty>}</Section>
    </Split></>;
}

async function Content({ row, lk }: P) {
  const all = await list("content_items", mine(row.id, "publish_date", true)), groups = [["Changes asked", ["Revisions"]], ["Waiting for approval", ["Ready for Client Review"]], ["Approved and scheduled", ["Client Approved", "Scheduled"]], ["In production", ["In Production"]], ["Ideas", ["Idea"]], ["Published", ["Published"]], ["Declined", ["Declined"]]] as const;
  const pics = await covers(all.filter((c) => c.status !== "Idea").slice(-80).map((c) => c.id));
  if (!all.length) return <Empty>No posts yet. Create the first one with “New post”.</Empty>;
  return <div className="space-y-8">{groups.map(([t, s]) => { const l = all.filter((c) => (s as readonly string[]).includes(c.status as string)); if (t === "Published") l.reverse(); return l.length ? <section key={t}><h2 className="mb-3 text-base font-semibold">{t} <span className="ml-1 font-normal text-faint">{l.length}</span></h2><div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">{l.slice(0, 15).map((c) => { const making = ["In production", "Ideas", "Declined"].includes(t); return <PostCover key={c.id} c={c} color={row.color as number} image={pics[c.id]} solid={!making} foot={making ? [lk.members?.[c.assignee_id as string] ?? "Nobody assigned", c.publish_date && shortDay(String(c.publish_date))].filter(Boolean).join(", ") : when(c)} />; })}</div>{l.length > 15 && <p className="mt-3"><Link href={`/content?view=all&client=${row.id}`} className="text-brand hover:underline">See all {l.length}</Link></p>}</section> : null; })}</div>;
}

async function Work({ row, lk }: P) {
  const [meetings, tasks] = await Promise.all([list("meetings", mine(row.id, "starts_at")), list("tasks", mine(row.id, "due_date", true))]), todo = tasks.filter((t) => t.status !== "Done"), done = tasks.length - todo.length;
  return <div className="grid gap-10 lg:grid-cols-2"><Section title="Meetings" action={<NewButton entity="meetings" defaults={{ client_id: row.id, type: "Monthly Review", name: `${row.name}: Monthly review` }} label="Plan a meeting" variant="ghost" goto="/meetings" />}>{meetings.length ? <Lines>{meetings.map((x) => <li key={x.id} className="flex items-center gap-3 py-3"><div className="min-w-0 flex-1"><Link href={`/meetings?open=${x.id}`} className="font-medium hover:underline">{label(String(x.type))}</Link><div className="text-[13px] text-faint">{x.starts_at ? <LocalTime iso={String(x.starts_at)} /> : "No date"}{x.status === "Cancelled" && ", cancelled"}</div>{x.notes ? <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap text-muted-foreground">{String(x.notes)}</p> : null}</div>{x.status === "Scheduled" && x.call_url ? <Button size="sm" variant="outline" asChild><a href={String(x.call_url)} target="_blank" rel="noreferrer">Join call</a></Button> : null}</li>)}</Lines> : <Empty>No meetings yet.</Empty>}</Section>
    <Section title="Open tasks">{todo.length ? <Lines>{todo.map((t) => <li key={t.id} className="flex items-center gap-3 py-3"><TaskCheck id={t.id} name={String(t.name)} done={false} /><div className="min-w-0 flex-1"><Link href={`/tasks?open=${t.id}`} className="font-medium hover:underline">{String(t.name)}</Link><div className="text-[13px] text-faint">{[t.due_date ? dueIn(String(t.due_date)) : "No date", t.priority === "High" && "high priority"].filter(Boolean).join(", ")}</div></div>{t.assignee_id ? <Person name={lk.members?.[t.assignee_id as string] ?? "?"} /> : null}</li>)}</Lines> : <Empty>Nothing to do here.</Empty>}{done > 0 && <p className="mt-3 text-faint">{count(done, "task")} done</p>}</Section></div>;
}

async function Money({ row, m, lk }: P) {
  const [contracts, invoices, costs] = await Promise.all([list("contracts", mine(row.id, "created_at")), m.isAdmin ? list("invoices", mine(row.id, "issued_on")) : [], m.isAdmin ? list("expenses", mine(row.id, "spent_on")) : []]), sum = (l: Rec[]) => l.reduce((a, r) => a + (r.amount_cents as number), 0);
  const k = contracts.find((c) => c.status !== "Cancelled") ?? contracts[0], open = contracts.find((c) => ["Preparing", "Sent"].includes(c.status as string)), terms = (k?.terms ?? {}) as Record<string, string | number>;
  return <Split wide side={<>
    <Panel>{open ? <><h2 className="mb-3 font-semibold">Waiting for a signature</h2><ContractTracker key={open.id} id={open.id} initial={await loadTrack(m.agencyId, open.id)} isAdmin={m.isAdmin} /></> : k ? <><div className="mb-3 flex items-start justify-between gap-3"><h2 className="font-semibold">{terms.package ? `${terms.package} retainer agreement` : String(k.name)}</h2><Tag>{String(k.status)}</Tag></div><dl className="space-y-1.5">{([["Monthly", plainMoney(k.monthly_retainer_cents as number)], ["Posts", terms.posts_per_month && `${terms.posts_per_month} a month`], ["Revisions", terms.max_revisions != null && `${terms.max_revisions} per post`], ["Signed", k.signed_at && `${shortDay(String(k.signed_at))}${k.signer_name ? ` by ${k.signer_name}` : ""}`]] as const).map(([a, b]) => b ? <div key={a} className="flex"><dt className="w-24 text-faint">{a}</dt><dd>{String(b)}</dd></div> : null)}</dl></> : <Empty>No contract yet.</Empty>}
      <div className="mt-4 flex flex-wrap gap-2">{k && <Button variant="outline" asChild><Link href={`/contracts?open=${k.id}`}>View contract</Link></Button>}{m.isAdmin && !open && <SendContractButton clientId={row.id} variant="outline" label={contracts.some((c) => c.status === "Signed") ? "Send new contract" : "Send contract"} />}</div></Panel>
    <Section title="Package"><Fields entity="clients" row={row} lookups={lk} keys={["package_id", "monthly_retainer_cents", "posts_per_month", "max_revisions", "platforms_count"]} /></Section>
    <Section title="Billing"><Fields entity="clients" row={row} keys={["legal_name", "billing_email", "country", "start_date", "billing_day", "stripe_customer_id", "stripe_schedule_id"]} names={{ legal_name: "Legal name", stripe_customer_id: "Stripe customer", stripe_schedule_id: "Stripe schedule" }} /></Section>
    {m.isAdmin && !contracts.length && !invoices.length && <DeleteButton entity="clients" id={row.id} name={String(row.name)} back="/clients" />}</>}>
    {m.isAdmin ? <><div className="flex flex-wrap gap-x-14 gap-y-5"><Stat label="Paid so far" value={plainMoney(sum(invoices.filter((i) => i.status === "Paid")))} /><Stat label="Costs for this client" value={plainMoney(sum(costs))} /><Stat label="Owed now" value={plainMoney(sum(invoices.filter((i) => ["Sent", "Overdue"].includes(i.status as string))))} /></div>
      <Section title="Invoices"><DataTable entity="invoices" rows={invoices} columns={["name", "issued_on", "amount_cents", "status", "hosted_url"]} lookups={lk} linkTo="/invoices" empty="No invoices yet." /></Section></> : <Empty>Only admins see invoices.</Empty>}
  </Split>;
}

async function Brand({ row, lk }: P) {
  const content = await list("content_items", mine(row.id, "created_at"), "id,title"), files = content.length ? await list("files", (q) => q.in("content_id", content.slice(0, 150).map((c) => c.id)).order("created_at", { ascending: false })) : [], shown = files.slice(0, 12), urls = await signedUrls(shown.map((f) => String(f.path)));
  return <Split wide side={<Section title="Files">{shown.length ? <ul className="space-y-2.5">{shown.map((f) => <li key={f.id}><a href={urls[String(f.path)]} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl border bg-card p-3 hover:border-input"><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-[11px] text-faint">{(String(f.name).split(".").pop() ?? "").slice(0, 4).toUpperCase()}</span><span className="min-w-0"><span className="block truncate font-medium">{String(f.name)}</span><span className="block truncate text-[13px] text-faint">{content.find((c) => c.id === f.content_id)?.title as string}</span></span></a></li>)}</ul> : <Empty>Files you add to this client&apos;s posts are listed here.</Empty>}</Section>}>
    <Section title="Brand"><Fields entity="clients" row={row} lookups={lk} w={150} keys={["brand_voice", "target_audience", "content_pillars", "topics_to_avoid", "competitors", "platforms", "handles", "posting_times", "website", "assets_location", "more_details"]} />
      <div className="mt-4 flex items-center gap-3 text-[13px] text-faint">{row.onboarding_filled_at ? <span>From the onboarding form, <LocalTime iso={String(row.onboarding_filled_at)} /></span> : <><span>The onboarding form fills this in.</span><FormLink id={row.id} /></>}</div></Section>
    <Section title="From the first conversation"><Fields entity="clients" row={row} w={150} keys={["challenge", "notes", "source"]} names={{ challenge: "Biggest challenge", notes: "Notes", source: "Found us on" }} /></Section>
  </Split>;
}
async function FormLink({ id }: { id: string }) {
  const m = await requireMember(), { data } = await admin().from("clients").select("onboarding_token").eq("agency_id", m.agencyId).eq("id", id).single();
  return data ? <CopyButton label="Copy form link" text={`${env.appUrl}/onboarding/${data.onboarding_token}`} /> : null;
}

const MONEY = /^(invoice|contract)\./, POSTS = /^content\./, CALLS = /^meeting\./;
async function Activity({ row, m, events, show }: P & { show: string }) {
  const id = row.id, base = `/clients/${id}?tab=activity`;
  const [mails, content] = await Promise.all([m.isAdmin ? admin().from("email_log").select("id,subject,to_email,created_at").eq("agency_id", m.agencyId).eq("client_id", id).order("created_at", { ascending: false }).limit(60).then((r) => r.data ?? []) : [], list("content_items", mine(id, "created_at"), "id,title")]);
  const reviews = content.length ? await list("content_reviews", (q) => q.in("content_id", content.slice(0, 150).map((c) => c.id)).order("created_at", { ascending: false })) : [], name = (x: unknown) => content.find((c) => c.id === x)?.title as string | undefined;
  type A = { k: string; at: string; t: string; d?: React.ReactNode; kind: string; by: React.ReactNode };
  const dates: A[] = events.length ? [] : ([["created_at", "Lead arrived", "all"], ["first_meeting_at", "First call", "meetings"], ["contract_sent_at", "Contract sent", "money"], ["contract_signed_at", "Contract signed", "money"], ["invoice_sent_at", "First invoice sent", "money"], ["invoice_paid_at", "First invoice paid", "money"], ["onboarding_filled_at", "Onboarding form filled in", "all"], ["closed_at", "Became an active client", "all"]] as const).filter(([k]) => row[k]).map(([k, t, kind]) => ({ k, at: String(row[k]), t, kind, by: null }));
  const items: A[] = [...dates, ...events.filter((e) => !["content.approved", "content.changes_requested"].includes(e.type)).map((e) => ({ k: e.id, at: e.created_at, t: eventName(e.type), kind: MONEY.test(e.type) ? "money" : POSTS.test(e.type) ? "content" : CALLS.test(e.type) ? "meetings" : "all", by: steps(e).length ? <Tag tone="accent">Automatic</Tag> : null,
      d: steps(e).length ? <ul>{steps(e).map((r) => <li key={r.handler}>{r.handler}{r.result ? `: ${r.result}` : ""}</li>)}</ul> : null })),
    ...reviews.map((r) => ({ k: r.id, at: String(r.created_at), t: r.decision === "approved" ? `“${name(r.content_id)}” approved` : `Changes asked on “${name(r.content_id)}”`, d: r.feedback as string | null, kind: "content", by: String(r.reviewer_email) })), ...mails.map((x) => ({ k: x.id, at: x.created_at, t: `Email: ${x.subject}`, d: `To ${x.to_email}`, kind: "emails", by: null }))]
    .filter((x) => show === "all" || x.kind === show).sort((a, b) => b.at.localeCompare(a.at)), week = addDays(-7), parts = [["Last 7 days", items.filter((x) => x.at >= week)], ["Earlier", items.filter((x) => x.at < week)]] as const;
  return <div className="space-y-7"><Chips current={show === "all" ? base : `${base}&show=${show}`} items={[["all", "Everything"], ["content", "Content"], ...(m.isAdmin ? [["money", "Money"]] : []), ["meetings", "Meetings"], ...(m.isAdmin ? [["emails", "Emails"]] : [])].map(([k, l]) => ({ href: k === "all" ? base : `${base}&show=${k}`, label: l }))} />
    {!items.length && <Empty>Nothing here yet.</Empty>}
    {parts.map(([t, l]) => l.length > 0 && <Section key={t} title={t}><Lines>{l.map((x) => <li key={x.k} className="flex flex-wrap gap-x-6 gap-y-1 py-3 sm:flex-nowrap"><span className="w-36 shrink-0 text-[13px] text-faint"><LocalTime iso={x.at} short /></span><div className="min-w-0 flex-1"><div className="font-medium">{x.t}</div>{x.d && <div className="text-[13px] whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]">{x.d}</div>}</div><span className="shrink-0 text-[13px] text-muted-foreground">{x.by}</span></li>)}</Lines></Section>)}</div>;
}
