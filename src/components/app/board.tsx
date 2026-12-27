"use client";

import { DndContext, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { useOptimistic, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { updateField } from "@/app/actions/records";
import type { EntityKey } from "@/lib/entities";
import { cn } from "@/lib/utils";

type Item = { id: string; name: string; value: string; node: ReactNode };
/** `match` lists the statuses a column shows; dropping a card there sets `key`. */
type Col = { key: string; label: string; match?: string[]; sub?: string };

export function Board({ entity, group, columns, items: rows }: { entity: EntityKey; group: string; columns: Col[]; items: Item[] }) {
  const [, start] = useTransition();
  const [items, move] = useOptimistic(rows, (s, m: { id: string; to: string }) => s.map((r) => (r.id === m.id ? { ...r, value: m.to } : r)));
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor));
  const has = (c: Col, v: string) => (c.match ?? [c.key]).includes(v);
  function onDragEnd(e: DragEndEvent) {
    const id = String(e.active.id), col = columns.find((c) => c.key === String(e.over?.id)), from = rows.find((r) => r.id === id);
    if (!col || !from || has(col, from.value)) return;
    start(async () => {
      move({ id, to: col.key });
      const r = await updateField(entity, id, group, col.key);
      if (!r.ok) toast.error(r.error);
    });
  }
  return (
    <DndContext id={`board-${entity}`} sensors={sensors} onDragEnd={onDragEnd}>
      <div className="-mx-2 grid auto-cols-[minmax(184px,1fr)] grid-flow-col overflow-x-auto pb-6">
        {columns.map((c) => <Column key={c.key} col={c} items={items.filter((r) => has(c, r.value))} />)}
      </div>
    </DndContext>
  );
}

function Column({ col, items }: { col: Col; items: Item[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: col.key });
  return (
    <section ref={setNodeRef} aria-label={col.label} className={cn("flex min-h-72 min-w-0 flex-col gap-2.5 rounded-xl p-2", isOver && "bg-card ring-1 ring-brand")}>
      <header className="mb-1 text-[13px] font-medium">{col.label}{col.sub ? <span className="block font-normal text-faint">{col.sub}</span> : <span className="ml-2 font-normal text-faint">{items.length}</span>}</header>
      {items.map((r) => <Card key={r.id} item={r} />)}
    </section>
  );
}

function Card({ item }: { item: Item }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: item.id });
  return <div ref={setNodeRef} {...attributes} {...listeners} aria-label={`Move ${item.name}`} style={{ transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined }}
    className={cn("touch-manipulation overflow-hidden rounded-xl border bg-card outline-none hover:border-input focus-visible:ring-1 focus-visible:ring-ring", isDragging && "relative z-50 cursor-grabbing border-input shadow-2xl")}>{item.node}</div>;
}
