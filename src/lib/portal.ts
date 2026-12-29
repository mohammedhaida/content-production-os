import { redirect } from "next/navigation";
import { cache } from "react";
import { signedUrls } from "./files";
import { newest, pictures } from "./media";
import { portalAccess } from "./session";
import { admin, must } from "./supabase/admin";

export const requirePortal = cache(async (clientId: string) => (await portalAccess(clientId)) ?? redirect(`/login?next=/portal/${clientId}`));

// Everything below names its columns: internal notes, assignees and drafts must never reach a client.
export const VISIBLE = ["Ready for Client Review", "Client Approved", "Scheduled", "Published"];
export const portalContent = cache(async (clientId: string) => {
  await requirePortal(clientId);
  return must(await admin().from("content_items").select("id,title,status,format,platforms,description,caption,publish_date,content_reviews(decision,feedback,created_at)").eq("client_id", clientId).in("status", VISIBLE).order("publish_date").limit(1000));
});
async function filesOf(clientId: string, contentIds: string[]) {
  await requirePortal(clientId);
  if (!contentIds.length) return [];
  return must(await admin().from("files").select("id,content_id,name,mime,path,cover_path,seconds,created_at,content_items!inner(client_id)").in("content_id", contentIds).eq("content_items.client_id", clientId).order("created_at"));
}
/** The newest version of a post, to look at. */
export async function portalFiles(clientId: string, contentId: string) {
  const files = newest(await filesOf(clientId, [contentId])), urls = await signedUrls(files.flatMap((f) => [f.path, ...(f.cover_path ? [f.cover_path] : [])]));
  return files.map((f) => ({ id: f.id, name: f.name, mime: f.mime, url: urls[f.path] ?? "", poster: f.cover_path ? urls[f.cover_path] : undefined }));
}
/** The picture of each post. The agency's own `posters` asks for a team login, so clients need this one. */
export const portalCovers = async (clientId: string, contentIds: string[]) => pictures(await filesOf(clientId, contentIds));
export const roundsLine = (max: number, used: number) => `Your plan includes ${max} ${max === 1 ? "round" : "rounds"} of changes per post. ${used ? `You've used ${used}.` : "None used yet."}`;
