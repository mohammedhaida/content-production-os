"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Track } from "@/lib/contract-track";
import { count, plainMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { cancelContract } from "@/app/actions/sales";
import { ActionButton, CopyButton, LocalTime, RemindButton } from "./bits";
import { Tag } from "./tag";

const WHAT: Record<string, string> = { created: "Contract created", sent: "Sent by email", reminder: "Reminder sent", email_opened: "Email opened", viewed: "Contract opened", sign_started: "Started signing", signed: "Signed", declined: "Declined", cancelled: "Cancelled" };
const DOT: Record<string, string> = { signed: "bg-good", declined: "bg-bad", cancelled: "bg-bad", viewed: "bg-brand", sign_started: "bg-brand", email_opened: "bg-brand" };

/** Where a contract is right now, and everything that happened to it. Follows along by itself while it's open.
 * `brief` leaves out the history and the reminder, for cards that already show them. */
export function ContractTracker({ id, initial, isAdmin, brief }: { id: string; initial?: Track | null; isAdmin: boolean; brief?: boolean }) {
  const [live, setLive] = useState<Track | null>(null), router = useRouter(), last = useRef(initial?.status);
  // whichever is newer: what the page was drawn with, or what was fetched since
  const t = live && live.id === id && (!initial || live.events.length >= initial.events.length) ? live : initial ?? null, open = !t || t.status === "Preparing" || t.status === "Sent";
  useEffect(() => {
    if (!open) return;
    let on = true;
    const load = async () => {
      if (document.visibilityState !== "visible") return;
      const r = await fetch(`/api/contracts/${id}`).then((x) => (x.ok ? (x.json() as Promise<Track>) : null), () => null);
      if (!on || !r) return;
      setLive(r);
      if (last.current && last.current !== r.status) router.refresh(); // the rest of the page moves along
      last.current = r.status;
    };
    void load();
    const i = setInterval(load, 3000);
    return () => { on = false; clearInterval(i); };
  }, [id, open, router]);
  if (!t) return <p role="status" className="py-6 text-muted-foreground">Getting the contract ready.</p>;
  const all = (k: string) => t.events.filter((e) => e.kind === k), views = all("viewed"), dead = t.status === "Declined" || t.status === "Cancelled";
  const signed = all("signed")[0], sent = all("sent")[0], mail = all("email_opened")[0];
  // someone who read or signed the contract got the email, even when their mail app hides that
  const steps = [["Sent", sent], ["Email opened", mail ?? views[0] ?? signed], ["Contract opened", views[0] ?? signed], ["Signed", signed]] as const;
  let nth = 0;
  const log = t.events.map((e) => ({ ...e, n: e.kind === "viewed" ? ++nth : 0 })).reverse();
  const cancel = isAdmin && open && <ActionButton variant="ghost" action={cancelContract.bind(null, id)} confirm="The link stops working for signing, and a signature will no longer start an invoice. If you use Documenso, delete the document there too.">Cancel contract</ActionButton>;
  return (
    <div className="space-y-3">
      {!brief && <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pb-1"><Tag>{t.status}</Tag><span className="text-muted-foreground">{[t.package, `${plainMoney(t.monthly)} a month`].filter(Boolean).join(", ")}</span></div>}
      {t.problem && <p role="alert" className="rounded-lg bg-bad-soft px-4 py-3 whitespace-pre-wrap text-bad">It couldn&apos;t be sent yet. {t.problem.replace(/^Send contract for signature: /, "")}</p>}
      <ol aria-label="Contract progress" className="grid grid-cols-2 gap-x-3 gap-y-3 rounded-lg bg-muted px-3.5 py-3 sm:grid-cols-4">{steps.map(([l, e]) => <li key={l} className={cn("flex gap-2", dead && "opacity-60")}><span aria-hidden className={cn("mt-px grid size-[18px] shrink-0 place-items-center rounded-full border border-input bg-card", e && "border-primary bg-primary text-primary-foreground")}>{e && <Check className="size-3" strokeWidth={2.5} />}</span><span className="min-w-0 text-[13px] leading-[18px]"><span className="block font-medium">{l}</span><span className="block text-faint">{e ? <LocalTime iso={e.at} short /> : dead ? "" : "Not yet"}</span></span></li>)}</ol>
      {t.status !== "Preparing" && <div className="flex flex-wrap items-center gap-2"><a href={t.url} target="_blank" rel="noreferrer" className="min-w-40 flex-1 truncate rounded-lg border border-input px-3 py-2 text-[13px] hover:underline">{t.url.replace(/^https?:\/\//, "")}</a><CopyButton size="default" label="Copy link" text={t.url} />{brief && cancel}</div>}
      {t.status !== "Preparing" && <p className="text-[13px] text-faint">{t.sentTo ? `Emailed to ${t.sentTo}. ` : ""}{views.length ? `Opened ${views.length === 1 ? "once" : views.length === 2 ? "twice" : count(views.length, "time")}.` : t.status === "Sent" ? "Not opened yet." : ""}</p>}
      {t.status === "Declined" && <p className="rounded-lg bg-bad-soft px-4 py-3">{t.reason ? `They declined: “${t.reason}”` : "They declined without giving a reason."}</p>}
      {t.status === "Signed" && <p className="flex items-center gap-2 text-good"><Check className="size-4" />Signed{t.signer ? ` by ${t.signer}` : ""}. The first invoice goes out on its own.</p>}
      {!brief && <>{isAdmin && open && <div className="flex flex-wrap gap-2 pt-1">{t.status === "Sent" && <RemindButton what="contract" id={id} to={t.sentTo} label="Send reminder" />}{cancel}</div>}
      <section className="border-t pt-4"><h3 className="mb-3 font-medium">Everything that happened</h3>
        <ol className="space-y-2.5">{log.map((e) => <li key={e.id} className="flex items-baseline gap-3"><span aria-hidden className={cn("size-[7px] shrink-0 rounded-full bg-input", DOT[e.kind])} /><span className="min-w-0 flex-1"><span>{e.kind === "viewed" && e.n > 1 ? `Contract opened again (${e.n})` : WHAT[e.kind]}</span>{e.detail && <span className="text-muted-foreground"> {{ sent: "to", reminder: "to", signed: "by", viewed: "on", sign_started: "on" }[e.kind] ?? ""} {e.detail}</span>}</span><span className="shrink-0 text-[13px] text-faint"><LocalTime iso={e.at} short /></span></li>)}</ol>
        {t.events.some((e) => e.kind === "sent") && <p className="mt-4 text-xs text-faint">Some email apps hide opens or open emails by themselves, so “Contract opened” is the one to trust.</p>}</section></>}
    </div>
  );
}
