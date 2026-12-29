import { cookies } from "next/headers";
import { ContractHost } from "@/components/app/contract-dialog";
import { Shell } from "@/components/app/sidebar";
import { env } from "@/lib/env";
import { workspace } from "@/lib/needs";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { m, clients, counts, yours, failed, faces } = await workspace(), shut = ((await cookies()).get("nav-shut")?.value ?? "").split(".").filter(Boolean);
  return (
    <Shell agencies={m.all.map(({ id, name }) => ({ id, name }))} current={m.agencyId} me={m.id} isAdmin={m.isAdmin} user={m.name} sandbox={env.sandbox} failed={failed} counts={counts} shut={shut} faces={faces} clients={yours.map(({ id, name, color }) => ({ id, name, color }))} leads={clients.filter((c) => !["Paid - Onboarding", "Closed - Active Client", "Inactive"].includes(c.stage)).map((c) => c.id)}>
      {children}
      {m.isAdmin && <ContractHost />}
    </Shell>
  );
}
