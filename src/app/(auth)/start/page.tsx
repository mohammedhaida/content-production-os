import Link from "next/link";
import { redirect } from "next/navigation";
import { createAgency, logout, signupOpen } from "@/app/actions/auth";
import { Centered, LabeledInput } from "@/components/app/inputs";
import { StateForm } from "@/components/app/state-form";
import { getMember, getUser } from "@/lib/session";
import { admin } from "@/lib/supabase/admin";

export const metadata = { title: "Get started" };
/** Where people land who are logged in but not on an agency team: portal clients, and new agency owners. */
export default async function Start() {
  const user = await getUser();
  if (!user) redirect("/login");
  if (await getMember()) redirect("/");
  const { data: portals } = await admin().from("client_users").select("client_id,clients(name),agencies(name)").eq("user_id", user.id);
  if (portals?.length === 1) redirect(`/portal/${portals[0].client_id}`);
  if (portals?.length) return <Centered title="Your portals"><ul className="space-y-2">{portals.map((p) => <li key={p.client_id}><Link className="block rounded-lg border px-4 py-3 font-medium hover:bg-muted" href={`/portal/${p.client_id}`}>{p.clients?.name} <span className="font-normal text-muted-foreground">with {p.agencies?.name}</span></Link></li>)}</ul></Centered>;
  if (await signupOpen()) return <Centered title="Set up your agency"><StateForm action={createAgency} submit="Create workspace"><LabeledInput label="Agency name" name="name" required maxLength={120} /><LabeledInput label="Your name" name="your_name" required autoComplete="name" /></StateForm></Centered>;
  return <Centered title="No access yet"><p className="mb-4 text-muted-foreground">{user.email} isn&apos;t part of a workspace. Ask for an invite to this address.</p><form action={logout}><button className="underline">Log out</button></form></Centered>;
}
