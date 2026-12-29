import { notFound } from "next/navigation";
import { requestCall } from "@/app/actions/public";
import { CalEmbed } from "@/components/app/cal-embed";
import { LabeledInput, Public, SELECT } from "@/components/app/inputs";
import { StateForm } from "@/components/app/state-form";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SOURCES } from "@/lib/entities";
import { faceUrl } from "@/lib/files";
import { admin } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";

const agency = async (slug: string) => (await admin().from("agencies").select("name,cal_link,logo_path").eq("slug", slug).maybeSingle()).data;
export async function generateMetadata({ params }: PageProps<"/book/[slug]">) { return { title: { absolute: `Book a call with ${(await agency((await params).slug))?.name ?? "us"}` } }; }
export default async function Book({ params }: PageProps<"/book/[slug]">) {
  const { slug } = await params, a = await agency(slug);
  if (!a) notFound();
  const cal = a.cal_link, logo = await faceUrl(a.logo_path);
  return <Public agency={a.name} logo={logo} className={cn("mx-auto grid w-full items-start gap-8 px-4 py-8 sm:px-6 sm:py-11 lg:gap-[52px]", cal ? "max-w-[1200px] lg:grid-cols-[280px_minmax(0,1fr)]" : "max-w-[880px] md:grid-cols-[minmax(0,320px)_minmax(0,1fr)]")}>
    <div><h1 className="text-[24px] leading-8 font-semibold tracking-[-0.02em]">Let&apos;s talk about your content</h1><p className="mt-3 text-muted-foreground">{cal ? "Pick a time that works for you. The call is free." : "Tell us a little about your brand, and we'll get back to you with a time. The call is free."}</p>
      <div className="mt-4 border-t pt-4 max-md:hidden"><h2 className="font-medium">What to expect</h2><ol className="mt-4 space-y-3.5">{["We look at your current posts together", "You tell us what gets in the way", "We say honestly if we can help"].map((x, i) => <li key={x} className="flex items-center gap-2.5"><span className="grid size-[19px] shrink-0 place-items-center rounded-full bg-secondary text-xs font-medium text-muted-foreground">{i + 1}</span>{x}</li>)}</ol></div></div>
    <main className="min-w-0 rounded-xl border bg-card p-5 sm:p-[22px]">{cal ? <CalEmbed link={cal} /> : <StateForm action={requestCall.bind(null, slug)} submit="Request a call">
      <div className="grid gap-3.5 sm:grid-cols-2 sm:gap-2.5"><LabeledInput label="Your name" name="name" required autoComplete="name" /><LabeledInput label="Brand name" name="brand" required autoComplete="organization" /></div>
      <LabeledInput label="Email" name="email" type="email" required autoComplete="email" />
      <div className="space-y-1.5"><Label htmlFor="source">How did you hear about us?</Label><select id="source" name="source" className={SELECT}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></div>
      <div className="space-y-1.5"><Label htmlFor="challenge">What&apos;s your biggest challenge with content?</Label><Textarea id="challenge" name="challenge" className="min-h-10" /></div>
      <div className="space-y-1.5"><Label htmlFor="notes">Anything else?</Label><Textarea id="notes" name="notes" className="min-h-10" /></div>
      <input name="company_url" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px]" /></StateForm>}</main></Public>;
}
