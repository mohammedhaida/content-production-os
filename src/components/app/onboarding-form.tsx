"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import type { FormState } from "@/app/actions/auth";
import { submitOnboarding } from "@/app/actions/public";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { QUESTIONS } from "@/lib/onboarding";
import { cn } from "@/lib/utils";
import { useMounted } from "./bits";

type Answers = Record<string, string | string[]>;
type Props = { token: string; agency: string; known: Answers };
/** One question at a time. Answers stay in this browser until the form is sent, so people can stop and come back. */
export function OnboardingForm(p: Props) { return useMounted() ? <Form {...p} /> : null; }

function Form({ token, agency, known }: Props) {
  const key = `onboarding-${token}`;
  const [draft, setDraft] = useState<{ at: number; a: Answers }>(() => { try { const d = JSON.parse(localStorage.getItem(key) ?? ""); return { at: Math.min(Math.max(Number(d.at) || 0, -1), QUESTIONS.length - 1), a: { ...known, ...d.a } }; } catch { return { at: -1, a: known }; } });
  const [state, send, pending] = useActionState(async (s: FormState, fd: FormData) => { const r = await submitOnboarding(token, s, fd); if (r?.sent) try { localStorage.removeItem(key); } catch {} return r; }, null), [miss, setMiss] = useState(false);
  const { at, a } = draft, q = QUESTIONS[at], v = q ? (a[q.key] ?? (q.type === "multi" ? [] : "")) : "", last = at === QUESTIONS.length - 1;
  const save = (d: typeof draft) => { setDraft(d); setMiss(false); try { localStorage.setItem(key, JSON.stringify(d)); } catch {} };
  const set = (x: string | string[]) => save({ at, a: { ...a, [q.key]: x } }), go = (n: number) => save({ at: n, a });
  const next = (e: FormEvent) => {
    e.preventDefault();
    if (q.required && !(typeof v === "string" ? v.trim() : v.length)) { setMiss(true); return; }
    if (!last) return go(at + 1);
    const fd = new FormData();
    for (const [k, x] of Object.entries(a)) for (const y of [x].flat()) fd.append(k, y);
    startTransition(() => send(fd));
  };
  const bar = <><div className="fixed inset-x-0 top-0 h-1 bg-secondary"><div role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={QUESTIONS.length} aria-valuenow={state?.sent ? QUESTIONS.length : at + 1} className="h-full bg-brand transition-[width]" style={{ width: `${state?.sent ? 100 : ((at + 1) / QUESTIONS.length) * 100}%` }} /></div>
    <header className="flex items-center justify-between gap-4 px-5 py-6 sm:px-8"><span className="flex items-center gap-2.5 font-medium"><span aria-hidden className="grid size-7 place-items-center rounded-md bg-primary text-xs text-primary-foreground">{agency[0]}</span>{agency}</span>{at >= 0 && !state?.sent && <span className="text-right text-[13px] text-faint">Saved in this browser. You can stop and come back.</span>}</header></>;
  const big = "text-[28px] leading-9 font-semibold tracking-tight sm:text-4xl sm:leading-[44px]", wrap = "mx-auto flex w-full max-w-[640px] flex-1 flex-col justify-center px-5 pb-32";
  if (state?.sent) return <div className="flex min-h-screen flex-col">{bar}<main className={wrap}><h1 className={big}>Thank you</h1><p role="status" className="mt-2 text-muted-foreground">{state.sent}</p></main></div>;
  if (!q) return <div className="flex min-h-screen flex-col">{bar}<main className={wrap}><h1 className={big}>A few questions before we start</h1><p className="mt-3 text-base leading-7 text-muted-foreground">{QUESTIONS.length} questions, about 20 minutes. Take your time: everything we make for you builds on your answers.</p><div className="mt-7"><Button size="lg" onClick={() => go(0)}>Start</Button></div></main></div>;
  const many = q.type === "multi", pick = many || q.type === "choice";
  return <div className="flex min-h-screen flex-col">{bar}<main className={wrap}><form key={q.key} onSubmit={next}>
    <p className="mb-3 text-[13px] text-faint">{at + 1} of {QUESTIONS.length}{!q.required && ", optional"}</p><h1 id="question" className={big}>{q.label}</h1>{(q.help || many) && <p className="mt-2 text-muted-foreground">{q.help ?? "Pick as many as you like."}</p>}
    <div className="mt-6">{pick ? <div role="group" aria-labelledby="question" className="flex flex-wrap gap-2.5">{q.options!.map((o) => { const on = many ? v.includes(o) : v === o; return <button key={o} type="button" aria-pressed={on} onClick={() => set(many ? (on ? (v as string[]).filter((x) => x !== o) : [...v, o]) : o)} className={cn("rounded-xl border border-input bg-card px-4 py-2.5 font-medium outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring", on && "border-brand bg-brand-soft hover:bg-brand-soft")}>{o}</button>; })}</div>
      : q.type === "long" ? <Textarea autoFocus aria-labelledby="question" name={q.key} value={v} onChange={(e) => set(e.target.value)} className="min-h-36 text-base" /> : <Input autoFocus aria-labelledby="question" name={q.key} type={q.type === "email" ? "email" : "text"} value={v} onChange={(e) => set(e.target.value)} className="h-12 text-base" />}</div>
    {(miss || state?.error) && <p role="alert" className="mt-3 text-bad">{miss ? "We need an answer to this one." : state?.error}</p>}
    <div className="mt-7 flex gap-2.5"><Button type="button" size="lg" variant="ghost" onClick={() => go(at - 1)}>Back</Button><Button size="lg" disabled={pending}>{pending ? "Sending" : last ? "Send answers" : "Next question"}</Button></div></form></main></div>;
}
