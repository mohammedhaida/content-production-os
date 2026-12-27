import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string };
export const AREA: Record<"sales" | "onboarding" | "clients" | "content" | "money" | "team" | "settings", Item[]> = {
  sales: [{ href: "/pipeline", label: "Pipeline" }, { href: "/leads", label: "Lead gen" }, { href: "/packages", label: "Packages" }, { href: "/contracts", label: "Contracts" }],
  onboarding: [{ href: "/onboarding", label: "In progress" }, { href: "/onboarding?view=form", label: "Onboarding form" }, { href: "/onboarding?view=email", label: "Welcome email" }],
  clients: [{ href: "/clients", label: "Active" }, { href: "/clients?view=onboarding", label: "Onboarding" }, { href: "/clients?view=inactive", label: "Past" }],
  content: [{ href: "/content", label: "Board" }, { href: "/content?view=calendar", label: "Calendar" }, { href: "/content?view=active", label: "List" }, { href: "/posts", label: "Results" }],
  money: [{ href: "/money", label: "Overview" }, { href: "/invoices", label: "Invoices" }, { href: "/expenses", label: "Expenses" }, { href: "/subscriptions", label: "Subscriptions" }],
  team: [{ href: "/team", label: "People" }, { href: "/tasks", label: "Tasks" }, { href: "/sops", label: "SOPs" }],
  settings: [{ href: "/settings", label: "Agency" }, { href: "/settings?view=integrations", label: "Integrations" }, { href: "/settings?view=automations", label: "Automations" }, { href: "/settings?view=webhooks", label: "Webhooks" }],
};

export const Tabs = ({ items, current }: { items: Item[]; current: string }) =>
  <nav aria-label="Sections" className="-mb-px flex gap-6 overflow-x-auto [scrollbar-width:none]">{items.map((t) => <Link key={t.href} href={t.href} aria-current={t.href === current ? "page" : undefined}
    className={cn("shrink-0 border-b-2 border-transparent pb-2.5 text-[13px] font-medium whitespace-nowrap text-muted-foreground hover:text-foreground", t.href === current && "border-foreground text-foreground")}>{t.label}</Link>)}</nav>;

export const Chips = ({ items, current, label = "Filter" }: { items: (Item & { icon?: ReactNode })[]; current: string; label?: string }) =>
  <nav aria-label={label} className="flex flex-wrap gap-2">{items.map((t) => <Link key={t.href} href={t.href} aria-current={t.href === current ? "true" : undefined} scroll={false}
    className={cn("inline-flex items-center gap-1.5 rounded-md bg-secondary px-2 py-1 text-xs text-muted-foreground hover:text-foreground", t.href === current && "bg-brand-soft text-brand hover:text-brand")}>{t.icon}{t.label}</Link>)}</nav>;

/** Every page: title and buttons on top, tabs under them, content below. */
export function PageShell({ title, area, current, tabs, crumb, before, after, actions, children }: { title: ReactNode; area?: keyof typeof AREA; current?: string; tabs?: Item[]; crumb?: Item[]; before?: ReactNode; after?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  const items = tabs ?? (area && AREA[area]);
  return (
    <main className="min-w-0">
      <header className={cn("space-y-3.5 px-5 pt-6 sm:px-8", items && "border-b")}>
        {crumb && <nav aria-label="Breadcrumb" className="flex gap-2 pr-12 text-[13px] text-faint md:pr-0">{crumb.map((c, i) => <span key={i} className="flex gap-2">{i > 0 && <span aria-hidden>/</span>}<Link href={c.href} className="hover:text-foreground">{c.label}</Link></span>)}</nav>}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 pr-12 md:pr-0"><div className="flex min-w-0 flex-wrap items-center gap-3">{before}<h1 className="min-w-0 text-[26px] leading-9 font-semibold tracking-tight [overflow-wrap:anywhere]">{title}</h1>{after}</div>
          {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}</div>
        {items && <Tabs items={items} current={current ?? items[0].href} />}
      </header>
      <div className="px-5 pt-6 pb-16 sm:px-8">{children}</div>
    </main>
  );
}
export const Section = ({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={className}><div className="mb-3 flex min-h-6 items-center justify-between gap-2"><h2 className="text-base leading-6 font-semibold">{title}</h2>{action}</div>{children}</section>
);
/** Main column with a narrower one beside it. */
export const Split = ({ children, side, wide }: { children: ReactNode; side: ReactNode; wide?: boolean }) =>
  <div className={cn("grid grid-cols-1 gap-x-10 gap-y-9 xl:grid-cols-[minmax(0,1fr)_300px]", wide && "xl:grid-cols-[minmax(0,1fr)_360px]")}><div className="min-w-0 space-y-9">{children}</div><div className="min-w-0 space-y-8">{side}</div></div>;
