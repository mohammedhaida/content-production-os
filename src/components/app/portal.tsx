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

export function PortalNav({ base, waiting }: { base: string; waiting: number }) {
  const path = usePathname();
  return <nav aria-label="Portal" className="flex gap-1 overflow-x-auto [scrollbar-width:none]">{[["", "Home"], ["/approve", "Approve"], ["/calendar", "Calendar"], ["/performance", "Results"], ["/account", "Account"]].map(([p, l]) => <Link key={p} href={base + p} aria-current={path === base + p ? "page" : undefined}
    className={cn("shrink-0 rounded-lg px-3 py-2 text-[13px] font-medium text-muted-foreground hover:text-foreground", path === base + p && "bg-secondary text-foreground")}>{l}{p === "/approve" && waiting > 0 && <span className="ml-1.5 text-warn">{waiting}</span>}</Link>)}</nav>;
}

type Props = { clientId: string; id: string; title: string; preview: boolean };
/** On the home page: approve right away, or go to the post to say what should change. */
export function QuickReview({ clientId, id, title, preview }: Props) {
  const { pending, run } = useAction(), router = useRouter();
  return <div className="mt-3 grid grid-cols-2 gap-2"><Button disabled={pending || preview} aria-label={`Approve ${title}`} onClick={() => run(() => reviewContent(clientId, id, "approved", ""), { success: "Approved", then: () => router.refresh() })}>Approve</Button>
    <Button variant="outline" asChild><Link href={`/portal/${clientId}/approve?post=${id}`} aria-label={`Ask for changes to ${title}`}>Ask for changes</Link></Button></div>;
}

export function ReviewForm({ clientId, id, preview }: Omit<Props, "title">) {
  const [text, setText] = useState(""), box = useRef<HTMLTextAreaElement>(null), { pending, run } = useAction(), router = useRouter();
  const answer = (d: "approved" | "changes_requested") => {
    if (d === "changes_requested" && !text.trim()) { box.current?.focus(); toast.error("Tell us what to change first."); return; }
    run(() => reviewContent(clientId, id, d, text), { success: d === "approved" ? "Approved" : "Sent to the team", then: () => { router.replace(`/portal/${clientId}/approve`); router.refresh(); } });
  };
  return <div><label htmlFor="change" className="text-base font-semibold">Anything to change?</label><Textarea ref={box} id="change" value={text} onChange={(e) => setText(e.target.value)} placeholder="Tell us what to change." className="mt-2 min-h-28" />
    <div className="mt-4 grid grid-cols-2 gap-2.5"><Button size="lg" disabled={pending || preview} onClick={() => answer("approved")}>Approve</Button><Button size="lg" variant="outline" disabled={pending || preview} onClick={() => answer("changes_requested")}>Ask for changes</Button></div></div>;
}
