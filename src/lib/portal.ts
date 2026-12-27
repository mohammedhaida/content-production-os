import { redirect } from "next/navigation";
import { cache } from "react";
import { signedUrls } from "./files";
import { portalAccess } from "./session";
import { admin, must } from "./supabase/admin";

export const requirePortal = cache(async (clientId: string) => (await portalAccess(clientId)) ?? redirect(`/login?next=/portal/${clientId}`));

// Everything below names its columns: internal notes, assignees and drafts must never reach a client.
export const VISIBLE = ["Ready for Client Review", "Client Approved", "Scheduled", "Published"];
export const portalContent = cache(async (clientId: string) => {
  await requirePortal(clientId);
  return must(await admin().from("content_items").select("id,title,status,format,platforms,description,caption,publish_date,content_reviews(decision,feedback,created_at)").eq("client_id", clientId).in("status", VISIBLE).order("publish_date").limit(1000));
});
export async function portalFiles(clientId: string, contentIds: string[]) {
  await requirePortal(clientId);
  if (!contentIds.length) return [];
  const files = must(await admin().from("files").select("id,content_id,name,mime,path,content_items!inner(client_id)").in("content_id", contentIds).eq("content_items.client_id", clientId).order("created_at"));
  const urls = await signedUrls(files.map((f) => f.path));
  return files.map((f) => ({ id: f.id, contentId: f.content_id, name: f.name, mime: f.mime, url: urls[f.path] ?? "" }));
}
