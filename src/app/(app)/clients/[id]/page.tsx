import { notFound } from "next/navigation";
import { ClientPage } from "@/components/app/client-page";
import { LeadPage } from "@/components/app/lead-page";
import { record, type Search } from "@/lib/data";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) { return { title: String((await record("clients", (await params).id))?.name ?? "Client") }; }
/** One address for a person's whole history: a sales page until they pay, a client page from then on. */
export default async function Client({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]), row = await record("clients", id);
  if (!row) notFound();
  const client = ["Paid - Onboarding", "Closed - Active Client"].includes(row.stage as string) || !!row.invoice_paid_at;
  return client ? <ClientPage row={row} tab={String(sp.tab ?? "overview")} show={String(sp.show ?? "all")} /> : <LeadPage row={row} />;
}
