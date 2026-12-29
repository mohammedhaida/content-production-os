import { MonthBars, Stat, Stats } from "@/components/app/kit";
import { Section } from "@/components/app/page";
import { compact, count, lastMonths, monthName, shortDay } from "@/lib/format";
import { Platform } from "@/components/app/platforms";
import { Title } from "@/components/app/portal";
import { Bars } from "@/components/app/thumb";
import { change } from "@/lib/say";
import { requirePortal } from "@/lib/portal";
import { admin, must } from "@/lib/supabase/admin";

export default async function Results({ params }: PageProps<"/portal/[clientId]/performance">) {
  const { clientId } = await params; await requirePortal(clientId);
  const posts = must(await admin().from("posts").select("id,name,platform,url,publish_date,impressions,reach,likes,comments,shares,saves").eq("client_id", clientId).eq("status", "Published").order("reach", { ascending: false }).limit(1000));
  if (!posts.length) return <main><Title title="Results" sub="Your numbers show up here after the first post is published." /></main>;
  type P = (typeof posts)[number]; const months = lastMonths(6), cur = months[5], inM = (m: string) => posts.filter((p) => p.publish_date?.startsWith(m)), eng = (p: P) => p.likes + p.comments + p.shares + p.saves, sum = (l: P[], f: (p: P) => number) => l.reduce((a, p) => a + f(p), 0), n = (x: number) => x.toLocaleString("en-US");
  const now = inM(cur), before = sum(inM(months[4]), (p) => p.reach), prev = inM(months[4]), reach = sum(now, (p) => p.reach), seen = sum(now, (p) => p.impressions), react = sum(now, eng), month = monthName(cur), base = now.length ? now : posts, by = [...Map.groupBy(base, (p) => p.platform)].map(([k, l]) => ({ key: k, name: <Platform of={k} name />, sub: count(l.length, "post"), value: sum(l, eng) })).sort((a, b) => b.value - a.value);
  const past = months.map((m) => ({ label: monthName(m, { month: "short" }), value: sum(inM(m), (p) => p.reach) }));
  return <main className="mx-auto max-w-[860px] space-y-5"><Title title={now.length ? `${n(reach)} people saw your posts in ${month}` : `Nothing published in ${month} yet`} sub={before ? `${monthName(months[4])} ended at ${n(before)}.` : posts.some((p) => !p.publish_date?.startsWith(cur)) ? undefined : "This is your first month of results."} />
    <div className="overflow-hidden rounded-xl border [&>div>*]:border-b-0"><Stats three><Stat label="People reached" value={n(reach)} change={change(reach, before)} sub={`in ${month}`} /><Stat label="Times seen" value={n(seen)} change={change(seen, sum(prev, (p) => p.impressions))} sub={seen > reach ? "some people saw a post twice" : `in ${month}`} /><Stat label="Likes, comments, shares, saves" value={n(react)} sub={reach ? `${Math.round((react / reach) * 100)}% of people reached` : "none yet"} /></Stats></div>
    <Section className="rounded-xl border px-4 py-4 sm:px-5" title={now.length ? "Your best posts" : "Your best posts so far"}><Bars w="sm:w-[220px]" rows={base.slice(0, 5).map((p) => ({ key: p.id, name: p.url ? <a href={p.url} target="_blank" rel="noreferrer" className="font-medium hover:underline">{p.name}</a> : <span className="font-medium">{p.name}</span>, sub: [p.platform, p.publish_date && shortDay(p.publish_date)].filter(Boolean).join(", "), value: p.reach }))} /></Section>
    <Section className="rounded-xl border px-4 py-4 sm:px-5" title="Where people react most" note="Likes, comments, shares and saves"><Bars w="sm:w-[220px]" rows={by} /></Section>
    {past.filter((m) => m.value).length > 1 && <Section className="rounded-xl border px-4 py-4 sm:px-5" title="People reached by month"><MonthBars format={compact} data={past} /></Section>}
  </main>;
}
