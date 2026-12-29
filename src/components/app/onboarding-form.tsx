"use client";

import { Check } from "lucide-react";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import type { FormState } from "@/app/actions/auth";
import { submitOnboarding } from "@/app/actions/public";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { QUESTIONS, STEPS } from "@/lib/onboarding";
import { cn } from "@/lib/utils";
import { useMounted } from "./bits";
import { Public } from "./inputs";

type Answers = Record<string, string | string[]>;
type Props = { token: string; agency: string; logo?: string; client: string; known: Answers };
/** Five short steps. Answers stay in this browser until the form is sent, so people can stop and come back. */
export function OnboardingForm(p: Props) { return useMounted() ? <Form {...p} /> : null; }

const ask = (k: string) => QUESTIONS.find((q) => q.key === k)!, filled = (v?: string | string[]) => (typeof v === "string" ? !!v.trim() : !!v?.length);
function Form({ token, agency, logo, client, known }: Props) {
  const key = `onboarding-form-${token}`;
  const [draft, setDraft] = useState<{ at: number; a: Answers }>(() => { try { const d = JSON.parse(localStorage.getItem(key) ?? ""); return { at: Math.min(Math.max(Number(d.at) || 0, 0), STEPS.length - 1), a: { ...known, ...d.a } }; } catch { return { at: 0, a: known }; } });
  const [state, send, pending] = useActionState(async (s: FormState, fd: FormData) => { const r = await submitOnboarding(token, s, fd); if (r?.sent) try { localStorage.removeItem(key); } catch {} return r; }, null), [miss, setMiss] = useState<string[]>([]);
  const { at, a } = draft, step = STEPS[at], last = at === STEPS.length - 1, left = STEPS.slice(at).reduce((n, s) => n + s.minutes, 0), missing = (i: number) => STEPS[i].keys.filter((k) => ask(k).required && !filled(a[k]));
  const save = (d: typeof draft) => { setDraft(d); try { localStorage.setItem(key, JSON.stringify(d)); } catch {} };
  const set = (k: string, x: string | string[]) => { save({ at, a: { ...a, [k]: x } }); setMiss((m) => m.filter((y) => y !== k)); }, go = (n: number) => { save({ at: n, a }); setMiss([]); window.scrollTo(0, 0); };
  const next = (e: FormEvent) => {
    e.preventDefault();
    const gap = missing(at);
    if (gap.length) { setMiss(gap); document.getElementById(`q-${gap[0]}`)?.focus(); return; }
    if (!last) return go(at + 1);
    const back = STEPS.findIndex((_, i) => missing(i).length); // a saved draft can have a gap further up
    if (back >= 0) { save({ at: back, a }); setMiss(missing(back)); return; }
    const fd = new FormData();
    for (const [k, x] of Object.entries(a)) for (const y of [x].flat()) fd.append(k, y);
    startTransition(() => send(fd));
  };
  if (state?.sent) return <Public agency={agency} logo={logo} right={client} className="mx-auto w-full max-w-[560px] px-4 py-10 sm:px-6 sm:py-[70px]"><main><span aria-hidden className="grid size-[38px] place-items-center rounded-[10px] bg-good text-white"><Check className="size-5" /></span><h1 className="mt-6 text-[28px] leading-9 font-semibold tracking-[-0.025em]">Thank you</h1><p role="status" className="mt-0.5 text-muted-foreground">{state.sent}</p></main></Public>;
  return <Public agency={agency} logo={logo} right={client} className="mx-auto grid w-full max-w-[816px] items-start gap-5 px-4 py-6 sm:px-6 sm:py-11 md:grid-cols-[176px_minmax(0,1fr)] md:gap-[54px]">
    <nav aria-label="Steps"><ol className="flex gap-1.5 md:block md:space-y-3">{STEPS.map((s, i) => <li key={s.title} aria-current={i === at ? "step" : undefined} className="max-md:flex-1"><button type="button" disabled={i >= at} onClick={() => go(i)} className={cn("flex w-full items-center gap-2 text-left enabled:hover:underline", i < at ? "" : i === at ? "font-medium" : "text-faint")}><span className={cn("grid size-[19px] shrink-0 place-items-center rounded-full text-xs font-medium max-md:h-1 max-md:w-full max-md:text-[0px]", i < at ? "bg-primary text-primary-foreground" : cn("bg-secondary text-muted-foreground", i === at && "max-md:bg-primary"))}>{i < at ? <Check aria-hidden className="size-3 max-md:hidden" strokeWidth={2.5} /> : i + 1}</span><span className="max-md:sr-only">{s.title}</span></button></li>)}</ol></nav>
    <main className="min-w-0 rounded-xl border bg-card p-5 sm:p-[26px]"><form noValidate onSubmit={next}><h1 className="text-xl leading-7 font-semibold tracking-[-0.018em]">{step.title}</h1><p className="mt-0.5 text-[13px] text-muted-foreground">Step {at + 1} of {STEPS.length}, about {left} minutes left. Your answers are saved as you type.</p>
      <div className="mt-4 space-y-4">{step.keys.map((k) => { const q = ask(k), id = `q-${k}`, many = q.type === "multi", v = a[k] ?? (many ? [] : ""), bad = miss.includes(k), more = { "aria-describedby": q.help ? `${id}-help` : undefined, "aria-invalid": bad || undefined }; return <div key={k} className="space-y-1.5">
        {many || q.type === "choice" ? <span id={`${id}-label`} className="block text-[13px] leading-[18px] font-medium">{q.label}{!q.required && <Optional />}</span> : <Label htmlFor={id}>{q.label}{!q.required && <Optional />}</Label>}
        {many || q.type === "choice" ? <div role="group" id={id} tabIndex={-1} aria-labelledby={`${id}-label`} className="flex flex-wrap gap-2 outline-none">{q.options!.map((o) => { const on = many ? v.includes(o) : v === o; return <button key={o} type="button" aria-pressed={on} onClick={() => set(k, many ? (on ? (v as string[]).filter((x) => x !== o) : [...v, o]) : o)} className={cn("rounded-lg border border-input bg-card px-3 py-2 text-[13px] leading-[18px] font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/30", on && "border-brand bg-brand-soft text-brand hover:bg-brand-soft")}>{o}</button>; })}</div>
          : q.type === "long" ? <Textarea id={id} {...more} value={v} onChange={(e) => set(k, e.target.value)} className="min-h-10" /> : <Input id={id} {...more} type={q.type === "email" ? "email" : "text"} value={v} onChange={(e) => set(k, e.target.value)} />}
        {bad ? <p role="alert" className="text-[13px] leading-[18px] text-bad">We need an answer to this one.</p> : q.help && <p id={`${id}-help`} className="text-[13px] leading-[18px] text-faint">{q.help}</p>}</div>; })}</div>
      {state?.error && <p role="alert" className="mt-4 text-bad">{state.error}</p>}
      <div className="mt-5 flex justify-between gap-2">{at > 0 ? <Button type="button" variant="outline" onClick={() => go(at - 1)}>Back</Button> : <span />}<Button disabled={pending}>{pending ? "Sending" : last ? "Send answers" : `Next: ${STEPS[at + 1].title.toLowerCase()}`}</Button></div></form></main></Public>;
}
const Optional = () => <span className="ml-1 font-normal text-faint">Optional</span>;
