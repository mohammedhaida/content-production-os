"use client";

import { Check } from "lucide-react";
import { removeFile } from "@/app/actions/files";
import { updateField } from "@/app/actions/records";
import { PLATFORMS } from "@/lib/entities";
import { cn } from "@/lib/utils";
import { ActionButton, useAction } from "./bits";
import { kindOn, Platform } from "./platforms";

/** Where a post goes. One click adds or removes a platform. */
export function PlatformPicker({ id, on, video }: { id: string; on: string[]; video: boolean }) {
  const { run, pending } = useAction();
  return <div role="group" aria-label="Platforms" className={cn("grid grid-cols-2 gap-2", pending && "opacity-60")}>{PLATFORMS.map((p) => { const yes = on.includes(p); return <button key={p} type="button" aria-pressed={yes} disabled={pending} onClick={() => run(() => updateField("content", id, "platforms", yes ? on.filter((x) => x !== p) : [...on, p]))}
    className={cn("flex h-[52px] items-center gap-2.5 rounded-lg border px-3 text-left outline-none hover:border-input focus-visible:ring-2 focus-visible:ring-ring", yes && "border-brand bg-brand-soft hover:border-brand")}><Platform of={p} size={20} /><span className="min-w-0 flex-1 text-[13px] leading-[17px]"><span className="block font-medium">{p}</span><span className="block truncate text-xs text-muted-foreground">{kindOn(p, video)}</span></span>
    <span aria-hidden className={cn("grid size-4 shrink-0 place-items-center rounded border border-input bg-background", yes && "border-brand bg-brand text-white")}>{yes && <Check className="size-3" strokeWidth={3} />}</span></button>; })}</div>;
}
export const FileList = ({ files }: { files: { id: string; name: string; url: string }[] }) => <details className="mx-auto max-w-[357px] text-[13px]"><summary className="cursor-pointer list-none text-center text-faint hover:text-foreground">{files.length === 1 ? "1 file" : `${files.length} files`}</summary>
  <ul className="mt-2 divide-y rounded-lg border bg-popover">{files.map((f) => <li key={f.id} className="flex items-center gap-2 py-1 pr-1 pl-3"><a href={f.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate hover:underline">{f.name}</a><ActionButton size="xs" variant="ghost" confirm={`This permanently deletes “${f.name}”.`} action={() => removeFile(f.id)}>Remove</ActionButton></li>)}</ul></details>;
