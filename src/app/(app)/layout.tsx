import { cookies } from "next/headers";
import { ContractHost } from "@/components/app/contract-dialog";
import { Sidebar } from "@/components/app/sidebar";
import { env } from "@/lib/env";
import { workspace } from "@/lib/needs";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { m, clients, counts, yours, failed } = await workspace(), salesOpen = (await cookies()).get("nav-sales")?.value !== "closed";
  return (
    <div className="md:flex">
      <Sidebar agencies={m.all} current={m.agencyId} isAdmin={m.isAdmin} user={m.name} sandbox={env.sandbox} failed={failed} counts={counts} salesOpen={salesOpen} clients={yours.map(({ id, name, color }) => ({ id, name, color }))} leads={clients.filter((c) => !["Paid - Onboarding", "Closed - Active Client", "Inactive"].includes(c.stage)).map((c) => c.id)} />
      <div className="min-w-0 flex-1">{children}</div>
      {m.isAdmin && <ContractHost />}
    </div>
  );
}
