"use client";

import Link from "next/link";
import { entity as get, type EntityKey } from "@/lib/entities";
import { money } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useOpen } from "./bits";
import { Avatar } from "./kit";
import { FieldInput, FieldValue, type Lookups, type Rec } from "./field";

const NUM = ["money", "number"];

/** `linkTo` opens the record on another page (for lists shown inside a panel). */
export function DataTable({ entity, rows, columns, lookups, sum = [], linkTo, empty }: { entity: EntityKey; rows: Rec[]; columns: string[]; lookups: Lookups; sum?: string[]; linkTo?: string; empty?: string }) {
  const e = get(entity), { href } = useOpen();
  const fields = columns.map((c) => e.fields.find((f) => f.key === c)!);
  if (!rows.length) return <p className="py-3 text-muted-foreground">{empty ?? `No ${e.title.toLowerCase()} yet.`}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead><tr className="border-b text-left text-[13px] text-faint">
          {fields.map((f) => <th key={f.key} scope="col" className={cn("h-9 pr-4 font-normal whitespace-nowrap last:pr-0", NUM.includes(f.type) && "text-right")}>{f.label}</th>)}</tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id} className="border-b transition-colors hover:bg-card">{fields.map((f) => (
            <td key={f.key} className={cn("h-[52px] max-w-80 py-2 pr-4 text-muted-foreground last:pr-0", f.key === e.name && "min-w-40", NUM.includes(f.type) && "text-right")}>
              {f.key === e.name
                ? <Link href={entity === "clients" ? `/clients/${r.id}` : entity === "content" ? `/content/${r.id}` : linkTo ? `${linkTo}?open=${r.id}` : href(r.id)} scroll={false} className="font-medium text-foreground underline-offset-4 hover:underline">{entity === "clients" ? <span className="flex items-center gap-3"><Avatar name={String(r[f.key])} color={r.color as number} />{String(r[f.key])}</span> : String(r[f.key])}</Link>
                : f.type === "checkbox" && !f.readonly ? <FieldInput entity={entity} id={r.id} field={f} value={r[f.key]} lookups={lookups} className="m-0" />
                : f.type === "longtext" ? <span className="line-clamp-2">{r[f.key] as string}</span>
                : <FieldValue field={f} value={r[f.key]} lookups={lookups} />}
            </td>))}</tr>))}</tbody>
        {sum.length > 0 && <tfoot><tr className="text-muted-foreground">{fields.map((f, i) => {
          const t = sum.includes(f.key) ? rows.reduce((a, r) => a + (Number(r[f.key]) || 0), 0) : null;
          return <td key={f.key} className={cn("py-3 pr-4 whitespace-nowrap last:pr-0", NUM.includes(f.type) && "text-right")}>
            {t != null ? <><span className="mr-1.5 text-xs">Total</span><span className="text-foreground tabular-nums">{f.type === "money" ? money(t) : t.toLocaleString("en-US")}</span></>
              : i === 0 ? <><span className="mr-1.5 text-xs">Rows</span><span className="text-foreground">{rows.length}</span></> : null}</td>;
        })}</tr></tfoot>}
      </table>
    </div>
  );
}
