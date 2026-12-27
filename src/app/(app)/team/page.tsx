import Link from "next/link";
import { removeMember, setMemberRole } from "@/app/actions/settings";
import { ActionButton } from "@/components/app/bits";
import { Avatar, Meter, Person, Table } from "@/components/app/kit";
import { PageShell, Section } from "@/components/app/page";
import { InviteDialog } from "@/components/app/settings-forms";
import { list } from "@/lib/data";
import { label } from "@/lib/look";
import { requireMember } from "@/lib/session";

export const metadata = { title: "Team" };
export default async function Team() {
  const m = await requireMember();
  const [team, content, tasks, clients] = await Promise.all([list("members", (q) => q.order("created_at")), list("content_items", (q) => q.in("status", ["In Production", "Revisions", "Ready for Client Review", "Client Approved", "Scheduled", "Idea"]), "id,status,assignee_id,client_id"), list("tasks", (q) => q.in("status", ["Not started", "In progress"]), "id,assignee_id,client_id"), list("clients", (q) => q.in("stage", ["Paid - Onboarding", "Closed - Active Client"]).order("name"), "id,name,color,owner_id")]);
  const load = team.map((t) => ({ t, posts: content.filter((c) => c.assignee_id === t.id && ["In Production", "Revisions"].includes(c.status as string)).length, tasks: tasks.filter((x) => x.assignee_id === t.id).length, clients: clients.filter((c) => c.owner_id === t.id || content.some((x) => x.assignee_id === t.id && x.client_id === c.id)) })), total = (l: (typeof load)[number]) => l.posts + l.tasks;
  return (
    <PageShell title="Team" area="team" actions={m.isAdmin && <InviteDialog canAddAdmin={m.role === "owner"} />}>
      <Table label="Team" cols={[{ label: "Person" }, { label: "Role" }, { label: "Clients", hide: true }, { label: "Workload" }, { label: "Open tasks", right: true, hide: true }, { label: "Posts in production", right: true, hide: true }, { label: "", right: true }]} rows={load.map((l) => { const { t } = l, n = total(l), name = String(t.name) || String(t.email), [word, tone] = n >= 12 ? ["Overloaded", "bg-bad"] : n >= 6 ? ["Busy", "bg-brand"] : ["Has room", "bg-brand"];
        return { key: t.id, cells: [<span key="n" className="flex items-center gap-3"><Person name={name} size={32} /><span className="min-w-0"><span className="block font-medium">{name}</span><span className="block text-[13px] text-faint">{String(t.email)}{!t.user_id && ", invited"}</span></span></span>, label(String(t.role)),
          <span key="c" className="flex gap-1.5">{l.clients.slice(0, 6).map((c) => <Link key={c.id} href={`/clients/${c.id}`} title={String(c.name)} aria-label={String(c.name)}><Avatar name={String(c.name)} color={c.color as number} size={24} /></Link>)}</span>, <span key="w" title={`${l.tasks} open tasks and ${l.posts} posts in production`} className="flex items-center gap-3"><Meter value={n} max={14} tone={tone} className="w-24 sm:w-36" /><span className={n >= 12 ? "text-bad" : ""}>{word}</span></span>, l.tasks, l.posts,
          t.role !== "owner" ? <span key="a" className="inline-flex gap-1">{m.role === "owner" && <ActionButton size="xs" variant="ghost" action={setMemberRole.bind(null, t.id, t.role === "admin" ? "member" : "admin")}>{t.role === "admin" ? "Make member" : "Make admin"}</ActionButton>}{m.isAdmin && (m.role === "owner" || t.role === "member") && <ActionButton size="xs" variant="ghost" confirm={`${t.email} loses access to this workspace right away.`} action={removeMember.bind(null, t.id)}>Remove</ActionButton>}</span> : ""] }; })} />
      <div className="mt-9 grid gap-8 md:grid-cols-2"><Section title="Who can see what"><p className="text-muted-foreground">Members work on clients and content. Admins also send contracts and see invoices, spending and settings. The owner can change roles.</p></Section><Section title="Clients"><p className="text-muted-foreground">Clients only see their own portal. They never see your team notes, tasks or other clients.</p></Section></div>
    </PageShell>
  );
}
