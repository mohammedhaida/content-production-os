import Link from "next/link";
import { DeleteButton } from "@/components/app/bits";
import { NewButton } from "@/components/app/new-record";
import { FieldInput } from "@/components/app/field";
import { Fields, TitleField } from "@/components/app/fields";
import { Empty, Panel } from "@/components/app/kit";
import { PageShell } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { list, type Search } from "@/lib/data";
import { entity } from "@/lib/entities";
import { requireMember } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata = { title: "SOPs" };
/** "1. Title" starts a step; the lines under it explain it. */
function steps(body: string) {
  const out: { title: string; text: string[] }[] = [];
  for (const line of body.split("\n").map((l) => l.trim())) { const s = /^(?:\d+[.)]|[-*])\s*(.*)$/.exec(line); if (s) { if (s[1]) out.push({ title: s[1], text: [] }); } else if (line) { if (out.length) out.at(-1)!.text.push(line); else out.push({ title: line, text: [] }); } }
  return out;
}
export default async function Sops({ searchParams }: { searchParams: Search }) {
  await requireMember(); const { open, edit } = await searchParams, rows = await list("sops", (q) => q.order("name"));
  const row = rows.find((r) => r.id === open) ?? rows[0], groups = [...entity("sops").fields.find((f) => f.key === "department")!.options!, ""].map((d) => [d, rows.filter((r) => (r.department ?? "") === d)] as const).filter(([, l]) => l.length), list_ = row ? steps(String(row.body ?? "")) : [], editing = edit || (row && open && !list_.length);
  return (
    <PageShell title="Team" area="team" current="/sops" actions={<NewButton entity="sops" label="New SOP" />}>
      {!row ? <Empty>No SOPs yet. Write down how you do something once, so anyone can do it.</Empty> : <div className="grid gap-8 lg:grid-cols-[300px_minmax(0,1fr)]">
        <nav aria-label="SOPs" className="-mx-3 space-y-5">{groups.map(([d, l]) => <div key={d}><div className="px-3 pb-1.5 text-xs text-faint">{d || "Other"}</div>{l.map((r) => <Link key={r.id} href={`/sops?open=${r.id}`} scroll={false} aria-current={r.id === row.id ? "true" : undefined} className={cn("flex items-center gap-2 rounded-lg px-3 py-2 text-muted-foreground hover:bg-card hover:text-foreground", r.id === row.id && "bg-secondary text-foreground hover:bg-secondary")}><span className="min-w-0 flex-1 truncate">{String(r.name)}</span>{!r.done && <span className="text-xs text-faint">Draft</span>}</Link>)}</div>)}</nav>
        <Panel key={row.id} className="self-start sm:p-8">{editing ? <div className="space-y-5"><div className="flex items-start justify-between gap-3"><TitleField entity="sops" row={row} /><Button asChild><Link href={`/sops?open=${row.id}`} scroll={false}>Done</Link></Button></div>
          <Fields entity="sops" row={row} keys={["department", "purpose", "done"]} names={{ done: "Ready to use" }} /><div><p className="mb-2 text-faint">Start each step with a number, like “1. Read the brand page”. Add details on the line below.</p><FieldInput entity="sops" id={row.id} field={entity("sops").fields.find((f) => f.key === "body")!} value={row.body} lookups={{}} className="min-h-72 border bg-background p-4 leading-6" /></div><DeleteButton entity="sops" id={row.id} name={String(row.name)} back="/sops" /></div>
          : <><div className="flex items-start justify-between gap-3"><div><h2 className="text-[26px] leading-9 font-semibold tracking-tight">{String(row.name)}</h2><p className="text-faint">{[row.department, !row.done && "draft"].filter(Boolean).join(", ")}</p></div><Button variant="outline" asChild><Link href={`/sops?open=${row.id}&edit=1`} scroll={false}>Edit</Link></Button></div>
            {row.purpose ? <p className="mt-5 text-muted-foreground">{String(row.purpose)}</p> : null}{list_.length ? <ol className="mt-6 space-y-4">{list_.map((s, i) => <li key={i} className="flex gap-4"><span className="w-5 shrink-0 text-faint tabular-nums">{i + 1}</span><div><div className="font-medium">{s.title}</div>{s.text.map((x, j) => <p key={j} className="text-muted-foreground">{x}</p>)}</div></li>)}</ol> : <p className="mt-6 text-faint">No steps written yet.</p>}</>}</Panel></div>}
    </PageShell>
  );
}
