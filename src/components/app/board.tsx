"use client";

import { DndContext, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { ChevronLeft, ChevronRight, Ellipsis } from "lucide-react";
import Link from "next/link";
import { useEffect, useOptimistic, useRef, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { updateField } from "@/app/actions/records";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { EntityKey } from "@/lib/entities";
import { cn } from "@/lib/utils";
import { useAction } from "./bits";
import { Mark } from "./mark";

const EDGE = "absolute inset-y-0 z-10 flex w-14 items-center from-canvas from-30% to-transparent max-sm:hidden dark:from-background", KNOB = "grid size-8 place-items-center rounded-full border border-input bg-popover shadow-pop hover:bg-muted";
type Item = { id: string; name: string; value: string; node: ReactNode };
/** `match` lists the statuses a column shows; dropping a card there sets `key`. */
type Col = { key: string; label: string; match?: string[]; count?: number; more?: { href: string; n: number }; add?: ReactNode };

export function Board({ entity, group, columns, items: rows }: { entity: EntityKey; group: string; columns: Col[]; items: Item[] }) {
  const [, start] = useTransition();
  const [items, move] = useOptimistic(rows, (s, m: { id: string; to: string }) => s.map((r) => (r.id === m.id ? { ...r, value: m.to } : r)));
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor));
  // when some steps don't fit, an arrow on that side says so
  const track = useRef<HTMLDivElement>(null), [more, setMore] = useState({ left: false, right: false });
  const look = () => { const t = track.current; if (!t) return; const left = t.scrollLeft > 8, right = t.scrollLeft + t.clientWidth < t.scrollWidth - 8; setMore((m) => (m.left === left && m.right === right ? m : { left, right })); };
  useEffect(() => { const t = track.current; if (!t) return; const o = new ResizeObserver(look); o.observe(t); return () => o.disconnect(); }, []);
  const slide = (way: number) => track.current?.scrollBy({ left: way * track.current.clientWidth * 0.7, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  const has = (c: Col, v: string) => (c.match ?? [c.key]).includes(v);
  const empty = columns.filter((c) => !items.some((r) => has(c, r.value)));
  function onDragEnd(e: DragEndEvent) {
    const id = String(e.active.id), col = columns.find((c) => c.key === String(e.over?.id)), from = rows.find((r) => r.id === id);
    if (!col || !from || has(col, from.value)) return;
    start(async () => {
      move({ id, to: col.key });
      const r = await updateField(entity, id, group, col.key);
      if (!r.ok) toast.error(r.error); else toast.success(`Moved to ${col.label}`, { description: from.name });
    });
  }
  return (
    <DndContext id={`board-${entity}`} sensors={sensors} onDragEnd={onDragEnd}>
      <div className="relative">
        <div ref={track} onScroll={look} className="flex min-h-[480px] items-stretch gap-3 overflow-x-auto px-4 pt-3 pb-6 max-sm:snap-x max-sm:snap-mandatory">
          {columns.filter((c) => !empty.includes(c)).map((c) => <Column key={c.key} col={c} items={items.filter((r) => has(c, r.value))} />)}
          {empty.length > 0 && <div className="w-[168px] shrink-0 max-sm:hidden"><p className="flex h-9 items-center px-1 text-[13px] text-faint">Empty right now</p><div className="space-y-2">{empty.map((c) => <Slot key={c.key} col={c} />)}</div></div>}
        </div>
        {more.left && <button type="button" aria-label="Show earlier steps" onClick={() => slide(-1)} className={cn(EDGE, "left-0 justify-start bg-linear-to-r")}><span className={KNOB}><ChevronLeft className="size-5" /></span></button>}
        {more.right && <button type="button" aria-label="Show later steps" onClick={() => slide(1)} className={cn(EDGE, "right-0 justify-end bg-linear-to-l")}><span className={KNOB}><ChevronRight className="size-5" /></span></button>}
      </div>
    </DndContext>
  );
}

/** A step with nothing in it. It still takes a card dropped on it. */
function Slot({ col }: { col: Col }) {
  const { setNodeRef, isOver } = useDroppable({ id: col.key });
  return <section ref={setNodeRef} aria-label={`${col.label}, empty`} className={cn("flex h-10 items-center gap-2 rounded-lg border bg-card px-3 text-[13px] font-medium text-muted-foreground", isOver && "border-brand bg-brand-soft")}><Mark of={col.key} />{col.label}<span className="ml-auto flex items-center text-faint tabular-nums">{col.add ?? 0}</span></section>;
}
function Column({ col, items }: { col: Col; items: Item[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: col.key });
  return (
    <section ref={setNodeRef} aria-label={col.label} className={cn("flex min-w-[218px] flex-1 basis-0 flex-col gap-2 rounded-xl max-sm:min-w-[84%] max-sm:snap-center sm:max-w-[300px]", isOver && "bg-brand-soft ring-1 ring-brand")}>
      <header className="flex h-9 items-center gap-2 pr-1 pl-1"><Mark of={col.key} /><h2 className="truncate font-medium">{col.label}</h2><span className="shrink-0 text-[13px] text-faint tabular-nums">{col.count ?? items.length}</span><span className="ml-auto flex">{col.add}</span></header>
      {items.map((r) => <Card key={r.id} item={r} />)}
      {col.more && <Link href={col.more.href} className="rounded-lg py-1.5 text-center text-[13px] font-medium text-muted-foreground hover:bg-accent">{col.more.n} more</Link>}
    </section>
  );
}

function Card({ item }: { item: Item }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: item.id });
  return <div ref={setNodeRef} {...attributes} {...listeners} aria-label={`Move ${item.name}`} style={{ transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined }}
    className={cn("relative touch-manipulation rounded-xl border bg-card shadow-raised outline-none transition-[border-color] hover:border-input focus-visible:ring-2 focus-visible:ring-ring dark:bg-sidebar", isDragging && "z-50 cursor-grabbing border-input shadow-pop")}>{item.node}</div>;
}

/** Everything you can do with a card without dragging it. */
export function CardMenu({ entity, id, group, name, href, moves, end }: { entity: EntityKey; id: string; group: string; name: string; href: string; moves: { to: string; label: string }[]; end?: { to: string; label: string } }) {
  const { pending, run } = useAction(), go = (to: string, label: string) => run(() => updateField(entity, id, group, to), { success: `${name}: ${label}` });
  return <span className="relative z-10 shrink-0" onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}><DropdownMenu><DropdownMenuTrigger disabled={pending} aria-label={`More for ${name}`} className="grid size-6 place-items-center rounded-md text-faint outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"><Ellipsis className="size-4" /></DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="min-w-48"><DropdownMenuItem asChild><Link href={href}>Open</Link></DropdownMenuItem><DropdownMenuSeparator />{moves.map((m) => <DropdownMenuItem key={m.to} onSelect={() => go(m.to, m.label)}>Move to {m.label}</DropdownMenuItem>)}
      {end && <><DropdownMenuSeparator /><DropdownMenuItem variant="destructive" onSelect={() => go(end.to, end.label)}>{end.label}</DropdownMenuItem></>}</DropdownMenuContent></DropdownMenu></span>;
}
