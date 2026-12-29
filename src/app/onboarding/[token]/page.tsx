import { notFound } from "next/navigation";
import { Centered } from "@/components/app/inputs";
import { OnboardingForm } from "@/components/app/onboarding-form";
import { faceUrl } from "@/lib/files";
import { admin } from "@/lib/supabase/admin";

export const metadata = { title: { absolute: "Client Onboarding Form" }, referrer: "no-referrer" as const };
export default async function Onboarding({ params }: PageProps<"/onboarding/[token]">) {
  const { token } = await params;
  const { data: c } = await admin().from("clients").select("name,legal_name,country,onboarding_filled_at,agencies(name,logo_path)").eq("onboarding_token", token).maybeSingle();
  if (!c) notFound();
  const agency = c.agencies?.name ?? "Your agency", logo = await faceUrl(c.agencies?.logo_path);
  if (c.onboarding_filled_at) return <Centered logo={agency} src={logo} title={`Thanks, ${c.name}`} sub="We have your answers. There's nothing left to do here." />;
  return <OnboardingForm token={token} agency={agency} logo={logo} client={c.name} known={{ legal_name: c.legal_name ?? "", country: c.country ?? "", brand_name: c.name }} />;
}
