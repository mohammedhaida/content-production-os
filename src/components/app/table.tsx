"use client";

import Link from "next/link";
import { entity as get, type EntityKey } from "@/lib/entities";
import { plainMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useOpen } from "./bits";
import { Avatar, TABLE } from "./kit";
import { FieldInput, FieldValue, type Lookups, type Rec } from "./field";

const NUM = ["money", "number"];

/** `linkTo` opens the record on another page (for lists shown inside a panel). */
export function DataTable({ entity, rows, columns, lookups, sum = [], linkTo, empty }: { entity: EntityKey; rows: Rec[]; columns: string[]; lookups: Lookups; sum?: string[]; linkTo?: string; empty?: string }) {
  const e = get(entity), { href } = useOpen();
  const fields = columns.map((c) => e.fields.find((f) => f.key === c)!);
  if (!rows.length) return <p data-frame className="rounded-xl border border-dashed border-input px-5 py-8 text-center text-muted-foreground">{empty ?? `No ${e.title.toLowerCase()} yet.`}</p>;
  return (
    <div data-frame className={TABLE.frame}>
      <table className="w-full">
        <thead><tr className={TABLE.head}>
          {fields.map((f) => <th key={f.key} scope="col" className={cn(TABLE.th, NUM.includes(f.type) && "text-right")}>{f.label}</th>)}</tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id} className={TABLE.row}>{fields.map((f) => (
            <td key={f.key} className={cn(TABLE.td, "max-w-80 text-muted-foreground", f.key === e.name && "min-w-40", NUM.includes(f.type) && "text-right")}>
              {f.key === e.name
                ? <Link href={entity === "clients" ? `/clients/${r.id}` : entity === "content" ? `/content/${r.id}` : linkTo ? `${linkTo}?open=${r.id}` : href(r.id)} scroll={false} className="font-medium text-foreground underline-offset-4 hover:underline">{entity === "clients" ? <span className="flex items-center gap-2.5"><Avatar name={String(r[f.key])} color={r.color as number} size={20} />{String(r[f.key])}</span> : String(r[f.key])}</Link>
                : f.type === "checkbox" && !f.readonly ? <FieldInput entity={entity} id={r.id} field={f} value={r[f.key]} lookups={lookups} className="m-0" />
                : f.type === "longtext" ? <span className="line-clamp-2">{r[f.key] as string}</span>
                : <FieldValue field={f} value={r[f.key]} lookups={lookups} />}
            </td>))}</tr>))}</tbody>
        {sum.length > 0 && <tfoot><tr className="border-t bg-sidebar text-muted-foreground">{fields.map((f, i) => {
          const t = sum.includes(f.key) ? rows.reduce((a, r) => a + (Number(r[f.key]) || 0), 0) : null;
          return <td key={f.key} className={cn("h-[42px] px-4 whitespace-nowrap", NUM.includes(f.type) && "text-right")}>
            {t != null ? <><span className="mr-1.5 text-xs">Total</span><span className="text-foreground tabular-nums">{f.type === "money" ? plainMoney(t) : t.toLocaleString("en-US")}</span></>
              : i === 0 ? <><span className="mr-1.5 text-xs">Rows</span><span className="text-foreground">{rows.length}</span></> : null}</td>;
        })}</tr></tfoot>}
      </table>
    </div>
  );
}
