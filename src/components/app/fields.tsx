import { entity as get, type EntityKey } from "@/lib/entities";
import { FieldInput, type Lookups, type Rec } from "./field";

/** Editable details of a record: click a value, change it, done. */
export function Fields({ entity, row, keys, lookups = {}, w = 92, names = {} }: { entity: EntityKey; row: Rec; keys: string[]; lookups?: Lookups; w?: number; names?: Record<string, string> }) {
  const all = get(entity).fields;
  return <dl className="space-y-px">{keys.map((k) => { const f = all.find((x) => x.key === k)!; return <div key={k} className="flex items-start gap-2"><dt className="shrink-0 py-1 text-[13px] leading-5 text-faint" style={{ width: w }}>{names[k] ?? f.label}</dt><dd className="min-w-0 flex-1"><FieldInput entity={entity} id={row.id} field={f} value={row[k]} lookups={lookups} /></dd></div>; })}</dl>;
}
/** The page title, editable in place. */
export const TitleField = ({ entity, row }: { entity: EntityKey; row: Rec }) => { const e = get(entity); return <FieldInput entity={entity} id={row.id} field={e.fields.find((f) => f.key === e.name)!} value={row[e.name]} lookups={{}} className="block w-auto max-w-[46vw] min-w-20 field-sizing-content truncate px-1.5 py-0.5 text-sm font-medium" />; };
/** The same name, large, on the page itself. */
export const BigTitle = ({ entity, row }: { entity: EntityKey; row: Rec }) => { const e = get(entity); return <FieldInput wrap entity={entity} id={row.id} field={e.fields.find((f) => f.key === e.name)!} value={row[e.name]} lookups={{}} className="-mx-2 block w-auto max-w-[calc(100%+16px)] min-w-40 text-[22px] leading-7 font-semibold tracking-[-0.015em]" />; };
