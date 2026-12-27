import Link from "next/link";
import { Cover, Empty, Lines, Stat } from "@/components/app/kit";
import { Section } from "@/components/app/page";
import { QuickReview } from "@/components/app/portal";
import { Tag } from "@/components/app/tag";
import { dueBy, isoDay, lastMonths, monthName, weekDay } from "@/lib/format";
import { label } from "@/lib/look";
import { portalContent, portalFiles, requirePortal } from "@/lib/portal";
import { admin, must } from "@/lib/supabase/admin";

const WORDS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
export default async function PortalHome({ params }: PageProps<"/portal/[clientId]">) {
  const { clientId } = await params, a = await requirePortal(clientId), today = isoDay(), [prev, cur] = lastMonths(2);
  const [items, posts] = await Promise.all([portalContent(clientId), admin().from("posts").select("name,reach,publish_date").eq("client_id", clientId).eq("status", "Published").gte("publish_date", `${prev}-01`).then(must)]);
  const review = items.filter((i) => i.status === "Ready for Client Review"), next = items.filter((i) => ["Scheduled", "Client Approved"].includes(i.status) && (!i.publish_date || i.publish_date >= today)).slice(0, 5), files = await portalFiles(clientId, review.map((i) => i.id));
  const now = posts.filter((p) => p.publish_date?.startsWith(cur)), sum = (l: typeof posts) => l.reduce((x, p) => x + p.reach, 0), before = sum(posts.filter((p) => p.publish_date?.startsWith(prev))), best = [...now].sort((x, y) => y.reach - x.reach)[0];
  const n = review.length, hi = a.client.contact_name && (a.preview || a.email.toLowerCase() === a.client.email?.toLowerCase()) ? `Hi ${a.client.contact_name.split(" ")[0]}` : "Hi", first = review.find((i) => i.publish_date)?.publish_date;
  return <main className="space-y-10">
    <div><h1 className="text-[28px] leading-10 font-semibold tracking-tight sm:text-4xl sm:leading-[44px]">{n ? `${hi}, ${WORDS[n] ?? n} ${n === 1 ? "post needs" : "posts need"} your OK` : `${hi}, you're all caught up`}</h1><p className="mt-1 text-muted-foreground">{n ? (first && first >= today ? `The first one goes out ${dueBy(first)}.` : `Approve ${n === 1 ? "it" : "them"}, or tell us what to change.`) : "Nothing is waiting for you right now."}</p></div>
    {n > 0 && <section aria-label="Waiting for your OK" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{review.map((i) => <article key={i.id}><Link href={`/portal/${clientId}/approve?post=${i.id}`} className="block hover:brightness-110"><Cover title={i.title} foot={i.format && label(i.format)} color={a.client.color} image={files.find((f) => f.contentId === i.id && /^image\//.test(f.mime ?? ""))?.url} className="h-48" /></Link>
      <p className="mt-2.5 text-[13px] text-muted-foreground">{[i.publish_date && weekDay(i.publish_date), ...i.platforms].filter(Boolean).join(", ") || "No date yet"}</p><QuickReview clientId={clientId} id={i.id} title={i.title} preview={a.preview} /></article>)}</section>}
    <div className="grid gap-x-14 gap-y-10 md:grid-cols-2">
      <Section title="Coming up">{next.length ? <Lines>{next.map((i) => <li key={i.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><div className="truncate font-medium">{i.title}</div><div className="text-[13px] text-faint">{[i.publish_date && weekDay(i.publish_date), ...i.platforms].filter(Boolean).join(", ")}</div></div><Tag>{i.status}</Tag></li>)}</Lines> : <Empty>Nothing scheduled yet.</Empty>}</Section>
      <Section title={`${monthName(cur)} so far`}><div className="grid grid-cols-2 gap-6"><Stat label="People reached" value={sum(now).toLocaleString("en-US")} sub={before ? `${monthName(prev)} was ${before.toLocaleString("en-US")}` : null} /><Stat label="Posts out" value={now.length} sub={a.client.posts_per_month ? `of ${a.client.posts_per_month} this month` : null} /></div>{best && best.reach > 0 && <p className="mt-4 text-muted-foreground">Best post: {best.name}, seen by {best.reach.toLocaleString("en-US")} people</p>}</Section></div>
  </main>;
}
