import type { ComponentProps, ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const LabeledInput = ({ label, name, ...p }: { label: string; name: string } & ComponentProps<typeof Input>) => <div className="space-y-1.5"><Label htmlFor={name}>{label}</Label><Input id={name} name={name} className="h-10" {...p} /></div>;
/** Pages without the sidebar: log in, booking, payment. `logo` is the name whose first letter is shown. */
export const Centered = ({ title, sub, children, wide, logo = "Content OS" }: { title: string; sub?: ReactNode; children?: ReactNode; wide?: boolean; logo?: string }) => (
  <main className={`mx-auto flex min-h-screen w-full flex-col justify-center px-5 py-12 ${wide ? "max-w-xl" : "max-w-[400px]"}`}><span aria-hidden className="mb-6 grid size-10 place-items-center rounded-xl bg-primary font-medium text-primary-foreground">{logo[0]}</span><h1 className="text-[26px] leading-9 font-semibold tracking-tight">{title}</h1>{sub && <p className="mt-1 text-muted-foreground">{sub}</p>}<div className="mt-6">{children}</div></main>);
