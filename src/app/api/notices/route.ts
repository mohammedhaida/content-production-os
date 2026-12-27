import { getMember } from "@/lib/session";
import { admin, must } from "@/lib/supabase/admin";

const none = () => Response.json({ message: "Not found" }, { status: 404 });
export async function GET() {
  const m = await getMember();
  if (!m) return none();
  return Response.json(must(await admin().from("notices").select("id,title,detail,link,read_at,created_at").eq("member_id", m.id).order("created_at", { ascending: false }).limit(30)));
}
/** Marks everything as seen. */
export async function POST() {
  const m = await getMember();
  if (!m) return none();
  must(await admin().from("notices").update({ read_at: new Date().toISOString() }).eq("member_id", m.id).is("read_at", null).select("id"));
  return Response.json({ ok: true });
}
