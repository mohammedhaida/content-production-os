import Link from "next/link";
import { logout } from "@/app/actions/auth";
import { PortalNav } from "@/components/app/portal";
import { portalContent, requirePortal } from "@/lib/portal";

export const metadata = { title: { absolute: "Client Portal" } };
export default async function PortalLayout({ children, params }: LayoutProps<"/portal/[clientId]">) {
  const { clientId } = await params, a = await requirePortal(clientId), waiting = (await portalContent(clientId)).filter((i) => i.status === "Ready for Client Review").length, agency = a.client.agencies?.name ?? "";
  return <>
    {a.preview && <p className="bg-brand-soft px-5 py-2 text-center text-[13px]">You&apos;re previewing what {a.client.name} sees. <Link className="text-brand underline" href={`/clients/${clientId}`}>Back to the client</Link></p>}
    <header className="border-b"><div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 md:grid md:grid-cols-[1fr_auto_1fr] md:px-8">
      <span className="flex items-center gap-2.5 font-medium"><span aria-hidden className="grid size-7 place-items-center rounded-md bg-primary text-xs text-primary-foreground">{agency[0]}</span>{agency}</span>
      <div className="order-3 w-full min-w-0 md:order-none md:w-auto"><PortalNav base={`/portal/${clientId}`} waiting={waiting} /></div>
      <div className="ml-auto flex items-center gap-4 text-[13px] text-muted-foreground"><span className="hidden sm:block">{a.client.name}</span>{!a.preview && <form action={logout}><button className="hover:text-foreground">Log out</button></form>}</div></div></header>
    <div className="mx-auto max-w-[1120px] px-5 pt-9 pb-16">{children}</div></>;
}
