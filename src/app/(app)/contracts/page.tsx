import Link from "next/link";
import { AutoRefresh } from "@/components/app/bits";
import { ContractBody } from "@/components/app/contract-body";
import { SendContractButton } from "@/components/app/contract-dialog";
import { ContractTracker } from "@/components/app/contract-tracker";
import { PageShell, Section } from "@/components/app/page";
import { Drawer } from "@/components/app/panel";
import { DataTable } from "@/components/app/table";
import { contractText, type Terms } from "@/lib/contract-text";
import { loadTrack } from "@/lib/contract-track";
import { list, lookups, record, type Search } from "@/lib/data";
import { requireMember } from "@/lib/session";
import { userDb } from "@/lib/supabase/server";

export const metadata = { title: "Contracts" };
export default async function Contracts({ searchParams }: { searchParams: Search }) {
  const m = await requireMember(), { open } = await searchParams;
  const [rows, lk, row] = await Promise.all([list("contracts", (q) => q.order("created_at", { ascending: false })), lookups("clients"), record("contracts", open)]);
  const [track, agency] = row ? await Promise.all([loadTrack(m.agencyId, row.id), row.body ? null : (await userDb()).from("agencies").select("contract_template").eq("id", m.agencyId).single().then((r) => r.data)]) : [null, null];
  return (
    <PageShell title="Contracts" actions={m.isAdmin && <SendContractButton label="New contract" />}>
      <AutoRefresh active={rows.some((r) => r.status === "Preparing")} />
      <DataTable entity="contracts" rows={rows} columns={["name", "status", "client_id", "monthly_retainer_cents", "sent_at", "signed_at"]} lookups={lk} empty="No contracts yet. Send the first one with New contract." />
      {row && <Drawer key={row.id} id={row.id} name={String(row.name)}>
        <div><h2 className="text-[26px] leading-9 font-semibold tracking-tight">{String(row.name)}</h2><Link href={`/clients/${row.client_id}`} className="text-brand hover:underline">Open {lk.clients?.[row.client_id as string] ?? "client"}</Link></div>
        <ContractTracker id={row.id} initial={track} isAdmin={m.isAdmin} />
        <Section title="What they agreed to"><ContractBody text={String(row.body || contractText(agency?.contract_template, row.terms as unknown as Terms))} className="text-[13px] leading-6" /></Section>
      </Drawer>}
    </PageShell>
  );
}
