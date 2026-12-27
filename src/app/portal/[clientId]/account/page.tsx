import { LocalTime } from "@/components/app/bits";
import { Empty, Lines } from "@/components/app/kit";
import { Section } from "@/components/app/page";
import { Tag } from "@/components/app/tag";
import { plainMoney, shortDay } from "@/lib/format";
import { requirePortal } from "@/lib/portal";
import { admin, must } from "@/lib/supabase/admin";

const L = ({ href, children }: { href: string | null; children: string }) => (href ? <a href={href} target="_blank" rel="noreferrer" className="text-[13px] text-muted-foreground hover:text-foreground">{children}</a> : null);
const Row = ({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) => <li className="flex items-center gap-4 py-3"><div className="min-w-0 flex-1"><div className="font-medium [overflow-wrap:anywhere]">{title}</div><div className="text-[13px] text-faint">{sub}</div></div>{children}</li>;
export default async function Account({ params }: PageProps<"/portal/[clientId]/account">) {
  const { clientId } = await params, a = await requirePortal(clientId), db = admin();
  const [inv, con, meet, users] = await Promise.all([
    db.from("invoices").select("id,name,status,amount_cents,issued_on,hosted_url,pdf_url").eq("client_id", clientId).in("status", ["Sent", "Paid", "Overdue"]).order("issued_on", { ascending: false }).then(must),
    db.from("contracts").select("id,name,status,signed_at,signing_url").eq("client_id", clientId).in("status", ["Sent", "Signed"]).order("created_at", { ascending: false }).then(must),
    db.from("meetings").select("id,name,status,starts_at,call_url").eq("client_id", clientId).neq("status", "Cancelled").order("starts_at", { ascending: false }).then(must),
    db.from("client_users").select("id,email").eq("client_id", clientId).order("created_at").then(must)]);
  const none = <Empty>Nothing here yet.</Empty>, write = a.client.agencies?.sender_email;
  return <main className="grid gap-x-14 gap-y-10 md:grid-cols-2"><h1 className="sr-only">Account</h1>
    <div className="space-y-10"><Section title="Invoices">{inv.length ? <Lines>{inv.map((i) => <Row key={i.id} title={i.name} sub={[plainMoney(i.amount_cents), shortDay(i.issued_on)].join(", ")}><Tag>{i.status}</Tag><L href={i.hosted_url}>{i.status === "Paid" ? "View" : "Pay now"}</L><L href={i.pdf_url}>PDF</L></Row>)}</Lines> : none}</Section>
      <Section title="Contract">{con.length ? <Lines>{con.map((c) => <Row key={c.id} title={c.name} sub={c.signed_at ? <>Signed <LocalTime iso={c.signed_at} /></> : "Waiting for your signature"}><Tag>{c.status}</Tag><L href={c.signing_url}>{c.status === "Signed" ? "View" : "Sign"}</L></Row>)}</Lines> : none}</Section></div>
    <div className="space-y-10"><Section title="Meetings">{meet.length ? <Lines>{meet.map((m) => <Row key={m.id} title={m.name} sub={m.starts_at && <LocalTime iso={m.starts_at} />}>{m.status === "Scheduled" && <L href={m.call_url}>Join call</L>}</Row>)}</Lines> : none}</Section>
      <Section title="Who can log in">{users.length ? <Lines>{users.map((u) => <Row key={u.id} title={u.email} />)}</Lines> : none}<p className="mt-3 text-muted-foreground">To add a colleague, ask {a.client.agencies?.name}.</p></Section>
      {write && <Section title="Questions?"><p className="text-muted-foreground">Write to <a className="text-foreground underline underline-offset-4" href={`mailto:${write}`}>{write}</a>.</p></Section>}</div>
  </main>;
}
