"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

type Theme = "light" | "dark" | "system";
const EVENT = "theme-change", CHOICES = [["light", "Light", Sun], ["dark", "Dark", Moon], ["system", "Same as computer", Monitor]] as const;
/** Pages for clients are always light. */
const OPEN = /^\/(portal|book|contract|onboarding|sandbox)\//;
const read = (): Theme => { try { const v = localStorage.getItem("theme"); return v === "dark" || v === "system" ? v : "light"; } catch { return "light"; } };
const paint = () => { const t = OPEN.test(location.pathname) ? "light" : read(); document.documentElement.classList.toggle("dark", t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches)); };
const listen = (f: () => void) => { const m = matchMedia("(prefers-color-scheme: dark)"), on = () => { paint(); f(); }; addEventListener(EVENT, on); addEventListener("storage", on); m.addEventListener("change", on); return () => { removeEventListener(EVENT, on); removeEventListener("storage", on); m.removeEventListener("change", on); }; };

export const useTheme = () => useSyncExternalStore(listen, read, () => "light" as Theme);
/** Light, dark, or whatever the computer uses. Kept in this browser. */
export function ThemePicker() {
  const now = useTheme();
  return <div role="group" aria-label="Look" className="flex gap-1 px-2 py-1.5">{CHOICES.map(([k, name, Icon]) => <button key={k} type="button" aria-pressed={now === k} title={name} onClick={() => { try { localStorage.setItem("theme", k); } catch {} dispatchEvent(new Event(EVENT)); }}
    className={cn("grid h-7 flex-1 place-items-center rounded-md text-faint outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", now === k && "bg-secondary text-foreground")}><Icon className="size-4" /><span className="sr-only">{name}</span></button>)}</div>;
}
