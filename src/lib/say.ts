import { count, daysTo, dueBy, shortDay } from "./format";
import type { Tone } from "./look";

/** An invoice's state in a few words. */
export function sayInvoice(i: object): [string, Tone] {
  const b = i as { status?: unknown; due_on?: unknown; issued_on?: unknown }, s = String(b.status), due = b.due_on as string | null;
  if (s === "Paid") return ["Paid", "good"];
  if (s === "Overdue" || (s === "Sent" && due && daysTo(due) < 0)) return [due && daysTo(due) < 0 ? `${count(-daysTo(due), "day")} late` : "Late", "bad"];
  if (s === "Sent") return [due && daysTo(due) <= 3 ? `Due ${dueBy(due)}` : b.issued_on && daysTo(String(b.issued_on)) === 0 ? "Sent today" : due ? `Due ${shortDay(due)}` : "Sent", "warn"];
  return [s, "neutral"];
}
/** "+60%" against the month before, when there is something to compare with. */
export const change = (now: number, before: number) => (before > 0 && now !== before ? { text: `${now > before ? "+" : "-"}${Math.round((Math.abs(now - before) / before) * 100)}%`, good: now > before } : null);
