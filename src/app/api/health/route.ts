import { admin } from "@/lib/supabase/admin";

/** For uptime monitors: fails when the database is down or the worker has stopped picking up events. */
export async function GET() {
  const stale = new Date(Date.now() - 10 * 60_000).toISOString();
  const { count, error } = await admin().from("events").select("id", { count: "exact", head: true }).eq("status", "pending").lt("next_attempt_at", stale);
  if (error) return Response.json({ ok: false, database: false }, { status: 503 });
  return Response.json({ ok: !count, database: true, worker: !count }, { status: count ? 503 : 200 });
}
