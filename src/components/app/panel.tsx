"use client";

import { Trash2, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { deleteRecord } from "@/app/actions/records";
import { Button } from "@/components/ui/button";
import { entity as get, type EntityKey } from "@/lib/entities";
import { ActionButton, useOpen } from "./bits";
import { FieldInput, type Lookups, type Rec } from "./field";

/** Slides in from the right over the page; closing it takes `open` out of the address. */
export function Drawer({ name, id, bar, children }: { name: string; id: string; bar?: ReactNode; children: ReactNode }) {
  const { close } = useOpen(), ref = useRef<HTMLElement>(null);
  useEffect(() => { ref.current?.focus(); }, [id]);
  return (
    <>
      <div className="fixed inset-0 z-30 bg-black/60" onClick={close} />
      <aside ref={ref} tabIndex={-1} aria-label={name} onKeyDown={(k) => { if (k.key === "Escape" && !k.defaultPrevented) close(); }}
        className="fixed inset-y-0 right-0 z-40 w-full max-w-xl overflow-y-auto border-l bg-card outline-none">
        <div className="sticky top-0 z-10 flex justify-between bg-card px-3 py-2">
          <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={close}><X /></Button>{bar}
        </div>
        <div className="space-y-7 px-4 pb-16 sm:px-6">{children}</div>
      </aside>
    </>
  );
}

export function RecordPanel({ entity, row, lookups, top, children, canDelete = true }: { entity: EntityKey; row: Rec; lookups: Lookups; top?: ReactNode; children?: ReactNode; canDelete?: boolean }) {
  const e = get(entity), { close } = useOpen();
  const title = e.fields.find((f) => f.key === e.name)!;
  const groups = Map.groupBy(e.fields.filter((f) => f.key !== e.name), (f) => f.group ?? "");
  return (
    <Drawer name={String(row[e.name])} id={row.id} bar={canDelete && e.remove && <ActionButton variant="ghost" confirm={`This permanently deletes “${row[e.name]}”.`} action={async () => { const r = await deleteRecord(entity, row.id); if (r.ok) close(); return r; }}><Trash2 className="size-4" /> Delete</ActionButton>}>
      <FieldInput entity={entity} id={row.id} field={title} value={row[e.name]} lookups={lookups} className="px-2 text-[26px] leading-9 font-semibold tracking-tight" />
      {top}
      {[...groups].map(([g, fields]) => (
        <section key={g}>{g && <h3 className="mb-2 px-2 text-base font-semibold">{g}</h3>}
          <dl className="grid grid-cols-[minmax(110px,170px)_1fr] items-start gap-y-0.5">{fields.map((f) => (
            <div key={f.key} className="contents"><dt className="px-2 py-1 text-faint">{f.label}</dt>
              <dd className="min-w-0"><FieldInput entity={entity} id={row.id} field={f} value={row[f.key]} lookups={lookups} /></dd></div>))}</dl>
        </section>))}
      {children}
    </Drawer>
  );
}
