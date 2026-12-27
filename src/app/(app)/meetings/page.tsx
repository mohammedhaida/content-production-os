import Link from "next/link";
import { DeleteButton, LocalTime, StatusButton } from "@/components/app/bits";
import { NewButton } from "@/components/app/new-record";
import { FieldInput, type Rec } from "@/components/app/field";
import { Fields, TitleField } from "@/components/app/fields";
import { monthOf } from "@/components/app/calendar";
import { Avatar, Empty, Fact, Facts, Panel } from "@/components/app/kit";
import { MeetingCalendar } from "@/components/app/meeting-calendar";
import { Chips, PageShell, Section } from "@/components/app/page";
import { Drawer } from "@/components/app/panel";
import { Tag } from "@/components/app/tag";
import { Button } from "@/components/ui/button";
import { list, lookups, record, type Search } from "@/lib/data";
import { entity } from "@/lib/entities";
import { plainMoney } from "@/lib/format";
import { label } from "@/lib/look";
import { cn } from "@/lib/utils";

export const metadata = { title: "Meetings" };
export default async function Meetings({ searchParams }: { searchParams: Search }) {
  const { open, view, month: asked } = await searchParams, listed = view === "list", since = new Date(new Date().getTime() - 2 * 3600_000).getTime();
  const [all, lk] = await Promise.all([list("meetings", (q) => q.order("starts_at", { ascending: false, nullsFirst: true })), lookups("clients", "packages")]);
  const ahead = (r: Rec) => r.status === "Scheduled" && (!r.starts_at || Date.parse(r.starts_at as string) >= since), next = all.filter(ahead).reverse(), past = all.filter((r) => !ahead(r));
  const picked = all.find((r) => r.id === open), row = picked ?? (listed ? next[0] ?? past[0] : undefined), month = monthOf(asked ?? (picked?.starts_at as string | undefined)?.slice(0, 7)), undated = next.filter((r) => !r.starts_at), client = row ? await record("clients", row.client_id) : null, lead = client && !["Closed - Active Client", "Inactive"].includes(client.stage as string);
  const Row = ({ r }: { r: Rec }) => { const n = lk.clients?.[r.client_id as string]; return <li><Link href={listed ? `/meetings?view=list&open=${r.id}` : `/meetings?open=${r.id}`} scroll={false} aria-current={r.id === row?.id ? "true" : undefined} className={cn("flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-card", r.id === row?.id && "bg-secondary hover:bg-secondary")}><Avatar name={n ?? String(r.name)} color={lk.colors?.[r.client_id as string] ?? 8} />
    <span className="min-w-0 flex-1"><span className="block truncate font-medium">{n ?? String(r.name)}</span><span className="block text-[13px] text-faint">{label(String(r.type))}{r.status === "Cancelled" && ", cancelled"}</span></span><span className="shrink-0 text-[13px] text-muted-foreground">{r.starts_at ? <LocalTime iso={String(r.starts_at)} short /> : "No date"}</span></Link></li>; };
  const detail = row && <>
      <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 basis-64 grow"><TitleField entity="meetings" row={row} /><div className="mt-1 flex items-center gap-2 text-muted-foreground">{row.starts_at ? <LocalTime iso={String(row.starts_at)} /> : "No date yet"}<Tag>{String(row.status)}</Tag></div></div>
        <div className="flex gap-2">{client && <Button variant="outline" asChild><Link href={`/clients/${client.id}`}>{lead ? "Open lead" : "Open client"}</Link></Button>}{row.call_url && ahead(row) ? <Button asChild><a href={String(row.call_url)} target="_blank" rel="noreferrer">Join call</a></Button> : null}</div></div>
      {client && lead && (client.challenge || client.notes || client.package_id) ? <Section title="Before the call"><Facts><Fact label="Challenge">{client.challenge as string}</Fact><Fact label="Notes">{client.notes as string}</Fact><Fact label="Found us on">{client.source as string}</Fact><Fact label="Package">{client.package_id ? `${lk.packages?.[client.package_id as string]}, ${plainMoney(client.monthly_retainer_cents as number)} a month` : null}</Fact></Facts></Section> : null}
      <Section title="Details"><Fields entity="meetings" row={row} keys={["starts_at", "client_id", "type", "status", "call_url"]} lookups={lk} names={{ starts_at: "When", call_url: "Call link" }} /></Section>
      <Section title="Notes"><FieldInput entity="meetings" id={row.id} field={{ ...entity("meetings").fields.find((f) => f.key === "notes")! }} value={row.notes} lookups={{}} className="min-h-40 border bg-background p-3" /></Section>
      <div className="flex flex-wrap items-center gap-2">{row.status === "Scheduled" && <StatusButton entity="meetings" id={row.id} to="Done" variant="outline">Mark as done</StatusButton>}
        {client && ["Lead Captured", "Call Booked"].includes(client.stage as string) && <><StatusButton entity="clients" id={client.id} field="stage" to="Qualified" variant="outline" success="Moved to Qualified">Good fit</StatusButton><StatusButton entity="clients" id={client.id} field="stage" to="Lost" variant="ghost" success="Marked as lost">Not a fit</StatusButton></>}
        <span className="ml-auto"><DeleteButton entity="meetings" id={row.id} name={String(row.name)} back={listed ? "/meetings?view=list" : `/meetings?month=${month}`} /></span></div>
  </>;
  const views = <Chips label="View" current={listed ? "/meetings?view=list" : "/meetings"} items={[{ href: "/meetings", label: "Calendar" }, { href: "/meetings?view=list", label: "List" }]} />;
  return (
    <PageShell title="Meetings" actions={<NewButton entity="meetings" label="Schedule meeting" />}>
      {!listed ? <>
        {undated.length > 0 && <div className="mb-6 max-w-md"><Section title="Needs a date"><ul className="-mx-3 space-y-0.5">{undated.map((r) => <Row key={r.id} r={r} />)}</ul></Section></div>}
        <MeetingCalendar month={month} side={views} meetings={[...all].reverse().filter((r) => r.starts_at).map((r) => ({ id: r.id, at: String(r.starts_at), title: lk.clients?.[r.client_id as string] ?? String(r.name), status: String(r.status), color: lk.colors?.[r.client_id as string] ?? 8 }))} />
        {row && <Drawer key={row.id} id={row.id} name={String(row.name)}>{detail}</Drawer>}
      </> : <><div className="mb-5">{views}</div>
        {!row ? <Empty>No meetings yet. Calls booked on your booking page show up here.</Empty> : <div className="grid grid-cols-1 gap-9 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="order-2 space-y-7 lg:order-1"><Section title="Coming up">{next.length ? <ul className="-mx-3 space-y-0.5">{next.map((r) => <Row key={r.id} r={r} />)}</ul> : <Empty>Nothing planned.</Empty>}</Section>
          {past.length > 0 && <Section title="Past"><ul className="-mx-3 space-y-0.5">{past.slice(0, 40).map((r) => <Row key={r.id} r={r} />)}</ul></Section>}</div>
        <Panel key={row.id} className="order-1 space-y-6 self-start lg:order-2">{detail}</Panel></div>}</>}
    </PageShell>
  );
}
