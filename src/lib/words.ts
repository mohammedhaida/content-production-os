const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
export const word = (n: number) => WORDS[n] ?? String(n);
export const first = (name: string | null | undefined, or = "") => name?.trim().split(/\s+/)[0] || or;
/** True when any of the texts contains what was typed. */
export const finds = (q: unknown, ...texts: unknown[]) => { const s = typeof q === "string" ? q.trim().toLowerCase() : ""; return !s || texts.some((t) => String(t ?? "").toLowerCase().includes(s)); };
