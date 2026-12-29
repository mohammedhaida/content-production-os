import type { ComponentProps, ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "./kit";

export const LabeledInput = ({ label, name, ...p }: { label: string; name: string } & ComponentProps<typeof Input>) => <div className="space-y-1.5"><Label htmlFor={p.id ?? name}>{label}</Label><Input id={name} name={name} {...p} /></div>;
/** Pages without the sidebar, as one card in the middle: log in, sign up, payment. `logo` is the name whose first letter is shown. */
export const Centered = ({ title, sub, children, logo = "Content OS", src }: { src?: string; title: string; sub?: ReactNode; children?: ReactNode; logo?: string }) =>
  <main className="grid min-h-screen place-items-center bg-canvas px-4 py-10"><div className="w-full max-w-[400px] rounded-xl border bg-card p-6 shadow-raised sm:p-8"><Logo name={logo} size={36} src={src} /><h1 className="mt-5 text-[22px] leading-7 font-semibold tracking-[-0.015em]">{title}</h1>{sub && <p className="mt-1 text-muted-foreground">{sub}</p>}{children && <div className="mt-5">{children}</div>}</div></main>;
/** What people outside the agency see: the agency's name on top, the page on light grey. */
export const Public = ({ agency, logo, right, children, className }: { agency: string; logo?: string; right?: ReactNode; children: ReactNode; className?: string }) =>
  <div className="flex min-h-screen flex-col bg-canvas"><header className="flex h-[57px] shrink-0 items-center justify-between gap-4 border-b bg-card px-4 sm:px-[26px]"><span className="flex min-w-0 items-center gap-2 font-medium"><Logo name={agency} size={24} src={logo} /><span className="truncate">{agency}</span></span>{right && <span className="min-w-0 truncate text-[13px] text-muted-foreground max-sm:hidden">{right}</span>}</header><div className={className}>{children}</div></div>;
/** A box to pick from, looking like the text fields around it. */
export const SELECT = "h-9 w-full rounded-lg border border-input bg-card px-3";
