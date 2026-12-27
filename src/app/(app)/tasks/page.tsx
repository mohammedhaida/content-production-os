import Link from "next/link";
import { TaskCheck } from "@/components/app/bits";
import { NewButton } from "@/components/app/new-record";
import { ClientName, Empty, Lines, Person } from "@/components/app/kit";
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
  const here = who ? `/tasks?who=${who}` : view === "active" ? "/tasks" : `/tasks?view=${view}`;
  return (
    <PageShell title="Team" area="team" current="/tasks" actions={<NewButton entity="tasks" defaults={{ assignee_id: m.id }} label="New task" />}>
      <div className="space-y-8"><Chips label="Show" current={here} items={[{ href: "/tasks", label: "Everyone" }, { href: "/tasks?view=mine", label: "Mine" }, ...Object.entries(lk.members ?? {}).filter(([id]) => id !== m.id).map(([id, n]) => ({ href: `/tasks?who=${id}`, label: n.split(" ")[0] })), { href: "/tasks?view=done", label: "Done" }, { href: "/tasks?view=all", label: "All" }]} />
        {!rows.length && <Empty>Nothing to do here.</Empty>}
        {groups.map(([t, l]) => l.length > 0 && <Section key={t} title={t}><Lines>{l.map((r) => { const c = r.client_id as string | null, done = r.status === "Done", person = lk.members?.[r.assignee_id as string]; return <li key={r.id} className="flex items-center gap-3 py-2.5"><TaskCheck id={r.id} name={String(r.name)} done={done} />
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1 md:flex-nowrap"><Link href={`${here}${here.includes("?") ? "&" : "?"}open=${r.id}`} scroll={false} className={cn("min-w-0 font-medium hover:underline md:truncate", done && "text-faint")}>{String(r.name)}</Link>{!done && r.priority === "High" && <Tag>High</Tag>}{r.status === "In progress" && <Tag>In progress</Tag>}</div>
          <span className="hidden w-52 text-muted-foreground md:block">{c && lk.clients?.[c] ? <ClientName id={c} name={lk.clients[c]} color={lk.colors?.[c]} size={22} /> : <span className="text-faint">Whole agency</span>}</span><span className={cn("w-24 shrink-0 text-right text-[13px] text-muted-foreground sm:text-left", t === "Late" && "text-bad")}>{r.due_date ? (done ? "Done" : dueIn(String(r.due_date))) : ""}</span><span className="w-6">{person && <Person name={person} />}</span></li>; })}</Lines></Section>)}</div>
      {row && <RecordPanel entity="tasks" row={row} lookups={lk} />}
    </PageShell>
  );
}
