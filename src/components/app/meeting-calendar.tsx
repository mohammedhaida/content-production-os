"use client";

import { useState } from "react";
import { useMounted } from "./bits";
import { Calendar, type CalItem } from "./calendar";
import { NewDialog } from "./new-record";

type Meeting = Omit<CalItem, "date" | "time" | "href"> & { at: string };
const two = (n: number) => String(n).padStart(2, "0"), localDay = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

/** Meetings sit on the day and hour of whoever is looking, so they are placed in the browser. */
export function MeetingCalendar({ month, meetings, side }: { month: string; meetings: Meeting[]; side?: React.ReactNode }) {
  const on = useMounted(), [day, setDay] = useState<string | null>(null);
  const items = on ? meetings.map(({ at, ...m }) => { const d = new Date(at); return { ...m, date: localDay(d), time: d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }), href: `/meetings?month=${month}&open=${m.id}` }; }) : [];
  return <><Calendar month={month} base="/meetings" side={side} items={items} today={on ? localDay(new Date()) : undefined} add={{ label: "Add a meeting", run: setDay }} agenda="No meetings this month." />
    <NewDialog key={day} entity="meetings" defaults={{ starts_at: `${day}T10:00` }} open={!!day} onOpenChange={(o) => { if (!o) setDay(null); }} /></>;
}
