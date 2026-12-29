import { eventName } from "@/lib/look";
import { admin } from "@/lib/supabase/admin";
import { AutoRefresh } from "./bits";
import { RetryButton } from "./client-actions";
import { Tag } from "./tag";

/** What the automations did for one client. Admins only. */
export const automations = async (agencyId: string, clientId: string, limit = 60) =>
  (await admin().from("events").select("id,type,status,error,created_at,event_runs(handler,result)").eq("agency_id", agencyId).eq("client_id", clientId).order("created_at", { ascending: false }).limit(limit)).data ?? [];
export type Auto = Awaited<ReturnType<typeof automations>>[number];
export const steps = (e: Auto) => e.event_runs.filter((r) => r.handler !== "Outgoing webhooks" || r.result);

/** Shown on top of a client while something runs or needs a hand. */
export function AutoStatus({ events }: { events: Auto[] }) {
  const working = events.some((e) => e.status === "pending" || e.status === "running"), stuck = events.filter((e) => e.error && e.status !== "done");
  if (!working && !stuck.length) return null;
  return <div className="space-y-2"><AutoRefresh active={working} />
    {working && !stuck.length && <p role="status" className="text-muted-foreground">Automatic steps are running.</p>}
    {stuck.map((e) => <div key={e.id} className="flex items-start justify-between gap-4 rounded-xl border border-bad-line bg-bad-soft px-4 py-3"><div className="min-w-0"><p className="font-medium">{eventName(e.type)}: one step didn&apos;t run <Tag>{e.status}</Tag></p><p className="whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]">{e.error}</p></div><RetryButton id={e.id} /></div>)}</div>;
}
