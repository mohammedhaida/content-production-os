import { notFound } from "next/navigation";
import { AutoRefresh, DeleteButton, LocalDay, RemindButton, StatusButton, TaskCheck, When } from "@/components/app/bits";
import { NewButton } from "@/components/app/new-record";
import { FieldInput } from "@/components/app/field";
import { BigTitle, Fields } from "@/components/app/fields";
import { clock, Empty, Person } from "@/components/app/kit";
import { Mark } from "@/components/app/mark";
import { PageShell, Section } from "@/components/app/page";
import { FileList, PlatformPicker } from "@/components/app/post-parts";
import { PostStage } from "@/components/app/post-preview";
import { ReplyBox } from "@/components/app/reply";
import { DataTable } from "@/components/app/table";
import { VersionPicker } from "@/components/app/uploads";
import { list, lookups, record } from "@/lib/data";
import { entity } from "@/lib/entities";
import { browserConfig, signedUrls } from "@/lib/files";
import { dueIn } from "@/lib/format";
import { newest, versions } from "@/lib/media";
import { requireMember } from "@/lib/session";
import { admin, must } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";
import { first } from "@/lib/words";

type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props) { return { title: String((await record("content", (await params).id))?.title ?? "Post") }; }
const isVideoFile = (f: object) => String((f as { mime?: unknown }).mime ?? "").startsWith("video/");
const field = (k: string) => entity("content").fields.find((f) => f.key === k)!;

export default async function Post({ params }: Props) {
  const { id } = await params, [m, row] = await Promise.all([requireMember(), record("content", id)]);
  if (!row) notFound();
  const [lk, files, reviews, tasks, posts, client] = await Promise.all([lookups("clients", "members", "content_items"), list("files", (q) => q.eq("content_id", id).order("created_at")), list("content_reviews", (q) => q.eq("content_id", id).order("created_at")),
    list("tasks", (q) => q.eq("content_id", id).order("created_at")), list("posts", (q) => q.eq("content_id", id).order("platform")), record("clients", row.client_id)]);
  const [urls, sent] = await Promise.all([signedUrls(files.flatMap((f) => [f.path as string, ...(f.cover_path ? [String(f.cover_path)] : [])])), admin().from("events").select("id,type,created_at").eq("agency_id", m.agencyId).eq("entity_id", id).in("type", ["content.ready_for_review", "content.scheduled", "content.published"]).order("created_at", { ascending: false }).limit(20).then(must)]);
  const used = reviews.filter((r) => r.decision === "changes_requested").length, max = client?.max_revisions as number | null | undefined, s = row.status as string, name = client ? String(client.name) : "No client yet", who = first(client?.contact_name as string, "client"), Who = who === "client" ? "The client" : who, the = who === "client" ? "the client" : who;
  const go = (to: string, text: string, variant: "default" | "outline" = "default") => <StatusButton entity="content" id={id} to={to} variant={variant}>{text}</StatusButton>;
  const latest = newest(files), shots = latest.map((f) => ({ id: f.id, name: String(f.name), mime: f.mime as string | null, url: urls[f.path as string] ?? "", poster: f.cover_path ? urls[String(f.cover_path)] : undefined })), video = files.length ? isVideoFile(latest[0]) : ["Reel", "Video", "Story"].includes(String(row.format)), seconds = latest[0]?.seconds as number | null | undefined, ver = versions(files), on = (row.platforms as string[]) ?? [];
  const lastAsk = reviews.findLast((r) => r.decision === "changes_requested"), past = [...reviews.map((r) => ({ k: r.id, at: String(r.created_at), t: r.decision === "approved" ? `${Who} approved it` : r.decision === "reply" ? "Your team answered" : `${Who} asked for a change` })), ...sent.map((e) => ({ k: e.id, at: e.created_at, t: e.type === "content.scheduled" ? "Scheduled" : e.type === "content.published" ? "Published" : `Sent to ${the}` })), ...files.filter((f, i) => !i || Date.parse(String(f.created_at)) - Date.parse(String(files[i - 1].created_at)) > 60_000).map((f, i) => ({ k: f.id, at: String(f.created_at), t: i ? `Version ${i + 1} added` : isVideoFile(f) ? "Video added" : "Files added" })), { k: "made", at: String(row.created_at), t: "Post created" }].sort((a, b) => b.at.localeCompare(a.at));
  const quiet = "-mx-2 w-[calc(100%+16px)]";
  return (
    <PageShell fill area="content" tabs={false} crumb={[{ href: "/content", label: "Content" }]} title={String(row.title)}
      actions={<><span className="max-sm:hidden"><DeleteButton entity="content" id={id} name={String(row.title)} back="/content" /></span>
        {s === "Idea" && go("In Production", "Start on it")}{["In Production", "Revisions"].includes(s) && client && go("Ready for Client Review", `${s === "Revisions" ? "Send back" : "Send"} to ${who}`)}
        {s === "Ready for Client Review" && client && <RemindButton variant="default" what="review" id={client.id} client={name} name={client.contact_name as string} to={(client.email as string) ?? undefined} label={`Nudge ${who}`} />}{s === "Client Approved" && go("Scheduled", "Schedule")}{s === "Scheduled" && go("Published", "Mark as published")}</>}>
      <AutoRefresh active={s === "Ready for Client Review"} every={20} />
      <PostStage platforms={on} post={{ title: String(row.title), caption: String(row.caption ?? ""), client: client ? name : m.agency.name, color: (client?.color as number) ?? 8, handles: (client?.handles as string) ?? null, shots }}
        below={<div className="space-y-2.5"><div className="flex flex-wrap items-center justify-center gap-2.5 text-[13px] text-faint">{ver > 0 ? `Version ${ver}` : "Nothing uploaded yet"}<VersionPicker config={browserConfig()} agencyId={m.agencyId} contentId={id} label={ver ? "Upload a new version" : "Upload a video or pictures"} /></div>{files.length > 0 && <FileList files={files.map((f) => ({ id: f.id, name: String(f.name), url: urls[f.path as string] ?? "" })).reverse()} />}</div>}
        details={<><BigTitle entity="content" row={row} />
          {client && (reviews.length > 0 || s === "Ready for Client Review") && <section aria-label="Feedback" data-box className="space-y-3.5 px-4 py-3.5"><div className="flex items-center gap-2"><Mark of={s} /><h2 className="font-medium">{s === "Ready for Client Review" ? `With ${the}` : lastAsk && s === "Revisions" ? `${Who} asked for a change` : `What ${the} said`}</h2>{max != null && <span className={cn("ml-auto text-[13px] text-faint", used > max && "text-bad")}>{used} of {max} rounds used</span>}</div>
            {reviews.length ? <ul className="space-y-3">{reviews.map((r) => <li key={r.id} className={cn(r.decision === "reply" && "border-l-2 pl-3")}><p className="text-[13px] leading-[18px] text-faint" title={String(r.reviewer_email)}>{r.decision === "reply" ? "Your team" : Who}, <When iso={String(r.created_at)} />{r.decision === "approved" && ", approved it"}</p>{r.feedback ? <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{String(r.feedback)}</p> : null}</li>)}</ul> : <p className="text-muted-foreground">Waiting for an answer.</p>}{reviews.length > 0 && <ReplyBox id={id} name={the} />}</section>}
          <div data-plain className="space-y-7"><Section title="Where it goes"><PlatformPicker id={id} on={on} video={video} /></Section>
            <Section title="Caption"><FieldInput entity="content" id={id} field={field("caption")} value={row.caption} lookups={{}} className={quiet} /></Section>
            <Section title="What it's about"><FieldInput entity="content" id={id} field={field("description")} value={row.description} lookups={{}} className={quiet} /></Section>
            <Section title="Notes for the team" note="Clients never see this"><FieldInput entity="content" id={id} field={field("internal_notes")} value={row.internal_notes} lookups={{}} className={quiet} /></Section>
            <Section title="Tasks" action={<NewButton entity="tasks" defaults={{ content_id: id, client_id: row.client_id ?? "" }} label="New task" variant="ghost" size="sm" goto="/tasks" />}>{tasks.length ? <ul className="space-y-2.5">{tasks.map((t) => <li key={t.id} className="flex items-center gap-3"><TaskCheck was={String(t.status) === "In progress" ? "In progress" : "Not started"} id={t.id} name={String(t.name)} done={t.status === "Done"} /><a href={`/tasks?view=all&open=${t.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">{String(t.name)}</a><span className="text-[13px] text-faint">{t.due_date && t.status !== "Done" ? dueIn(String(t.due_date)) : ""}</span>{t.assignee_id ? <Person name={lk.members?.[t.assignee_id as string] ?? "?"} /> : null}</li>)}</ul> : <Empty>No tasks for this post.</Empty>}</Section>
            {posts.length > 0 && <Section title="Results"><div data-box><DataTable entity="posts" rows={posts} columns={["platform", "status", "reach"]} lookups={lk} linkTo="/posts" /></div></Section>}</div></>}
        side={<><Section title="Details"><Fields entity="content" row={row} lookups={lk} w={84} keys={["status", "client_id", "format", "publish_date", "assignee_id"]} names={{ client_id: "Client", publish_date: "Goes out", assignee_id: "Owner" }} />{seconds ? <p className="mt-1 flex gap-3 text-sm"><span className="w-[72px] shrink-0 text-[13px] leading-5 text-faint">Length</span><span className="px-2 tabular-nums">{clock(seconds)}</span></p> : null}</Section>
          <Section title="Activity"><ul className="space-y-2.5">{past.slice(0, 12).map((x) => <li key={x.k} className="flex gap-3"><span className="w-[72px] shrink-0 text-[13px] leading-5 text-faint"><LocalDay iso={x.at} /></span><span className="min-w-0">{x.t}</span></li>)}</ul></Section></>} />
    </PageShell>
  );
}
