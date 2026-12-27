import { Lines, Meter, MonthBars, Stat } from "@/components/app/kit";
import { Section } from "@/components/app/page";
import { compact, lastMonths, monthName, shortDay } from "@/lib/format";
import { requirePortal } from "@/lib/portal";
import { admin, must } from "@/lib/supabase/admin";

export default async function Results({ params }: PageProps<"/portal/[clientId]/performance">) {
  const { clientId } = await params; await requirePortal(clientId);
  const posts = must(await admin().from("posts").select("id,name,platform,url,publish_date,impressions,reach,likes,comments,shares,saves").eq("client_id", clientId).eq("status", "Published").order("reach", { ascending: false }).limit(1000));
  if (!posts.length) return <main><h1 className="text-4xl leading-[44px] font-semibold tracking-tight">Results</h1><p className="mt-1 text-muted-foreground">Your numbers show up here after the first post is published.</p></main>;
  const months = lastMonths(6), cur = months[5], inM = (m: string) => posts.filter((p) => p.publish_date?.startsWith(m)), eng = (p: (typeof posts)[number]) => p.likes + p.comments + p.shares + p.saves, sum = (l: typeof posts, f: (p: (typeof posts)[number]) => number) => l.reduce((a, p) => a + f(p), 0), n = (x: number) => x.toLocaleString("en-US");
  const reach = sum(inM(cur), (p) => p.reach), before = sum(inM(months[4]), (p) => p.reach), now = inM(cur), best = (now.length ? now : posts).slice(0, 5), by = [...Map.groupBy(posts, (p) => p.platform)].map(([k, l]) => ({ k, v: sum(l, eng) })).sort((a, b) => b.v - a.v);
  return <main className="space-y-10"><div><h1 className="text-[28px] leading-10 font-semibold tracking-tight sm:text-4xl sm:leading-[44px]">{n(reach)} people reached in {monthName(cur)}</h1><p className="mt-1 text-muted-foreground">{before ? `${monthName(months[4])} ended at ${n(before)}.` : "This is your first month of results."}</p></div>
    <MonthBars format={compact} data={months.map((m) => ({ label: monthName(m, { month: "short" }), value: sum(inM(m), (p) => p.reach) }))} />
    <Section title={now.length ? "Your best posts this month" : "Your best posts"}><Lines>{best.map((p) => <li key={p.id} className="flex items-center justify-between gap-4 py-3"><div className="min-w-0"><div className="truncate font-medium">{p.url ? <a href={p.url} target="_blank" rel="noreferrer" className="hover:underline">{p.name}</a> : p.name}</div><div className="text-[13px] text-faint">{[p.platform, p.publish_date && shortDay(p.publish_date)].filter(Boolean).join(", ")}</div></div><span className="shrink-0 tabular-nums">{n(p.reach)} people</span></li>)}</Lines></Section>
    <div className="grid gap-x-14 gap-y-10 md:grid-cols-2"><Section title="Since we started"><div className="grid grid-cols-3 gap-5"><Stat label="Impressions" value={compact(sum(posts, (p) => p.impressions))} /><Stat label="Reach" value={compact(sum(posts, (p) => p.reach))} /><Stat label="Engagement" value={compact(sum(posts, eng))} /></div></Section>
      <Section title="Engagement by platform"><ul className="space-y-3">{by.map((x) => <li key={x.k} className="flex items-center gap-4"><span className="w-20 text-muted-foreground">{x.k}</span><Meter value={x.v} max={by[0].v} className="flex-1" /><span className="w-14 text-right tabular-nums">{n(x.v)}</span></li>)}</ul><p className="mt-3 text-[13px] text-faint">Likes, comments, shares and saves.</p></Section></div>
  </main>;
}
