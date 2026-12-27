import { label, toneOf, type Tone } from "@/lib/look";

const STYLE: Record<Tone, string> = { neutral: "bg-secondary text-muted-foreground", good: "bg-good-soft text-good", warn: "bg-warn-soft text-warn", bad: "bg-bad-soft text-bad", accent: "bg-brand-soft text-brand" };
/** A status in plain words. Colour only ever means a status. */
export const Tag = ({ children, tone }: { children: string; tone?: Tone }) =>
  <span className={`inline-flex max-w-full items-center rounded-md px-2 py-0.5 text-xs leading-[17px] whitespace-nowrap ${STYLE[tone ?? toneOf(children)]}`}><span className="truncate">{label(children)}</span></span>;
