"use client";

import { Search } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Bell } from "./bell";
import { openSearch } from "./search";

const query = "(max-width: 767px)";
/** True on a phone-sized screen, false while the page is still loading. */
export const usePhone = () => useSyncExternalStore((f) => { const m = matchMedia(query); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, () => matchMedia(query).matches, () => null);

/** Search and news, on the right of the page's name. Bigger screens have them in the menu. */
export function PhoneTools() {
  if (!usePhone()) return null;
  return <span className="-mr-1 flex items-center"><button type="button" aria-label="Search" onClick={openSearch} className="grid size-9 place-items-center rounded-lg text-muted-foreground"><Search className="size-[18px]" /></button><Bell /></span>;
}
