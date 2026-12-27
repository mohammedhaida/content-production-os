import { Calendar, monthOf } from "@/components/app/calendar";
import { portalContent, requirePortal } from "@/lib/portal";

export default async function PortalCalendar({ params, searchParams }: PageProps<"/portal/[clientId]/calendar">) {
  const { clientId } = await params, a = await requirePortal(clientId), items = await portalContent(clientId);
  return <main><h1 className="sr-only">Calendar</h1><Calendar month={monthOf((await searchParams).month)} base={`/portal/${clientId}/calendar`} items={items.filter((i) => i.publish_date).map((i) => ({ id: i.id, date: i.publish_date!, title: i.title, status: i.status, color: a.client.color, href: i.status === "Ready for Client Review" ? `/portal/${clientId}/approve?post=${i.id}` : undefined }))} /></main>;
}
