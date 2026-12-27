import Link from "next/link";
import { Cover } from "@/components/app/kit";
import { ReviewForm } from "@/components/app/portal";
import { Media } from "@/components/app/uploads";
import { weekDay } from "@/lib/format";
import { label } from "@/lib/look";
import { portalContent, portalFiles, requirePortal } from "@/lib/portal";

export default async function Approve({ params, searchParams }: PageProps<"/portal/[clientId]/approve">) {
  const { clientId } = await params, a = await requirePortal(clientId), review = (await portalContent(clientId)).filter((i) => i.status === "Ready for Client Review"), { post } = await searchParams, at = Math.max(0, review.findIndex((i) => i.id === post)), i = review[at], max = a.client.max_revisions;
  if (!i) return <main><h1 className="text-4xl leading-[44px] font-semibold tracking-tight">You&apos;re all caught up</h1><p className="mt-1 text-muted-foreground">We&apos;ll email you when the next post is ready.</p></main>;
  const files = await portalFiles(clientId, [i.id]), rounds = i.content_reviews.filter((r) => r.decision === "changes_requested"), used = rounds.length;
  return <main className="grid gap-x-12 gap-y-7 md:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
    <div className="space-y-3">{files.length ? files.map((f) => <Media key={f.id} file={f} className="max-h-[575px] w-full rounded-xl bg-card object-contain" />) : <Cover title={i.title} foot="No preview attached" color={a.client.color} className="aspect-[4/5] h-auto p-4" />}</div>
    <div className="space-y-7"><div><div className="flex items-center justify-between text-[13px] text-faint"><span>{at + 1} of {review.length}</span>{review.length > 1 && <Link href={`?post=${review[(at + 1) % review.length].id}`} className="hover:text-foreground">Next post</Link>}</div><h1 className="text-[26px] leading-9 font-semibold tracking-tight">{i.title}</h1><p className="text-muted-foreground">{[i.format && label(i.format), i.publish_date && `goes out ${weekDay(i.publish_date)}`, i.platforms.length > 0 && `on ${i.platforms.join(", ")}`].filter(Boolean).join(", ")}</p></div>
      {i.description && <p className="whitespace-pre-wrap text-muted-foreground">{i.description}</p>}
      {i.caption && <section><h2 className="mb-1.5 text-base font-semibold">Caption</h2><p className="whitespace-pre-wrap">{i.caption}</p></section>}
      {used > 0 && <section><h2 className="mb-1.5 text-base font-semibold">What you asked for</h2><ul className="space-y-1.5 text-muted-foreground">{rounds.map((r) => <li key={r.created_at} className="whitespace-pre-wrap">{r.feedback}</li>)}</ul></section>}
      <ReviewForm key={i.id} clientId={clientId} id={i.id} preview={a.preview} />
      {max != null && <p className="text-[13px] text-faint">Your plan includes {max} {max === 1 ? "round" : "rounds"} of changes per post. {used ? `You've used ${used}.` : "None used yet."}</p>}</div>
  </main>;
}
