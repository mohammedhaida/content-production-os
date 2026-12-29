import { cn } from "@/lib/utils";

/** Contract text: lines that start with "# " are headings. */
export const ContractBody = ({ text, className }: { text: string; className?: string }) =>
  <div className={cn("space-y-2.5 text-muted-foreground [overflow-wrap:anywhere]", className)}>{text.split(/\n+/).filter(Boolean).map((l, i) => l.startsWith("# ") ? <h2 key={i} className="mb-1 pt-2.5 font-semibold text-foreground">{l.slice(2)}</h2> : <p key={i}>{l}</p>)}</div>;
