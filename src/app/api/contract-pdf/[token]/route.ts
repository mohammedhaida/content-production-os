import { isViewToken } from "@/lib/contract-track";
import { getSecret } from "@/lib/integrations";
import { signedPdf } from "@/lib/providers/documenso";
import { admin } from "@/lib/supabase/admin";

/** The signed copy, for whoever holds the contract's private link. */
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params, gone = new Response("This file isn't available.", { status: 404 });
  if (!isViewToken(token)) return gone;
  const { data: c } = await admin().from("contracts").select("name,agency_id,document_id,provider").eq("view_token", token).eq("status", "Signed").maybeSingle();
  if (!c?.document_id || c.provider !== "documenso") return gone;
  const secret = await getSecret(c.agency_id, "documenso"), pdf = secret && (await signedPdf(secret, c.document_id).catch(() => null));
  return pdf ? new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${c.name.replace(/[^\w .-]+/g, "_")}.pdf"`, "Cache-Control": "private, no-store" } }) : gone;
}
