import { notFound } from "next/navigation";
import { AutoRefresh, DeleteButton, LocalTime, RemindButton, StatusButton, TaskCheck } from "@/components/app/bits";
import { NewButton } from "@/components/app/new-record";
import { FieldInput } from "@/components/app/field";
import { Fields, TitleField } from "@/components/app/fields";
import { Avatar, Cover, Empty, Panel, Person } from "@/components/app/kit";
import { PageShell, Section } from "@/components/app/page";
import { DataTable } from "@/components/app/table";
import { Tag } from "@/components/app/tag";
import { ContentFiles } from "@/components/app/uploads";
import { list, lookups, record } from "@/lib/data";
import { entity } from "@/lib/entities";
import { browserConfig, signedUrls } from "@/lib/files";
import { dueIn } from "@/lib/format";
import { requireMember } from "@/lib/session";

type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props) { return { title: String((await record("content", (await params).id))?.title ?? "Post") }; }
const field = (k: string) => entity("content").fields.find((f) => f.key === k)!;

export default async function Post({ params }: Props) {
  const { id } = await params, [m, row] = await Promise.all([requireMember(), record("content", id)]);
  if (!row) notFound();
  const [lk, files, reviews, tasks, posts, client] = await Promise.all([lookups("clients", "members", "content_items"), list("files", (q) => q.eq("content_id", id).order("created_at")), list("content_reviews", (q) => q.eq("content_id", id).order("created_at")),
    list("tasks", (q) => q.eq("content_id", id).order("created_at")), list("posts", (q) => q.eq("content_id", id).order("platform")), record("clients", row.client_id)]);
  const urls = await signedUrls(files.map((f) => f.path as string)), used = reviews.filter((r) => r.decision === "changes_requested").length, max = client?.max_revisions as number | null | undefined, s = row.status as string, name = client ? String(client.name) : "No client yet", color = (client?.color as number) ?? 8;
  const go = (to: string, text: string, variant: "default" | "outline" = "default") => <StatusButton entity="content" id={id} to={to} variant={variant}>{text}</StatusButton>;
  return (
    <PageShell crumb={[{ href: "/content", label: "Content" }, { href: client ? `/clients/${client.id}?tab=content` : "/content", label: client ? name : "Board" }]} title={<TitleField entity="content" row={row} />} after={<Tag>{s}</Tag>}
      actions={<><DeleteButton entity="content" id={id} name={String(row.title)} back="/content" />
        {s === "Idea" && go("In Production", "Start production")}{["In Production", "Revisions"].includes(s) && client && go("Ready for Client Review", s === "Revisions" ? "Send back to client" : "Send to client")}
        {s === "Ready for Client Review" && client && <RemindButton variant="default" size="default" what="review" id={client.id} label="Nudge client" />}{s === "Client Approved" && go("Scheduled", "Schedule")}{s === "Scheduled" && go("Published", "Mark as published")}</>}>
      <AutoRefresh active={s === "Ready for Client Review"} every={20} />
      <div className="grid gap-9 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] min-[1400px]:grid-cols-[380px_minmax(0,1fr)_320px]">
        <section aria-label="Preview" className="min-w-0 space-y-3">{!files.length && <Cover title={String(row.title)} foot={name} color={color} className="aspect-[4/5] h-auto" />}
          <ContentFiles config={browserConfig()} agencyId={m.agencyId} contentId={id} files={files.map((f) => ({ id: f.id, name: f.name as string, mime: f.mime as string | null, url: urls[f.path as string] ?? "" }))} /></section>
        <div className="min-w-0 space-y-7">
          <Section title="Caption"><FieldInput entity="content" id={id} field={field("caption")} value={row.caption} lookups={{}} className="min-h-28 border bg-card p-3" /></Section>
          <Section title="Details"><Fields entity="content" row={row} lookups={lk} keys={["status", "client_id", "publish_date", "platforms", "format", "assignee_id", "description"]} names={{ client_id: "Client", publish_date: "Goes out", assignee_id: "Assigned to" }} />
            {max != null && <p className={`mt-2 ${used > max ? "text-bad" : "text-faint"}`}>{used} of {max} included revisions used</p>}</Section>
          <Section title="Notes for the team"><p className="mb-2 text-[13px] text-faint">Only your team sees this.</p><FieldInput entity="content" id={id} field={field("internal_notes")} value={row.internal_notes} lookups={{}} className="min-h-16 border bg-card p-3" /></Section>
          {posts.length > 0 && <Section title="Where it goes out"><DataTable entity="posts" rows={posts} columns={["platform", "name", "status", "reach"]} lookups={lk} linkTo="/posts" /></Section>}
        </div>
        <div className="min-w-0 space-y-7 lg:col-span-2 min-[1400px]:col-span-1">
          <Panel><h2 className="mb-4 text-base font-semibold">Client feedback</h2>{reviews.length ? <ul className="space-y-4">{reviews.map((r) => <li key={r.id} className="flex gap-3"><Avatar name={name} color={color} size={26} /><div className="min-w-0"><div className="font-medium">{r.decision === "approved" ? "Approved" : "Asked for changes"} <span className="font-normal text-faint"><LocalTime iso={String(r.created_at)} short /></span></div><div className="truncate text-[13px] text-faint">{String(r.reviewer_email)}</div>{r.feedback ? <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{String(r.feedback)}</p> : null}</div></li>)}</ul> : <p className="text-muted-foreground">{s === "Ready for Client Review" ? `Waiting for ${String(client?.contact_name ?? "the client").split(" ")[0]} to answer.` : "What the client says in the portal shows up here."}</p>}</Panel>
          <Section title="Tasks" action={<NewButton entity="tasks" defaults={{ content_id: id, client_id: row.client_id ?? "" }} label="New task" variant="ghost" goto="/tasks" />}>{tasks.length ? <ul className="divide-y border-y">{tasks.map((t) => <li key={t.id} className="flex items-center gap-3 py-2.5"><TaskCheck id={t.id} name={String(t.name)} done={t.status === "Done"} /><a href={`/tasks?view=all&open=${t.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">{String(t.name)}</a><span className="text-[13px] text-faint">{t.due_date ? dueIn(String(t.due_date)) : ""}</span>{t.assignee_id ? <Person name={lk.members?.[t.assignee_id as string] ?? "?"} size={22} /> : null}</li>)}</ul> : <Empty>No tasks for this post.</Empty>}</Section>
        </div>
      </div>
    </PageShell>
  );
}
