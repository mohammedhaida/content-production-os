"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { StepBar } from "./kit";
import { Mark } from "./mark";

export type StartStep = { title: string; text: string; href: string; button: string; done: boolean };
const WAY = [["Call Booked", "Call"], ["Contract Sent", "Contract"], ["Invoice Sent", "Invoice"], ["Paid - Onboarding", "Onboarding"], ["In Production", "Content"], ["Published", "Published"]];

/** The first things to do in a new workspace. Each one ticks itself off, and this leaves when they're all done. */
export function GettingStarted({ steps, name, fresh }: { steps: StartStep[]; name: string; fresh: boolean }) {
  const [gone, setGone] = useState(false), done = steps.filter((s) => s.done).length, now = steps.findIndex((s) => !s.done);
  if (gone) return null;
  const hide = () => { document.cookie = `hide-start=1; path=/; max-age=31536000; samesite=lax`; setGone(true); };
  return <section aria-label="Get set up" className={cn("mx-auto max-w-[760px] px-4 sm:px-10", fresh ? "py-10 sm:py-14" : "py-7")}>
    <div className="flex items-start justify-between gap-4"><div><h2 className="text-[22px] leading-7 font-semibold tracking-[-0.015em]">{fresh ? `Welcome, ${name}. Let's bring in your first client.` : "Finish setting up"}</h2><p className="mt-1 text-muted-foreground">{steps.length === 4 ? "Four" : steps.length} steps, in any order. Each one ticks itself off when it&apos;s done.</p></div>{!fresh && <Button variant="ghost" size="sm" onClick={hide}>Hide</Button>}</div>
    <div className="mt-6 flex items-center gap-3"><span className="flex-1"><StepBar of={steps.length} at={done} /></span><span className="text-[13px] leading-[18px] text-muted-foreground tabular-nums">{done} of {steps.length} done</span></div>
    <ol data-box className="mt-5 divide-y">{steps.map((s, i) => <li key={s.title} className="flex min-h-[66px] items-center gap-3 px-4 py-3 sm:px-5"><Mark of={s.done ? "done" : "open"} label={s.done ? "Done" : "Not yet"} />
      <span className="min-w-0 flex-1"><span className={cn("block font-medium", s.done && "font-normal text-muted-foreground")}>{s.title}</span><span className="block text-[13px] leading-[18px] text-muted-foreground">{s.text}</span></span>{s.done ? <span className="text-[13px] text-faint">Done</span> : <Button variant={i === now ? "default" : "outline"} asChild><Link href={s.href}>{s.button}</Link></Button>}</li>)}</ol>
    {fresh && <div className="mt-7"><p className="text-[13px] leading-[18px] text-faint">How a client moves through the system</p><ol className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-2 text-[13px] leading-[18px] font-medium text-muted-foreground">{WAY.map(([k, l], i) => <li key={k} className="flex items-center gap-2">{i > 0 && <ChevronRight aria-hidden className="size-3.5 text-faint" />}<span className="flex items-center gap-1.5"><Mark of={k} />{l}</span></li>)}</ol></div>}</section>;
}
