import Link from "next/link";
import { logout } from "@/app/actions/auth";
import { Avatar, Logo } from "@/components/app/kit";
import { Faces } from "@/components/app/faces";
import { PortalNav } from "@/components/app/portal";
import { faceUrls } from "@/lib/files";
import { portalContent, requirePortal } from "@/lib/portal";

export const metadata = { title: { absolute: "Client Portal" } };
export default async function PortalLayout({ children, params }: LayoutProps<"/portal/[clientId]">) {
  const { clientId } = await params, a = await requirePortal(clientId), waiting = (await portalContent(clientId)).filter((i) => i.status === "Ready for Client Review").length, agency = a.client.agencies?.name ?? "";
  const urls = await faceUrls([a.client.logo_path, a.client.agencies?.logo_path]), faces = { clients: a.client.logo_path && urls[a.client.logo_path] ? { [a.client.name]: urls[a.client.logo_path] } : {} as Record<string, string>, people: {}, agency: a.client.agencies?.logo_path ? urls[a.client.agencies.logo_path] : undefined };
  return <Faces value={faces}><div className="min-h-screen bg-background">
    {a.preview && <p className="bg-brand-soft px-5 py-2 text-center text-[13px]">You&apos;re previewing what {a.client.name} sees. <Link className="font-medium text-brand underline underline-offset-4" href={`/clients/${clientId}`}>Back to the client</Link></p>}
    <header className="border-b bg-card"><div className="flex min-h-[57px] flex-wrap items-center gap-x-4 px-4 md:grid md:grid-cols-[1fr_auto_1fr] md:px-6">
      <span className="flex min-w-0 items-center gap-2 py-3 font-medium"><Logo name={agency} size={24} /><span className="truncate">{agency}</span></span>
      <div className="order-3 -mx-4 w-screen min-w-0 border-t px-2 md:order-none md:mx-0 md:w-auto md:border-0 md:px-0"><PortalNav base={`/portal/${clientId}`} waiting={waiting} /></div>
      <div className="ml-auto flex items-center gap-4 text-[13px] text-muted-foreground"><span className="flex items-center gap-2 max-sm:hidden"><Avatar name={a.client.name} color={a.client.color} size={20} />{a.client.name}</span>{!a.preview && <form action={logout}><button className="hover:text-foreground">Log out</button></form>}</div></div></header>
    <div className="mx-auto max-w-[1080px] px-4 pt-7 pb-16 sm:px-6 sm:pt-10">{children}</div></div></Faces>;
}
