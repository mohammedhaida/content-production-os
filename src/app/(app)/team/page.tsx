import Link from "next/link";
import { removeMember, setMemberRole } from "@/app/actions/settings";
import { ActionButton } from "@/components/app/bits";
import { Avatar, Person, Table } from "@/components/app/kit";
import { Group, PageShell } from "@/components/app/page";
import { InviteDialog } from "@/components/app/settings-forms";
import { Pill } from "@/components/app/tag";
import { FacePicker } from "@/components/app/uploads";
import { list } from "@/lib/data";
import { label, type Tone } from "@/lib/look";
import { browserConfig } from "@/lib/files";
import { requireMember } from "@/lib/session";

export const metadata = { title: "Team" };
export default async function Team() {
  const m = await requireMember();
  const [team, content, tasks, clients] = await Promise.all([list("members", (q) => q.order("created_at")), list("content_items", (q) => q.in("status", ["In Production", "Revisions", "Ready for Client Review", "Client Approved", "Scheduled", "Idea"]), "id,status,assignee_id,client_id"), list("tasks", (q) => q.in("status", ["Not started", "In progress"]), "id,assignee_id,client_id"), list("clients", (q) => q.in("stage", ["Paid - Onboarding", "Closed - Active Client"]).order("name"), "id,name,color,owner_id")]);
  const load = team.map((t) => ({ t, posts: content.filter((c) => c.assignee_id === t.id && ["In Production", "Revisions"].includes(c.status as string)).length, tasks: tasks.filter((x) => x.assignee_id === t.id).length, clients: clients.filter((c) => c.owner_id === t.id || content.some((x) => x.assignee_id === t.id && x.client_id === c.id)) })), total = (l: (typeof load)[number]) => l.posts + l.tasks;
  const can = team.filter((t) => t.role !== "owner" && m.isAdmin && (m.role === "owner" || t.role === "member"));
  return (
    <PageShell title="Team" sub="Who works on what, and who has room for more" area="team" actions={m.isAdmin && <InviteDialog canAddAdmin={m.role === "owner"} />}>
      <Table label="Team" cols={[{ label: "Person" }, { label: "Role" }, { label: "Clients", hide: true }, { label: "Workload" }, { label: "Tasks", right: true, hide: true }, { label: "Posts", right: true, hide: true }, ...(can.length ? [{ label: "", right: true }] : [])]} rows={load.map((l) => { const { t } = l, n = total(l), name = String(t.name) || String(t.email), [word, tone] = (n >= 12 ? ["Too much", "bad"] : n >= 6 ? ["Busy", "warn"] : ["Has room", "good"]) as [string, Tone];
        return { key: t.id, cells: [<span key="n" className="flex items-center gap-2.5">{t.id === m.id || m.isAdmin ? <FacePicker config={browserConfig()} what="member" id={t.id} name={name} agencyId={m.agencyId} has={!!t.photo_path}><Person name={name} size={28} /></FacePicker> : <Person name={name} size={28} />}<span className="min-w-0"><span className="block font-medium">{name}</span><span className="block text-[13px] leading-[18px] text-faint">{String(t.email)}{!t.user_id && ", invited"}</span></span></span>, label(String(t.role)),
          <span key="c" className="flex gap-1">{l.clients.slice(0, 8).map((c) => <Link key={c.id} href={`/clients/${c.id}`} title={String(c.name)} aria-label={String(c.name)}><Avatar name={String(c.name)} color={c.color as number} size={20} /></Link>)}</span>, <span key="w" title={`${l.tasks} open tasks and ${l.posts} posts being made`}><Pill tone={tone}>{word}</Pill></span>, <span key="t" className="text-foreground tabular-nums">{l.tasks}</span>, <span key="p" className="text-foreground tabular-nums">{l.posts}</span>,
          ...(can.length ? [can.includes(t) ? <span key="a" className="inline-flex gap-1">{m.role === "owner" && <ActionButton size="sm" variant="ghost" action={setMemberRole.bind(null, t.id, t.role === "admin" ? "member" : "admin")}>{t.role === "admin" ? "Make member" : "Make admin"}</ActionButton>}<ActionButton size="sm" variant="ghost" confirm={`${t.email} loses access to this workspace right away.`} action={removeMember.bind(null, t.id)}>Remove</ActionButton></span> : ""] : [])] }; })} />
      <Group title="Who can see what"><dl className="divide-y border-b">{[["Members", "Work on clients and content."], ["Admins", "Also send contracts and see invoices, spending and settings."], ["Clients", "Only see their own portal. Never your notes, tasks or other clients."]].map(([t, x]) => <div key={t} className="flex min-h-[42px] items-center gap-4 px-4 py-2 sm:px-5"><dt className="w-24 shrink-0 font-medium">{t}</dt><dd className="text-muted-foreground">{x}</dd></div>)}</dl></Group>
    </PageShell>
  );
}
