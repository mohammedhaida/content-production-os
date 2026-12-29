import Link from "next/link";
import { TaskCheck } from "@/components/app/bits";
import { NewButton } from "@/components/app/new-record";
import { Blank, ClientName, Lines, Person } from "@/components/app/kit";
import { PickBox } from "@/components/app/filters";
import { Chips, PageShell, Section } from "@/components/app/page";
import { RecordPanel } from "@/components/app/panel";
import { Tag } from "@/components/app/tag";
import { list, lookups, record, type Search } from "@/lib/data";
import { addDays, dueIn, isoDay } from "@/lib/format";
import { requireMember } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata = { title: "Tasks" };
export default async function Tasks({ searchParams }: { searchParams: Search }) {
  const m = await requireMember(), { view = "active", open, who } = await searchParams, today = isoDay(), week = addDays(7);
  const [all, lk, row] = await Promise.all([list("tasks", (q) => q.order("due_date", { nullsFirst: false })), lookups("clients", "members", "content_items"), record("tasks", open)]);
  const rows = all.filter((r) => (view === "done" ? r.status === "Done" : view === "all" ? true : r.status !== "Done") && (view !== "mine" || r.assignee_id === m.id) && (!who || r.assignee_id === who)), d = (r: (typeof all)[number]) => String(r.due_date ?? "");
  const todo = rows.filter((r) => r.status !== "Done"), groups = [["Late", todo.filter((r) => d(r) && d(r) < today)], ["Today", todo.filter((r) => d(r) === today)], ["This week", todo.filter((r) => d(r) > today && d(r) < week)], ["Later", todo.filter((r) => d(r) >= week)], ["No date", todo.filter((r) => !d(r))], ["Done", rows.filter((r) => r.status === "Done").reverse()]] as const;
  const q = new URLSearchParams({ ...(view === "active" ? {} : { view: String(view) }), ...(who ? { who: String(who) } : {}) }), here = `/tasks${q.size ? `?${q}` : ""}`;
  return (
    <PageShell title="Tasks" sub="Tick a task when it's done" area="team" current="/tasks" tools={<><Chips label="Show" current={view === "active" ? "/tasks" : `/tasks?view=${view}`} items={[{ href: "/tasks", label: "To do" }, { href: "/tasks?view=mine", label: "Mine" }, { href: "/tasks?view=done", label: "Done" }, { href: "/tasks?view=all", label: "All" }]} />{view !== "mine" && <PickBox name="who" label="Person" all="Everyone" kind="person" options={Object.entries(lk.members ?? {}).map(([value, label]) => ({ value, label }))} />}</>} actions={<NewButton entity="tasks" defaults={{ assignee_id: m.id }} label="New task" />}>
        {!rows.length && <Blank title="All done" action={<NewButton entity="tasks" defaults={{ assignee_id: m.id }} label="Add a task" variant="outline" />}>There&apos;s nothing to do here right now.</Blank>}
        {groups.map(([t, l]) => l.length > 0 && <Section flush key={t} title={t} mark={t === "Late" ? "late" : t === "Done" ? "Done" : "open"} count={l.length}><Lines>{l.map((r) => { const c = r.client_id as string | null, done = r.status === "Done", person = lk.members?.[r.assignee_id as string]; return <li key={r.id} className="flex min-h-[42px] items-center gap-3 py-1.5"><TaskCheck was={String(r.status) === "In progress" ? "In progress" : "Not started"} id={r.id} name={String(r.name)} done={done} />
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1 md:flex-nowrap"><Link href={`${here}${here.includes("?") ? "&" : "?"}open=${r.id}`} scroll={false} className={cn("min-w-0 font-medium hover:underline md:truncate", done && "text-faint")}>{String(r.name)}</Link>{!done && r.priority === "High" && <Tag>High</Tag>}{r.status === "In progress" && <Tag>In progress</Tag>}</div>
          <span className="hidden w-52 text-muted-foreground md:flex">{c && lk.clients?.[c] ? <ClientName id={c} name={lk.clients[c]} color={lk.colors?.[c]} size={20} quiet /> : <span className="text-faint">Whole agency</span>}</span><span className={cn("w-24 shrink-0 text-right text-muted-foreground sm:text-left", t === "Late" && "text-bad")}>{r.due_date ? (done ? "Done" : dueIn(String(r.due_date)).replace("Late, ", "")) : ""}</span><span className="flex w-6">{person && <Person name={person} />}</span></li>; })}</Lines></Section>)}
      {row && <RecordPanel entity="tasks" row={row} lookups={lk} />}
    </PageShell>
  );
}
