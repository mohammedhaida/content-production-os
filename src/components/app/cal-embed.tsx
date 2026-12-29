"use client";
import { useEffect, useRef } from "react";

type CalApi = ((...args: unknown[]) => void) & { q: unknown[]; ns: object; loaded: boolean };

/** Loads Cal.com's embed from their site. Their npm package has a commercial license, so it can't ship with this project. */
export function CalEmbed({ link }: { link: string }) {
  const box = useRef<HTMLDivElement>(null), started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const w = window as unknown as { Cal?: CalApi };
    if (!w.Cal) {
      const api: CalApi = Object.assign((...args: unknown[]) => { api.q.push(args); }, { q: [], ns: {}, loaded: true });
      w.Cal = api;
      document.head.appendChild(Object.assign(document.createElement("script"), { src: "https://app.cal.com/embed/embed.js", async: true }));
      w.Cal("init", { origin: "https://app.cal.com" });
    }
    w.Cal("inline", { elementOrSelector: box.current, calLink: link, config: { theme: "light", layout: "month_view" } });
  }, [link]);
  return <>
    <div ref={box} className="min-h-[600px] w-full" />
    <p className="mt-4 text-sm text-muted-foreground">Calendar not showing? <a className="underline" href={`https://cal.com/${link}`} target="_blank" rel="noreferrer">Open the booking page</a></p>
  </>;
}
