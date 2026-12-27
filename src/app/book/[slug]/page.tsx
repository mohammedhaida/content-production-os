import { notFound } from "next/navigation";
import { requestCall } from "@/app/actions/public";
import { CalEmbed } from "@/components/app/cal-embed";
import { Centered, LabeledInput } from "@/components/app/inputs";
import { StateForm } from "@/components/app/state-form";
import { Textarea } from "@/components/ui/textarea";
import { SOURCES } from "@/lib/entities";
import { admin } from "@/lib/supabase/admin";

const agency = async (slug: string) => (await admin().from("agencies").select("name,cal_link").eq("slug", slug).maybeSingle()).data;
export async function generateMetadata({ params }: PageProps<"/book/[slug]">) { return { title: { absolute: `Book a call with ${(await agency((await params).slug))?.name ?? "us"}` } }; }
export default async function Book({ params }: PageProps<"/book/[slug]">) {
  const { slug } = await params, a = await agency(slug);
  if (!a) notFound();
  if (a.cal_link) return <main className="mx-auto max-w-5xl px-5 py-12"><span aria-hidden className="mb-5 grid size-10 place-items-center rounded-xl bg-primary font-medium text-primary-foreground">{a.name[0]}</span><h1 className="mb-8 text-[26px] leading-9 font-semibold tracking-tight">Book a call with {a.name}</h1><CalEmbed link={a.cal_link} /></main>;
  return <Centered wide logo={a.name} title="Let's talk about your content" sub={`Tell ${a.name} a little about your brand, and they'll get back to you with a time.`}><StateForm action={requestCall.bind(null, slug)} submit="Request a call">
    <div className="grid gap-4 sm:grid-cols-2"><LabeledInput label="Your name" name="name" required autoComplete="name" /><LabeledInput label="Brand name" name="brand" required autoComplete="organization" /></div>
    <LabeledInput label="Email" name="email" type="email" required autoComplete="email" />
    <label className="block space-y-1.5 font-medium"><span className="block">How did you hear about us?</span><select name="source" className="h-10 w-full rounded-lg border border-input bg-card px-2.5 font-normal">{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></label>
    <label className="block space-y-1.5 font-medium"><span className="block">What&apos;s your biggest challenge with content right now?</span><Textarea name="challenge" /></label>
    <label className="block space-y-1.5 font-medium"><span className="block">Additional notes</span><Textarea name="notes" /></label>
    <input name="company_url" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px]" /></StateForm></Centered>;
}
