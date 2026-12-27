import { notFound } from "next/navigation";
import { sandboxPay } from "@/app/actions/public";
import { Centered } from "@/components/app/inputs";
import { StateForm } from "@/components/app/state-form";
import { env } from "@/lib/env";
import { money } from "@/lib/format";
import { admin } from "@/lib/supabase/admin";

export default async function Pay({ params }: PageProps<"/sandbox/pay/[token]">) {
  if (!env.sandbox) notFound();
  const { token } = await params, { data: i } = await admin().from("invoices").select("name,status,amount_cents").eq("sandbox_token", token).maybeSingle();
  if (!i) notFound();
  return <Centered title={money(i.amount_cents)}><p className="mb-4 rounded-lg bg-warn-soft px-4 py-2.5 text-warn">Sandbox: this page stands in for Stripe. No money moves.</p><p className="mb-6 text-muted-foreground">{i.name}</p>
    {["Sent", "Overdue"].includes(i.status) ? <StateForm action={sandboxPay.bind(null, token)} submit="Pay invoice" /> : <p className="rounded-lg bg-muted px-4 py-3">This invoice is {i.status.toLowerCase()}.</p>}</Centered>;
}
