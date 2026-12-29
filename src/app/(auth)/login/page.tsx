import Link from "next/link";
import { loginWithPassword, sendLoginLink, signupOpen } from "@/app/actions/auth";
import { Centered, LabeledInput } from "@/components/app/inputs";
import { StateForm } from "@/components/app/state-form";

export const metadata = { title: "Log in" };
export default async function Login({ searchParams }: PageProps<"/login">) {
  const next = String((await searchParams).next ?? "/"), open = await signupOpen();
  return <Centered title="Log in" sub="We'll email you a link, so there's no password to remember.">
    <StateForm action={sendLoginLink} submit="Email me a login link"><input type="hidden" name="next" value={next} /><LabeledInput label="Email" name="email" type="email" autoComplete="email" required /></StateForm>
    <details className="mt-6"><summary className="cursor-pointer list-none text-center text-[13px] font-medium text-muted-foreground hover:text-foreground">Use a password instead</summary><div className="pt-4">
      <StateForm action={loginWithPassword} submit="Log in" variant="outline"><input type="hidden" name="next" value={next} /><LabeledInput label="Email " name="email" id="pw-email" type="email" autoComplete="email" required /><LabeledInput label="Password" name="password" type="password" autoComplete="current-password" required /></StateForm></div></details>
    {open && <p className="mt-5 text-center text-[13px] text-muted-foreground">New here? <Link href="/signup" className="text-foreground underline">Create your agency</Link></p>}
  </Centered>;
}
