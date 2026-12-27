import { loadTrack } from "@/lib/contract-track";
import { getMember } from "@/lib/session";

export async function GET(_: Request, { params }: RouteContext<"/api/contracts/[id]">) {
  const m = await getMember(), t = m && (await loadTrack(m.agencyId, (await params).id));
  return t ? Response.json(t) : Response.json({ message: "Not found" }, { status: 404 });
}
