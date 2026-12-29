import { CalendarDays } from "lucide-react";
import Link from "next/link";
import { CopyButton, DeleteButton, LocalTime, LocalWhen, StatusButton } from "@/components/app/bits";
import { NewButton } from "@/components/app/new-record";
import { FieldInput, type Rec } from "@/components/app/field";
import { BigTitle, Fields } from "@/components/app/fields";
import { MonthNav, monthOf } from "@/components/app/calendar";
import { Avatar, Blank, Empty, Fact, Facts } from "@/components/app/kit";
import { MeetingCalendar } from "@/components/app/meeting-calendar";
import { PageShell, Section } from "@/components/app/page";
import { Drawer } from "@/components/app/panel";
import { Tag } from "@/components/app/tag";
import { Button } from "@/components/ui/button";
import { list, lookups, record, type Search } from "@/lib/data";
import { entity } from "@/lib/entities";
import { env } from "@/lib/env";
import { plainMoney } from "@/lib/format";
import { label } from "@/lib/look";
import { requireMember } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata = { title: "Meetings" };
export default async function Meetings({ searchParams }: { searchParams: Search }) {
  const m = await requireMember(), { open, view, month: asked } = await searchParams, listed = view === "list", since = new Date(new Date().getTime() - 2 * 3600_000).getTime();
  const [all, lk] = await Promise.all([list("meetings", (q) => q.order("starts_at", { ascending: false, nullsFirst: true })), lookups("clients", "packages")]);
  const ahead = (r: Rec) => r.status === "Scheduled" && (!r.starts_at || Date.parse(r.starts_at as string) >= since), next = all.filter(ahead).reverse(), past = all.filter((r) => !ahead(r));
  const picked = all.find((r) => r.id === open), row = picked ?? (listed ? next[0] ?? past[0] : undefined), month = monthOf(asked ?? (picked?.starts_at as string | undefined)?.slice(0, 7)), undated = next.filter((r) => !r.starts_at), client = row ? await record("clients", row.client_id) : null, lead = client && !["Closed - Active Client", "Inactive"].includes(client.stage as string);
  const Row = ({ r }: { r: Rec }) => { const n = lk.clients?.[r.client_id as string]; return <li><Link href={listed ? `/meetings?view=list&open=${r.id}` : `/meetings?open=${r.id}`} scroll={false} aria-current={r.id === row?.id ? "true" : undefined} className={cn("flex items-center gap-3 rounded-lg px-2.5 py-2 hover:bg-muted", r.id === row?.id && "bg-muted")}><Avatar name={n ?? String(r.name)} color={lk.colors?.[r.client_id as string] ?? 8} size={24} />
    <span className="min-w-0 flex-1"><span className="block truncate font-medium">{n ?? String(r.name)}</span><span className="block text-[13px] text-faint">{label(String(r.type))}{r.status === "Cancelled" && ", cancelled"}</span></span><span className="shrink-0 text-[13px] text-muted-foreground">{r.starts_at ? <LocalTime iso={String(r.starts_at)} short /> : "No date"}</span></Link></li>; };
  const detail = row && <>
      <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 basis-64 grow"><BigTitle entity="meetings" row={row} /><div className="mt-1 flex items-center gap-2 text-muted-foreground">{row.starts_at ? <LocalTime iso={String(row.starts_at)} /> : "No date yet"}<Tag>{String(row.status)}</Tag></div></div>
        <div className="flex gap-2">{client && <Button variant="outline" asChild><Link href={`/clients/${client.id}`}>{lead ? "Open lead" : "Open client"}</Link></Button>}{row.call_url && ahead(row) ? <Button asChild><a href={String(row.call_url)} target="_blank" rel="noreferrer">Join call</a></Button> : null}</div></div>
      {client && lead && (client.challenge || client.notes || client.package_id) ? <Section title="Before the call"><Facts><Fact label="Challenge">{client.challenge as string}</Fact><Fact label="Notes">{client.notes as string}</Fact><Fact label="Found us on">{client.source as string}</Fact><Fact label="Package">{client.package_id ? `${lk.packages?.[client.package_id as string]}, ${plainMoney(client.monthly_retainer_cents as number)} a month` : null}</Fact></Facts></Section> : null}
      <Section title="Details"><Fields entity="meetings" row={row} keys={["starts_at", "client_id", "type", "status", "call_url"]} lookups={lk} names={{ starts_at: "When", call_url: "Call link" }} /></Section>
      <Section title="Notes"><FieldInput entity="meetings" id={row.id} field={{ ...entity("meetings").fields.find((f) => f.key === "notes")! }} value={row.notes} lookups={{}} className="min-h-40 border border-input p-3" /></Section>
      <div className="flex flex-wrap items-center gap-2">{row.status === "Scheduled" && <StatusButton entity="meetings" id={row.id} to="Done" variant="outline">Mark as done</StatusButton>}
        {client && ["Lead Captured", "Call Booked"].includes(client.stage as string) && <><StatusButton entity="clients" id={client.id} field="stage" to="Qualified" variant="outline" success="Moved to Qualified">Good fit</StatusButton><StatusButton entity="clients" id={client.id} field="stage" to="Lost" variant="ghost" success="Marked as lost">Not a fit</StatusButton></>}
        <span className="ml-auto"><DeleteButton entity="meetings" id={row.id} name={String(row.name)} back={listed ? "/meetings?view=list" : `/meetings?month=${month}`} /></span></div>
  </>;
  const soon = next.find((r) => r.starts_at), who = soon ? await record("clients", soon.client_id) : null, isLead = who && !["Closed - Active Client", "Inactive", "Paid - Onboarding"].includes(who.stage as string);
  return (
    <PageShell icon={CalendarDays} title="Meetings" sub="All your calls, with leads and with clients" fill={listed} tabs={[{ href: "/meetings", label: "Calendar" }, { href: "/meetings?view=list", label: "List" }]} current={listed ? "/meetings?view=list" : "/meetings"} tools={!listed && <MonthNav month={month} base="/meetings" />}
      actions={<><span className="max-sm:hidden"><CopyButton size="default" label="Copy booking link" text={`${env.appUrl}/book/${m.agency.slug}`} /></span><NewButton entity="meetings" label="Schedule meeting" /></>}>
      {soon && !listed && <div className="flex min-h-[47px] flex-wrap items-center gap-x-2.5 gap-y-2 border-b bg-sidebar px-4 py-2 sm:px-5"><Avatar name={String(who?.name ?? soon.name)} color={(who?.color as number) ?? 8} size={20} /><p className="min-w-0 flex-1 basis-60"><span className="font-medium">Next: {who ? `${label(String(soon.type)).toLowerCase()} with ${who.name}` : String(soon.name)}</span><span className="ml-2 text-[13px] text-muted-foreground"><LocalWhen iso={String(soon.starts_at)} />{who?.contact_name ? `, with ${who.contact_name}` : ""}</span></p>
        <div className="flex gap-2">{who && <Button variant="ghost" asChild><Link href={`/clients/${who.id}`}>{isLead ? "Open lead" : "Open client"}</Link></Button>}{soon.call_url ? <Button variant="outline" asChild><a href={String(soon.call_url)} target="_blank" rel="noreferrer">Join call</a></Button> : <Button variant="outline" asChild><Link href={`/meetings?open=${soon.id}`} scroll={false}>Add call link</Link></Button>}</div></div>}
      {undated.length > 0 && !listed && <Section flush title="Needs a date" mark="move" count={undated.length}><ul className="border-b px-1.5 py-1.5 sm:px-2.5">{undated.map((r) => <Row key={r.id} r={r} />)}</ul></Section>}
      {!listed ? <><MeetingCalendar month={month} meetings={[...all].reverse().filter((r) => r.starts_at).map((r) => ({ id: r.id, at: String(r.starts_at), title: lk.clients?.[r.client_id as string] ?? String(r.name), status: r.status === "Scheduled" && !ahead(r) ? "Done" : String(r.status), color: lk.colors?.[r.client_id as string] ?? 8 }))} />
        {row && <Drawer key={row.id} id={row.id} name={String(row.name)}>{detail}</Drawer>}</>
      : !row ? <Blank icon={CalendarDays} title="No meetings yet">Calls booked on your booking page show up here.</Blank> : <div className="md:flex md:h-full">
        <div className="shrink-0 border-b md:w-[320px] md:overflow-y-auto md:border-r md:border-b-0"><Section flush title="Coming up" count={next.length}>{next.length ? <ul className="border-b p-1.5">{next.map((r) => <Row key={r.id} r={r} />)}</ul> : <Empty>Nothing planned.</Empty>}</Section>
          {past.length > 0 && <Section flush title="Past" count={past.length}><ul className="p-1.5">{past.slice(0, 40).map((r) => <Row key={r.id} r={r} />)}</ul></Section>}</div>
        <div key={row.id} data-plain className="min-w-0 flex-1 px-4 py-6 sm:px-10 md:overflow-y-auto"><div className="max-w-[720px] space-y-7">{detail}</div></div></div>}
    </PageShell>
  );
}
