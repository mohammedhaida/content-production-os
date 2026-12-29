import Link from "next/link";
import { DeleteButton } from "@/components/app/bits";
import { NewButton } from "@/components/app/new-record";
import { FieldInput } from "@/components/app/field";
import { BigTitle, Fields } from "@/components/app/fields";
import { Blank } from "@/components/app/kit";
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
  const groups = [...entity("sops").fields.find((f) => f.key === "department")!.options!, ""].map((d) => [d, rows.filter((r) => (r.department ?? "") === d)] as const).filter(([, l]) => l.length), row = rows.find((r) => r.id === open) ?? groups[0]?.[1][0], list_ = row ? steps(String(row.body ?? "")) : [], editing = edit || (row && open && !list_.length);
  return (
    <PageShell title="SOPs" fill sub="How your agency does things, step by step" area="team" current="/sops" actions={<NewButton entity="sops" label="New SOP" />}>
      {!row ? <Blank title="No SOPs yet" action={<NewButton entity="sops" label="Write your first SOP" />}>Write down how you do something once, so anyone on your team can do it.</Blank> : <div className="md:flex md:h-full">
        <nav aria-label="SOPs" className="shrink-0 space-y-4 border-b px-3 py-4 md:w-[280px] md:overflow-y-auto md:border-r md:border-b-0">{groups.map(([d, l]) => <div key={d} className="space-y-0.5"><div className="px-2.5 pb-1.5 text-[13px] leading-[18px] text-faint">{d || "Other"}</div>{l.map((r) => <Link key={r.id} href={`/sops?open=${r.id}`} scroll={false} aria-current={r.id === row.id ? "true" : undefined} className={cn("flex items-center gap-2 rounded-lg px-2.5 py-[7px] text-[13px] leading-[18px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground", r.id === row.id && "bg-secondary text-foreground hover:bg-secondary")}><span className="min-w-0 flex-1 truncate">{String(r.name)}</span>{!r.done && <span className="text-xs text-faint">Draft</span>}</Link>)}</div>)}</nav>
        <div key={row.id} className="min-w-0 flex-1 px-4 py-6 sm:px-10 md:overflow-y-auto"><div className="max-w-[720px]">{editing ? <div className="space-y-5"><div className="flex items-start justify-between gap-3"><BigTitle entity="sops" row={row} /><Button asChild><Link href={`/sops?open=${row.id}`} scroll={false}>Done</Link></Button></div>
          <Fields entity="sops" row={row} keys={["department", "purpose", "done"]} names={{ done: "Ready to use" }} /><div><p className="mb-2 text-[13px] text-faint">Start each step with a number, like “1. Read the brand page”. Add details on the line below.</p><FieldInput entity="sops" id={row.id} field={entity("sops").fields.find((f) => f.key === "body")!} value={row.body} lookups={{}} className="min-h-72 border border-input bg-card p-4 leading-6" /></div><DeleteButton entity="sops" id={row.id} name={String(row.name)} back="/sops" /></div>
          : <><div className="flex items-center justify-between gap-3"><h2 className="text-[22px] leading-7 font-semibold tracking-[-0.015em]">{String(row.name)}</h2><Button variant="outline" asChild><Link href={`/sops?open=${row.id}&edit=1`} scroll={false}>Edit</Link></Button></div>
            {row.purpose ? <p className="mt-1.5 text-muted-foreground">{String(row.purpose)}</p> : null}{list_.length ? <ol className="mt-6 space-y-5">{list_.map((s, i) => <li key={i} className="flex gap-3.5"><span className="grid size-6 shrink-0 place-items-center rounded-md border text-[13px] font-medium tabular-nums">{i + 1}</span><div className="pt-0.5"><div className="font-medium">{s.title}</div>{s.text.map((x, j) => <p key={j} className="mt-0.5 text-muted-foreground">{x}</p>)}</div></li>)}</ol> : <p className="mt-4 text-faint">No steps written yet.</p>}</>}</div></div></div>}
    </PageShell>
  );
}
