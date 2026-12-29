import { label, toneOf, type Tone } from "@/lib/look";
import { cn } from "@/lib/utils";

const DOT: Record<Tone, string> = { neutral: "", good: "var(--dot-green)", warn: "var(--dot-amber)", alert: "var(--dot-orange)", bad: "var(--dot-red)", accent: "var(--dot-green)", info: "var(--dot-blue)" };
/** A status in plain words, with a dot in its colour. Colour only ever means a status. `quiet` keeps a grey dot. */
export function Tag({ children, tone, quiet, className }: { children: string; tone?: Tone; quiet?: boolean; className?: string }) {
  const c = quiet ? "var(--dot-gray)" : DOT[tone ?? toneOf(children)];
  return <span className={cn("inline-flex h-6 max-w-full shrink-0 items-center gap-1.5 rounded-full border border-input bg-popover px-2 text-xs leading-4 font-medium whitespace-nowrap text-muted-foreground", c && "pl-[7px]", className)}>{c && <span aria-hidden className="size-[7px] shrink-0 rounded-full" style={{ background: c }} />}<span className="truncate">{label(children)}</span></span>;
}
export const Pill = Tag;
