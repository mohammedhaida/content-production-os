import { entity as get, type EntityKey } from "@/lib/entities";
import { FieldInput, type Lookups, type Rec } from "./field";

/** Editable details of a record: click a value, change it, done. */
export function Fields({ entity, row, keys, lookups = {}, w = 130, names = {} }: { entity: EntityKey; row: Rec; keys: string[]; lookups?: Lookups; w?: number; names?: Record<string, string> }) {
  const all = get(entity).fields;
  return <dl className="space-y-0.5">{keys.map((k) => { const f = all.find((x) => x.key === k)!; return <div key={k} className="flex items-start gap-2"><dt className="shrink-0 py-1 text-faint" style={{ width: w }}>{names[k] ?? f.label}</dt><dd className="min-w-0 flex-1"><FieldInput entity={entity} id={row.id} field={f} value={row[k]} lookups={lookups} /></dd></div>; })}</dl>;
}
/** The page title, editable in place. */
export const TitleField = ({ entity, row }: { entity: EntityKey; row: Rec }) => { const e = get(entity); return <FieldInput wrap entity={entity} id={row.id} field={e.fields.find((f) => f.key === e.name)!} value={row[e.name]} lookups={{}} className="-mx-2 block w-auto max-w-[calc(100%+16px)] min-w-40 text-[26px] leading-9 font-semibold tracking-tight" />; };
