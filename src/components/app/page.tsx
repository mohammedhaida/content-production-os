import { Clapperboard, ClipboardCheck, ContactRound, Settings, SquareKanban, Users, Wallet, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Mark } from "./mark";
import { PhoneTools } from "./phone-tools";

export type Item = { href: string; label: string };
export const AREA: Record<"sales" | "onboarding" | "clients" | "content" | "money" | "team" | "settings", Item[]> = {
  sales: [{ href: "/pipeline", label: "Pipeline" }, { href: "/leads", label: "Lead gen" }, { href: "/packages", label: "Packages" }, { href: "/contracts", label: "Contracts" }],
  onboarding: [{ href: "/onboarding", label: "In progress" }, { href: "/onboarding?view=form", label: "Onboarding form" }, { href: "/onboarding?view=email", label: "Welcome email" }],
  clients: [{ href: "/clients", label: "Active" }, { href: "/clients?view=onboarding", label: "Onboarding" }, { href: "/clients?view=inactive", label: "Past" }],
  content: [{ href: "/content", label: "Board" }, { href: "/content?view=calendar", label: "Calendar" }, { href: "/content?view=active", label: "List" }, { href: "/posts", label: "Results" }],
  money: [{ href: "/money", label: "Overview" }, { href: "/invoices", label: "Invoices" }, { href: "/expenses", label: "Expenses" }, { href: "/subscriptions", label: "Subscriptions" }],
  team: [{ href: "/team", label: "People" }, { href: "/tasks", label: "Tasks" }, { href: "/sops", label: "SOPs" }],
  settings: [{ href: "/settings", label: "Agency" }, { href: "/settings?view=integrations", label: "Integrations" }, { href: "/settings?view=automations", label: "Automations" }, { href: "/settings?view=webhooks", label: "Webhooks" }],
};

const TAB = "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-[7px] border bg-popover px-2.5 text-[13px] leading-[18px] font-medium whitespace-nowrap text-muted-foreground hover:bg-muted hover:text-foreground", ON = "border-transparent bg-secondary text-foreground hover:bg-secondary";
export const Tabs = ({ items, current }: { items: Item[]; current: string }) =>
  <nav aria-label="Sections" className="flex min-w-0 gap-1.5 overflow-x-auto [scrollbar-width:none]">{items.map((t) => <Link key={t.href} href={t.href} aria-current={t.href === current ? "page" : undefined} className={cn(TAB, t.href === current && ON)}>{t.label}</Link>)}</nav>;
/** One of a few views of the same thing. */
export const Chips = ({ items, current, label = "Filter" }: { items: Item[]; current: string; label?: string }) =>
  <nav aria-label={label} className="flex min-w-0 max-w-full gap-1 overflow-x-auto [scrollbar-width:none]">{items.map((t) => <Link key={t.href} href={t.href} aria-current={t.href === current ? "true" : undefined} scroll={false}
    className={cn("shrink-0 rounded-[7px] px-2 py-[5px] text-[13px] leading-[18px] font-medium whitespace-nowrap text-faint hover:text-foreground", t.href === current && "bg-secondary text-foreground")}>{t.label}</Link>)}</nav>;

const ICONS = { sales: SquareKanban, onboarding: ClipboardCheck, clients: ContactRound, content: Clapperboard, money: Wallet, team: Users, settings: Settings } as const;
type Shell = { title: ReactNode; sub?: ReactNode; area?: keyof typeof AREA; icon?: LucideIcon; current?: string; tabs?: Item[] | false; crumb?: Item[]; before?: ReactNode; after?: ReactNode; actions?: ReactNode; tools?: ReactNode; side?: ReactNode; canvas?: boolean; fill?: boolean; pad?: boolean | "narrow"; children: ReactNode };
/** Every page: one line with its name and buttons, one line with its views, then the content. `side` is a narrow column on the right. `pad` is for pages of boxes instead of lists. */
export function PageShell({ title, sub, area, icon, current, tabs, crumb, before, after, actions, tools, side, canvas, fill, pad, children }: Shell) {
  const items = tabs === false ? undefined : (tabs ?? (area && AREA[area])), Icon = icon ?? (area && ICONS[area]);
  return (
    <main className="flex min-w-0 flex-col max-md:pb-24 md:h-full md:min-h-0">
      <header className="z-10 shrink-0 bg-background max-md:sticky max-md:top-0">
        <div className="flex min-h-[51px] items-center gap-2 border-b py-2 pr-3 pl-4 sm:pl-5 md:pr-4">
          {Icon && <Icon aria-hidden className="size-4 shrink-0" />}
          {crumb && <nav aria-label="Breadcrumb" className="flex min-w-0 shrink items-center gap-2 max-sm:hidden">{crumb.map((c, i) => <span key={i} className="flex min-w-0 items-center gap-2"><Link href={c.href} className="truncate font-medium text-muted-foreground hover:text-foreground">{c.label}</Link><span aria-hidden className="text-faint">/</span></span>)}</nav>}
          {before}<h1 className="min-w-0 shrink truncate font-medium">{title}</h1>{after}
          {sub && <p className="ml-1 min-w-0 flex-1 truncate text-[13px] leading-[18px] text-faint max-lg:hidden">{sub}</p>}
          <div className="ml-auto flex shrink-0 items-center gap-2">{actions}<PhoneTools /></div></div>
        {(items || tools) && <div className="flex min-h-[47px] flex-wrap items-center gap-x-3 gap-y-2 border-b px-4 py-2">{items && <Tabs items={items} current={current ?? items[0].href} />}{tools && <div className="ml-auto flex min-w-0 max-w-full items-center gap-1.5 max-sm:ml-0">{tools}</div>}</div>}
      </header>
      <div className={cn("min-h-0 flex-1 md:overflow-y-auto", side && "xl:flex xl:overflow-hidden", canvas && "bg-canvas dark:bg-background")}>
        <div className={cn("min-w-0", fill && "md:h-full", side && "xl:flex-1 xl:overflow-y-auto", pad && "space-y-7 px-4 py-6 sm:px-10 sm:py-8", pad === "narrow" && "mx-auto max-w-[800px]")}>{children}</div>
        {side && <div data-side className="space-y-7 border-t px-5 py-5 xl:w-[316px] xl:shrink-0 xl:overflow-y-auto xl:border-t-0 xl:border-l">{side}</div>}
      </div>
    </main>
  );
}
/** A titled part of a page. `flush` is a grey line with rows from edge to edge under it; otherwise it has its own space around it. */
export const Section = ({ title, note, action, children, className, flush, mark, count }: { title: ReactNode; note?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; flush?: boolean; mark?: string; count?: number }) => (
  <section data-flush={flush || undefined} className={cn("min-w-0", !flush && "in-data-stack:border-b in-data-stack:px-4 in-data-stack:py-5 sm:in-data-stack:px-5", className)}>
    <div className={cn("flex items-center gap-2", flush ? "min-h-[39px] border-b bg-sidebar px-4 py-1.5 sm:px-5 in-data-side:min-h-0 in-data-side:border-0 in-data-side:bg-transparent in-data-side:p-0 in-data-side:pb-2" : "mb-3 min-h-[22px] in-data-side:mb-2.5 in-data-side:min-h-[18px]")}>{mark && <Mark of={mark} />}<h2 className={cn("min-w-0 truncate", flush ? "font-medium" : "text-[15px] leading-[22px] font-semibold", "in-data-side:text-[13px] in-data-side:leading-[18px] in-data-side:font-normal in-data-side:text-faint in-data-plain:text-[13px] in-data-plain:font-medium in-data-plain:text-faint")}>{title}</h2>{count != null && <span className="text-[13px] text-faint tabular-nums">{count}</span>}
      <span className="ml-auto flex shrink-0 items-center gap-2 text-[13px] leading-[18px] text-faint">{note}{action}</span></div>{children}</section>
);
/** A grey line above a table or list that runs from edge to edge. */
export const Group = (p: { title: ReactNode; note?: ReactNode; action?: ReactNode; mark?: string; count?: number; children: ReactNode }) => <Section flush {...p} />;
/** The quiet link on the right of a title. */
export const More = ({ href, children }: { href: string; children: ReactNode }) => <Link href={href} className="shrink-0 text-[13px] leading-[18px] text-faint underline-offset-4 hover:text-foreground hover:underline">{children}</Link>;
/** Sections under each other, each with its own space and a line between them. */
export const Stack = ({ children }: { children: ReactNode }) => <div data-stack>{children}</div>;
