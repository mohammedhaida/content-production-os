import Link from "next/link";
import { signUp, signupOpen } from "@/app/actions/auth";
import { Centered, LabeledInput } from "@/components/app/inputs";
import { StateForm } from "@/components/app/state-form";

export const metadata = { title: "Create your agency" };
export const dynamic = "force-dynamic";
export default async function Signup() {
  if (!(await signupOpen())) return <Centered title="Sign-up is closed"><p className="text-muted-foreground">Ask the owner of this workspace for an invite, then <Link href="/login" className="text-foreground underline">log in</Link>.</p></Centered>;
  return <Centered title="Create your agency"><StateForm action={signUp} submit="Create account"><LabeledInput label="Email" name="email" type="email" autoComplete="email" required /><LabeledInput label="Password (10 characters or more)" name="password" type="password" minLength={10} autoComplete="new-password" required /></StateForm>
    <p className="mt-6 text-muted-foreground">Already have an account? <Link href="/login" className="text-foreground underline">Log in</Link></p></Centered>;
}
