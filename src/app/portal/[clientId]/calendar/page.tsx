import { Calendar, inView, MonthNav, monthOf } from "@/components/app/calendar";
import { Title } from "@/components/app/portal";
import { portalContent, portalCovers, requirePortal } from "@/lib/portal";

export default async function PortalCalendar({ params, searchParams }: PageProps<"/portal/[clientId]/calendar">) {
  const { clientId } = await params, a = await requirePortal(clientId), items = await portalContent(clientId), month = monthOf((await searchParams).month), shown = items.filter((i) => i.publish_date), pics = await portalCovers(clientId, shown.filter((i) => inView(month, i.publish_date!)).map((i) => i.id));
  return <main className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><Title title="Calendar" /><MonthNav month={month} base={`/portal/${clientId}/calendar`} /></div><div className="overflow-hidden rounded-xl border"><Calendar agenda="No posts this month." month={month} items={shown.map((i) => ({ id: i.id, date: i.publish_date!, title: i.title, status: i.status, image: pics[i.id]?.image, color: a.client.color, href: i.status === "Ready for Client Review" ? `/portal/${clientId}/approve?post=${i.id}` : undefined }))} /></div></main>;
}
