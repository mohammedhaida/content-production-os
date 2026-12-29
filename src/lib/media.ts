import { list } from "./data";
import { isImage, signedUrls } from "./files";

export type FileRow = { path?: unknown; mime?: unknown; cover_path?: unknown; seconds?: unknown; created_at?: unknown };
/** The files of the newest version: everything added in one go, so a carousel stays together. `files` is oldest first. */
export function newest<T extends object>(files: T[]): T[] {
  const at = (f: T) => Date.parse(String((f as FileRow).created_at));
  let i = files.length - 1;
  while (i > 0 && at(files[i]) - at(files[i - 1]) < 60_000) i--;
  return files.slice(Math.max(0, i));
}
/** How many times something was uploaded. */
export const versions = (files: object[]) => { let n = 0; for (let l = files; l.length; l = l.slice(0, -newest(l).length)) n++; return n; };

export type Poster = { image: string; video: boolean; seconds: number | null };
/** What a post looks like on a card: its picture, or a video's cover with its length. */
export async function posters(ids: string[]): Promise<Record<string, Poster>> {
  const rows: Awaited<ReturnType<typeof list>> = [];
  for (let i = 0; i < ids.length; i += 80) rows.push(...await list("files", (q) => q.in("content_id", ids.slice(i, i + 80)).order("created_at"), "id,content_id,path,mime,cover_path,seconds,created_at"));
  return pictures(rows);
}
/** Files of any number of posts, to one picture per post. */
export async function pictures(rows: object[]): Promise<Record<string, Poster>> {
  const picked = [...Map.groupBy(rows as (FileRow & { content_id?: unknown })[], (f) => String(f.content_id))].flatMap(([id, l]) => { const f = newest(l).find((x) => x.cover_path || isImage(x.mime as string)); return f ? [{ id, path: String(f.cover_path ?? f.path), video: !!f.cover_path, seconds: (f.seconds as number) ?? null }] : []; });
  const urls = await signedUrls(picked.map((p) => p.path));
  return Object.fromEntries(picked.filter((p) => urls[p.path]).map((p) => [p.id, { image: urls[p.path], video: p.video, seconds: p.seconds }]));
}
