import { Cover, Empty, Panel } from "@/components/app/kit";
import { More, Section } from "@/components/app/page";
import { Platforms } from "@/components/app/platforms";
import { QuickReview, Title } from "@/components/app/portal";
import { Tag } from "@/components/app/tag";
import { dueBy, isoDay, lastMonths, monthName, weekDay } from "@/lib/format";
import { label } from "@/lib/look";
import { portalContent, portalCovers, requirePortal, roundsLine } from "@/lib/portal";
import { admin, must } from "@/lib/supabase/admin";

const WORDS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
export default async function PortalHome({ params }: PageProps<"/portal/[clientId]">) {
  const { clientId } = await params, a = await requirePortal(clientId), today = isoDay(), [cur] = lastMonths(1), base = `/portal/${clientId}`;
  const [items, now] = await Promise.all([portalContent(clientId), admin().from("posts").select("name,reach").eq("client_id", clientId).eq("status", "Published").gte("publish_date", `${cur}-01`).order("reach", { ascending: false }).then(must)]);
  const review = items.filter((i) => i.status === "Ready for Client Review"), next = items.filter((i) => ["Scheduled", "Client Approved"].includes(i.status) && (!i.publish_date || i.publish_date >= today)).slice(0, 5), pics = await portalCovers(clientId, [...review, ...next].map((i) => i.id));
  const n = review.length, hi = a.client.contact_name && (a.preview || a.email.toLowerCase() === a.client.email?.toLowerCase()) ? `Hi ${a.client.contact_name.split(" ")[0]}` : "Hi", first = review.find((i) => i.publish_date)?.publish_date, reach = now.reduce((x, p) => x + p.reach, 0), best = now[0];
  return <main className="mx-auto max-w-[720px] space-y-6">
    <Title title={n ? `${hi}, ${WORDS[n] ?? n} ${n === 1 ? "post needs" : "posts need"} your OK` : `${hi}, you're all caught up`} sub={n ? `${first && first >= today ? `The first one goes out ${dueBy(first)}. ` : ""}Approve ${n === 1 ? "it" : "them"}, or tell us what to change.` : "Nothing is waiting for you right now."} />
    {n > 0 && <section aria-label="Waiting for your OK" className="space-y-4">{review.map((i) => <Panel key={i.id} className="flex flex-col gap-5 p-4 sm:flex-row sm:items-center sm:gap-[26px] sm:p-[22px]"><a href={`${base}/approve?post=${i.id}`} className="block shrink-0 sm:w-[132px]"><Cover title={i.title} color={a.client.color} image={pics[i.id]?.image} className="rounded-xl max-sm:mx-auto max-sm:max-w-60" /></a>
      <div className="min-w-0 space-y-3"><p className="flex items-center gap-2 text-[13px] text-faint"><Platforms of={i.platforms} />{i.format ? label(i.format) : "Post"}</p><h2 className="text-[17px] leading-6 font-semibold tracking-[-0.01em]">{i.title}</h2>{(i.caption || i.description) && <p className="line-clamp-3 whitespace-pre-wrap text-muted-foreground">{i.caption || i.description}</p>}{i.publish_date && <p className="text-[13px] text-faint">Goes out {weekDay(i.publish_date)}.</p>}<QuickReview clientId={clientId} id={i.id} title={i.title} preview={a.preview} />{a.client.max_revisions != null && <p className="text-[13px] leading-[18px] text-faint">{roundsLine(a.client.max_revisions, i.content_reviews.filter((r) => r.decision === "changes_requested").length)}</p>}</div></Panel>)}</section>}
    <div className="grid items-start gap-4 sm:grid-cols-2">
      <Section className="rounded-xl border px-4 py-4 sm:px-5" title="Coming up" action={<More href={`${base}/calendar`}>Calendar</More>}>{next.length ? <ul className="space-y-3">{next.map((i) => <li key={i.id} className="flex items-center gap-2.5"><Cover title={i.title} color={a.client.color} image={pics[i.id]?.image} className="w-[30px] rounded" /><div className="min-w-0 flex-1"><div className="truncate font-medium">{i.title}</div><div className="text-[13px] leading-[18px] text-faint">{[i.publish_date ? weekDay(i.publish_date) : "No date yet", ...i.platforms].join(", ")}</div></div><Tag>{i.status}</Tag></li>)}</ul> : <Empty>Nothing scheduled yet.</Empty>}</Section>
      <Section className="rounded-xl border px-4 py-4 sm:px-5" title={`${monthName(cur)} so far`} action={<More href={`${base}/performance`}>Results</More>}><dl className="grid grid-cols-2 gap-4">{[[reach.toLocaleString("en-US"), "people reached"], [`${now.length}${a.client.posts_per_month ? ` of ${a.client.posts_per_month}` : ""}`, "posts out"]].map(([v, l]) => <div key={l} className="flex flex-col-reverse"><dt className="text-[13px] leading-[18px] text-faint">{l}</dt><dd className="text-[22px] leading-8 font-semibold tracking-[-0.02em] tabular-nums">{v}</dd></div>)}</dl>{best && best.reach > 0 && <p className="mt-3.5 border-t pt-3 text-muted-foreground">Best post: “{best.name}”, seen by {best.reach.toLocaleString("en-US")} people.</p>}</Section></div>
  </main>;
}
