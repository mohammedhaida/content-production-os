import { notFound, redirect } from "next/navigation";
import { env } from "@/lib/env";
import { admin } from "@/lib/supabase/admin";

/** Signing links from before contracts had their own page. */
export default async function Sign({ params }: PageProps<"/sandbox/sign/[token]">) {
  if (!env.sandbox) notFound();
  const { data: c } = await admin().from("contracts").select("view_token").eq("sandbox_token", (await params).token).maybeSingle();
  if (!c) notFound();
  redirect(`/contract/${c.view_token}`);
}
