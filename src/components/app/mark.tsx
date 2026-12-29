import { markOf } from "@/lib/look";

/** The round sign in front of a status. The more of it is filled, the further along it is. */
export function Mark({ of, size = 14, label }: { of: string; size?: number; label?: string }) {
  const [shape, tone] = markOf(of), c = `var(--dot-${tone})`;
  const pie = (part: number) => { const a = part * 2 * Math.PI, x = 7 + 3 * Math.sin(a), y = 7 - 3 * Math.cos(a); return `M7 7V4A3 3 0 ${part > 0.5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)}Z`; };
  const solid = shape === "tick" || shape === "alert" || shape === "cross";
  return <svg viewBox="0 0 14 14" width={size} height={size} className="shrink-0" {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
    {solid ? <circle cx="7" cy="7" r="6.5" fill={c} /> : <circle cx="7" cy="7" r="5.75" fill="none" stroke={c} strokeWidth="1.5" strokeDasharray={shape === "dotted" ? "1.4 1.61" : undefined} />}
    {shape === "quarter" && <path d={pie(0.25)} fill={c} />}{shape === "half" && <path d={pie(0.5)} fill={c} />}{shape === "most" && <path d={pie(0.75)} fill={c} />}{shape === "full" && <circle cx="7" cy="7" r="3" fill={c} />}
    {shape === "tick" && <path d="M4.2 7.2 6.2 9.2 9.9 5.1" fill="none" stroke="var(--background)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />}
    {shape === "alert" && <path d="M7 3.8v3.5M7 9.9v.1" fill="none" stroke="var(--background)" strokeWidth="1.6" strokeLinecap="round" />}
    {shape === "cross" && <path d="m5 5 4 4m0-4L5 9" fill="none" stroke="var(--background)" strokeWidth="1.5" strokeLinecap="round" />}</svg>;
}
