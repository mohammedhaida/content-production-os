import Link from "next/link";
import { Cover } from "@/components/app/kit";
import { Section } from "@/components/app/page";
import { Platforms } from "@/components/app/platforms";
import { ReviewForm, Title } from "@/components/app/portal";
import { Media } from "@/components/app/uploads";
import { weekDay } from "@/lib/format";
import { label } from "@/lib/look";
import { portalContent, portalFiles, requirePortal } from "@/lib/portal";
import { cn } from "@/lib/utils";

export default async function Approve({ params, searchParams }: PageProps<"/portal/[clientId]/approve">) {
  const { clientId } = await params, a = await requirePortal(clientId), review = (await portalContent(clientId)).filter((i) => i.status === "Ready for Client Review"), { post } = await searchParams, at = Math.max(0, review.findIndex((i) => i.id === post)), i = review[at], max = a.client.max_revisions;
  if (!i) return <main><Title title="You're all caught up" sub="We'll email you when the next post is ready." /></main>;
  const files = await portalFiles(clientId, i.id), talk = i.content_reviews.filter((r) => r.decision !== "approved").sort((x, y) => x.created_at.localeCompare(y.created_at)), used = talk.filter((r) => r.decision === "changes_requested").length;
  return <main className="mx-auto grid max-w-[960px] items-start gap-5 pb-20 md:grid-cols-[minmax(0,400px)_minmax(0,1fr)] md:gap-10 md:pb-0">
    <div className="space-y-3">{files.length ? files.map((f) => <Media key={f.id} file={f} className="max-h-[640px] w-full rounded-xl border bg-muted object-contain" />) : <Cover title={i.title} color={a.client.color} className="rounded-xl" />}</div>
    <div data-plain className="space-y-6"><div><div className="flex items-center justify-between text-[13px] leading-[18px] text-faint"><span>{at + 1} of {review.length}</span>{review.length > 1 && <Link href={`?post=${review[(at + 1) % review.length].id}`} className="font-medium text-muted-foreground hover:text-foreground">Next post</Link>}</div><h1 className="mt-1 text-[22px] leading-7 font-semibold tracking-[-0.015em]">{i.title}</h1><p className="mt-1.5 flex flex-wrap items-center gap-2 text-muted-foreground"><Platforms of={i.platforms} />{[i.format ? label(i.format) : "Post", i.publish_date && `goes out ${weekDay(i.publish_date)}`].filter(Boolean).join(", ")}</p></div>
      {i.description && <p className="whitespace-pre-wrap text-muted-foreground">{i.description}</p>}
      {i.caption && <Section title="Caption"><p className="whitespace-pre-wrap">{i.caption}</p></Section>}
      {talk.length > 0 && <Section title="What you asked for"><ul className="space-y-2.5">{talk.map((r) => { const us = r.decision === "reply"; return <li key={r.created_at} className={cn("rounded-lg px-3.5 py-3", us ? "ml-6 bg-muted" : "bg-brand-soft")}><p className="text-[13px] leading-[18px] text-muted-foreground">{us ? a.client.agencies?.name : "You"}</p><p className="whitespace-pre-wrap">{r.feedback}</p></li>; })}</ul></Section>}
      <ReviewForm key={i.id} clientId={clientId} id={i.id} preview={a.preview} left={max == null ? null : max - used} /></div>
  </main>;
}
