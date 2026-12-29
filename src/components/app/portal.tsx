"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { reviewContent } from "@/app/actions/public";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useAction } from "./bits";

/** The heading every portal page starts with. */
export const Title = ({ title, sub }: { title: string; sub?: string }) => <div className="pb-1"><h1 className="text-[22px] leading-7 font-semibold tracking-[-0.015em]">{title}</h1>{sub && <p className="mt-0.5 text-muted-foreground">{sub}</p>}</div>;

export function PortalNav({ base, waiting }: { base: string; waiting: number }) {
  const path = usePathname();
  return <nav aria-label="Portal" className="flex gap-0.5 overflow-x-auto py-2 [scrollbar-width:none]">{[["", "Home"], ["/approve", "Approve"], ["/calendar", "Calendar"], ["/performance", "Results"], ["/account", "Account"]].map(([p, l]) => <Link key={p} href={base + p} aria-current={path === base + p ? "page" : undefined}
    className={cn("flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] leading-[18px] font-medium text-muted-foreground hover:text-foreground", path === base + p && "bg-secondary text-foreground")}>{l}{p === "/approve" && waiting > 0 && <span className="grid h-4 min-w-4 place-items-center rounded-[5px] bg-brand px-1 text-xs text-white">{waiting}</span>}</Link>)}</nav>;
}

type Props = { clientId: string; id: string; title: string; preview: boolean };
/** On the home page: approve right away, or go to the post to say what should change. */
export function QuickReview({ clientId, id, title, preview }: Props) {
  const { pending, run } = useAction(), router = useRouter();
  return <div className="flex flex-wrap gap-2"><Button disabled={pending || preview} aria-label={`Approve ${title}`} onClick={() => run(() => reviewContent(clientId, id, "approved", ""), { success: "Approved", then: () => router.refresh() })}>Approve</Button>
    <Button variant="outline" asChild><Link href={`/portal/${clientId}/approve?post=${id}`} aria-label={`Ask for changes to ${title}`}>Ask for changes</Link></Button></div>;
}

export function ReviewForm({ clientId, id, preview, left }: Omit<Props, "title"> & { left: number | null }) {
  const [text, setText] = useState(""), box = useRef<HTMLTextAreaElement>(null), { pending, run } = useAction(), router = useRouter();
  const answer = (d: "approved" | "changes_requested") => {
    if (d === "changes_requested" && !text.trim()) { box.current?.focus(); box.current?.scrollIntoView({ block: "center" }); toast.error("Tell us what to change first."); return; }
    run(() => reviewContent(clientId, id, d, text), { success: d === "approved" ? "Approved" : "Sent to the team", then: () => { router.replace(`/portal/${clientId}/approve`); router.refresh(); } });
  };
  return <><section><div className="mb-3 flex items-center justify-between gap-3"><label htmlFor="change" className="font-medium">Anything to change?</label>{left != null && <span className="text-[13px] text-faint">{left > 0 ? `${left} ${left === 1 ? "round" : "rounds"} left` : "No rounds left in your plan"}</span>}</div><Textarea ref={box} id="change" value={text} onChange={(e) => setText(e.target.value)} placeholder="Write it here, in your own words. We take it from there." className="min-h-[76px]" /></section>
    {/* on a phone the two answers stay in reach of the thumb */}
    <div className="flex gap-2 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-10 max-md:flex-row-reverse max-md:border-t max-md:bg-card max-md:p-4 max-md:[&>button]:h-11 max-md:[&>button]:flex-1"><Button disabled={pending || preview} onClick={() => answer("approved")}>Approve</Button><Button variant="outline" disabled={pending || preview} onClick={() => answer("changes_requested")}>Ask for changes</Button></div>
    <p className="text-[13px] text-faint">Nothing goes out until you approve it.</p></>;
}
