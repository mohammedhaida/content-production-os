"use client";

import { ExternalLink } from "lucide-react";
import { useRef, useState } from "react";
import { updateField } from "@/app/actions/records";
import type { EntityKey, Field } from "@/lib/entities";
import { day, plainMoney } from "@/lib/format";
import { dotOf, label as plain } from "@/lib/look";
import { cn } from "@/lib/utils";
import { LocalTime, useAction, useMounted } from "./bits";
import { Avatar, ClientName, Person } from "./kit";
import { Platform, Platforms } from "./platforms";
import { Tag } from "./tag";

export type Lookups = Partial<Record<"clients" | "members" | "packages" | "content_items", Record<string, string>>> & { colors?: Record<string, number> };
export type Rec = Record<string, unknown> & { id: string };

export function FieldValue({ field, value, lookups }: { field: Field; value: unknown; lookups: Lookups }) {
  if (value == null || value === "" || (Array.isArray(value) && !value.length)) return null;
  switch (field.type) {
    case "status": return <Tag>{String(value)}</Tag>;
    case "select": return <Tag>{String(value)}</Tag>;
    case "multiselect": return <Platforms of={value} />;
    case "money": return <span className="tabular-nums">{plainMoney(value as number)}</span>;
    case "number": return <span className="tabular-nums">{(value as number).toLocaleString("en-US")}</span>;
    case "date": return <span className="whitespace-nowrap">{day(value as string).replace(/^([A-Z][a-z]{2})[a-z]*/, "$1")}</span>;
    case "datetime": return <LocalTime iso={value as string} />;
    case "relation": {
      const name = lookups[field.relation!]?.[value as string];
      return field.relation === "clients" && name ? <ClientName id={value as string} name={name} color={lookups.colors?.[value as string]} size={20} /> : field.relation === "members" && name ? <span className="inline-flex min-w-0 items-center gap-2"><Person name={name} size={20} /><span className="truncate">{name}</span></span> : <>{name ?? "None"}</>;
    }
    case "checkbox": return <>{value ? "Yes" : ""}</>;
    case "url": return <a href={String(value)} target="_blank" rel="noreferrer noopener" onClick={(e) => e.stopPropagation()} className="inline-flex max-w-60 items-center gap-1 text-brand hover:underline">
      <span className="truncate">{String(value).replace(/^https?:\/\//, "")}</span><ExternalLink className="size-3 shrink-0" /></a>;
    default: return <span className="whitespace-pre-wrap [overflow-wrap:anywhere]">{String(value)}</span>;
  }
}

const box = "w-full rounded-md bg-transparent px-2 py-1 text-sm outline-none hover:bg-muted focus:bg-background focus:ring-2 focus:ring-ring placeholder:text-[var(--faint)]";
const localInput = (iso: string) => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };

/** Saves as soon as you leave the field (or pick an option), like Notion. */
export function FieldInput({ entity, id, field, value, lookups, className, wrap }: { entity: EntityKey; id: string; field: Field; value: unknown; lookups: Lookups; className?: string; wrap?: boolean }) {
  const { run, pending } = useAction();
  const mounted = useMounted();
  const [reset, setReset] = useState(0);
  const skip = useRef(false);
  const save = (v: unknown) => run(async () => {
    const r = await updateField(entity, id, field.key, v);
    if (!r.ok) setReset((n) => n + 1); // put the saved value back
    return r;
  });
  if (field.readonly) return <div className="min-h-7 px-2 py-1 text-sm">{(<FieldValue field={field} value={value} lookups={lookups} />)}</div>;
  const label = field.label, cls = cn(box, pending && "opacity-60", className);

  if (field.type === "checkbox") return <input type="checkbox" aria-label={label} defaultChecked={!!value} key={`${value}${reset}`} onChange={(e) => save(e.target.checked)} className="m-2 size-4 " />;
  if (field.type === "multiselect") {
    const on = (value as string[]) ?? [];
    return <div className={cn("flex flex-wrap gap-1 px-1 py-0.5", pending && "opacity-60")} role="group" aria-label={label}>{field.options!.map((o) => (
      <button key={o} type="button" aria-pressed={on.includes(o)} disabled={pending} onClick={() => save(on.includes(o) ? on.filter((x) => x !== o) : [...on, o])}
        className={cn("flex h-7 items-center gap-1.5 rounded-lg border bg-popover px-2 text-[13px] font-medium text-faint hover:text-foreground", on.includes(o) && "border-brand bg-brand-soft text-foreground")}><Platform of={o} name size={14} /></button>))}</div>;
  }
  if (field.type === "select" || field.type === "status" || field.type === "relation") {
    const options = field.type === "relation" ? Object.entries(lookups[field.relation!] ?? {}).sort((a, b) => a[1].localeCompare(b[1])) : field.options!.map((o) => [o, o] as const);
    const name = field.type === "relation" ? lookups[field.relation!]?.[value as string] : undefined, face = name && field.relation === "members" ? <Person name={name} size={20} /> : name && field.relation === "clients" ? <Avatar name={name} color={lookups.colors?.[value as string]} size={20} /> : null, chip = field.type === "status" && !!value;
    const list = <select aria-label={label} key={`${value}${reset}`} defaultValue={(value as string) ?? ""} onChange={(e) => save(e.target.value)} disabled={pending} className={cn(cls, "cursor-pointer appearance-none", !value && "text-[var(--faint)]", face && "pl-9", chip && "field-sizing-content h-[26px] w-auto rounded-full border border-input bg-popover py-0 pr-3 pl-[23px] text-xs font-medium text-muted-foreground")}>
      {(!field.required || !value) && <option value="">Choose</option>}{options.map(([k, v]) => <option key={k} value={k}>{field.type === "relation" ? v : plain(v)}</option>)}</select>;
    return face || chip ? <span className="relative flex items-center">{chip ? <span aria-hidden className="pointer-events-none absolute left-2.5 size-[7px] rounded-full" style={{ background: dotOf(String(value)) }} /> : <span className="pointer-events-none absolute left-2 flex">{face}</span>}{list}</span> : list;
  }
  const initial = value == null ? "" : field.type === "money" ? plainMoney(value as number) : field.type === "datetime" ? (mounted ? localInput(value as string) : "") : String(value);
  const props = {
    "aria-label": label, placeholder: "Add", defaultValue: initial, className: cls,
    onBlur: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (skip.current) { skip.current = false; return; }
      const v = e.target.value;
      if (v !== initial) save(field.type === "datetime" && v ? new Date(v).toISOString() : v);
    },
  };
  const undo = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => { if (e.key === "Escape") { e.stopPropagation(); skip.current = true; e.currentTarget.value = initial; e.currentTarget.blur(); } };
  if (field.type === "longtext") return <textarea key={`${initial}${reset}`} {...props} onKeyDown={undo} rows={1} className={cn(cls, "field-sizing-content min-h-7 resize-none")} />;
  // a title: one line of text that may wrap on narrow screens
  if (wrap) return <textarea key={`${initial}${reset}`} {...props} onKeyDown={(e) => { undo(e); if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }} rows={1} className={cn(cls, "field-sizing-content resize-none")} />;
  // an empty date shows words instead of mm/dd/yyyy until someone clicks it
  if ((field.type === "date" || field.type === "datetime") && !initial) return <span className="relative block has-focus:[&>span]:hidden"><span aria-hidden className="pointer-events-none absolute inset-y-0 left-2 flex items-center text-sm text-faint">Pick a date</span>
    <input key={`${initial}${reset}`} {...props} type={field.type === "date" ? "date" : "datetime-local"} onKeyDown={(e) => { undo(e); if (e.key === "Enter") e.currentTarget.blur(); }} className={cn(cls, "not-focus:text-transparent [&:not(:focus)::-webkit-calendar-picker-indicator]:opacity-0")} /></span>;
  return <input key={`${initial}${reset}`} {...props} type={field.type === "date" ? "date" : field.type === "datetime" ? "datetime-local" : "text"}
    inputMode={field.type === "money" ? "decimal" : field.type === "number" ? "numeric" : undefined}
    onKeyDown={(e) => { undo(e); if (e.key === "Enter") e.currentTarget.blur(); }} />;
}
