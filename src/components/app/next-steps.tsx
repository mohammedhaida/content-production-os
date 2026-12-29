"use client";

import Link from "next/link";
import { Popover } from "radix-ui";
import { Button } from "@/components/ui/button";
import { RemindButton, type Nudge } from "./bits";
import { SendContractButton } from "./contract-dialog";

export type Step = { key: string; name: string; dot: string; text: string; remind?: Nudge; contract?: string; link: string; button: string };
/** The leads that are stuck, each with the one thing to do about it. */
export function NextSteps({ steps }: { steps: Step[] }) {
  if (!steps.length) return null;
  return <Popover.Root><Popover.Trigger asChild><Button variant="outline">Next steps<span className="rounded-full bg-brand-soft px-1.5 text-xs leading-[18px] text-brand tabular-nums">{steps.length}</span></Button></Popover.Trigger>
    <Popover.Portal><Popover.Content align="end" sideOffset={6} aria-label="Next steps" className="z-40 max-h-[70vh] w-[340px] max-w-[calc(100vw-2rem)] divide-y overflow-y-auto rounded-xl border bg-popover shadow-pop outline-none">{steps.map((s) => <div key={s.key} className="p-4"><p className="flex items-center gap-2 font-medium"><span aria-hidden className="size-[7px] rounded-full" style={{ background: s.dot }} />{s.name}</p><p className="mt-1 mb-2.5 text-[13px] leading-[18px] text-muted-foreground">{s.text}</p>
      {s.remind ? <RemindButton {...s.remind} label="Send reminder" variant="soft" size="sm" /> : s.contract ? <SendContractButton clientId={s.contract} variant="soft" /> : <Button variant="soft" size="sm" asChild><Link href={s.link}>{s.button}</Link></Button>}</div>)}</Popover.Content></Popover.Portal></Popover.Root>;
}
