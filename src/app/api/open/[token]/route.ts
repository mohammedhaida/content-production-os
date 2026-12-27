import { isViewToken, trackContract } from "@/lib/contract-track";
import { admin } from "@/lib/supabase/admin";

const GIF = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");
/** The invisible image in contract emails. Always answers with the image, whatever happens. */
export async function GET(_: Request, { params }: RouteContext<"/api/open/[token]">) {
  const { token } = await params;
  if (isViewToken(token)) try {
    const { data: c } = await admin().from("contracts").select("id,agency_id,client_id,status").eq("view_token", token).maybeSingle();
    if (c) await trackContract(c, "email_opened");
  } catch (e) { console.error("Email open:", e instanceof Error ? e.message : e); }
  return new Response(GIF, { headers: { "Content-Type": "image/gif", "Cache-Control": "no-store, max-age=0" } });
}
