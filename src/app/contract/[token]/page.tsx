import { notFound } from "next/navigation";
import { sandboxSign } from "@/app/actions/public";
import { ContractSeen, SignLink } from "@/components/app/contract-visit";
import { LabeledInput } from "@/components/app/inputs";
import { StateForm } from "@/components/app/state-form";
import { ContractBody } from "@/components/app/contract-body";
import { contractText, type Terms } from "@/lib/contract-text";
import { isViewToken } from "@/lib/contract-track";
import { env } from "@/lib/env";
import { day } from "@/lib/format";
import { getMember } from "@/lib/session";
import { admin } from "@/lib/supabase/admin";

export const metadata = { title: "Your agreement" };
/** What the client opens from the email. Reading happens here, so visits are counted; the signature itself is Documenso's. */
export default async function Contract({ params }: PageProps<"/contract/[token]">) {
  const { token } = await params;
  if (!isViewToken(token)) notFound();
  const { data: c } = await admin().from("contracts").select("name,status,terms,body,provider,signing_url,signed_at,signer_name,agency_id,agencies(name,contract_template)").eq("view_token", token).maybeSingle();
  if (!c || c.status === "Preparing") notFound();
  const mine = (await getMember())?.all.some((a) => a.id === c.agency_id), sandbox = c.provider === "sandbox", agency = c.agencies?.name ?? "";
  return <main className="mx-auto max-w-2xl px-5 py-10 pb-24">
    {mine ? <p className="mb-6 rounded-lg bg-brand-soft px-4 py-2.5 text-brand">You&apos;re logged in to {agency}, so this visit isn&apos;t counted. Open the link in a private window to see it as your client does.</p> : <ContractSeen token={token} />}
    <div className="mb-8 flex items-center gap-2.5 font-medium"><span aria-hidden className="grid size-7 place-items-center rounded-md bg-primary text-xs text-primary-foreground">{agency[0]}</span>{agency}</div>
    <h1 className="mb-6 text-[26px] leading-9 font-semibold tracking-tight">{c.name}</h1>
    <ContractBody text={c.body || contractText(c.agencies?.contract_template, c.terms as unknown as Terms)} className="mb-10" />
    {c.status === "Sent" && sandbox && env.sandbox ? <div className="rounded-xl border bg-card p-5"><p className="mb-4 text-[13px] text-warn">Test mode: this stands in for Documenso. It is not a real signature.</p>
        <StateForm action={sandboxSign.bind(null, token)} submit="Sign contract"><LabeledInput label="Type your full name" name="name" required /></StateForm></div>
      : c.status === "Sent" && !sandbox && c.signing_url ? <SignLink token={token} href={c.signing_url} />
      : c.status === "Signed" ? <p role="status" className="rounded-lg bg-good-soft px-4 py-3 text-good">Signed{c.signer_name ? ` by ${c.signer_name}` : ""}{c.signed_at ? ` on ${day(c.signed_at.slice(0, 10))}` : ""}.</p>
      : <p className="rounded-lg bg-muted px-4 py-3">{c.status === "Sent" ? `This contract can't be signed right now. Please contact ${agency}.` : `This contract was ${c.status.toLowerCase()}. Contact ${agency} if you have questions.`}</p>}
  </main>;
}
