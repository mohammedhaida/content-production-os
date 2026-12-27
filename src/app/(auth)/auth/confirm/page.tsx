import { confirmLink } from "@/app/actions/auth";
import { Centered } from "@/components/app/inputs";
import { StateForm } from "@/components/app/state-form";

export const metadata = { title: "Log in" };
export default async function Confirm({ searchParams }: PageProps<"/auth/confirm">) {
  const q = await searchParams;
  return <Centered title="Almost there"><StateForm action={confirmLink} submit="Continue">{["token_hash", "type", "next"].map((k) => <input key={k} type="hidden" name={k} value={String(q[k] ?? "")} />)}</StateForm></Centered>;
}
