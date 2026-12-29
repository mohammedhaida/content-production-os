import { env } from "./env";
import { admin } from "./supabase/admin";

/** Links that work for an hour, on the address the browser can reach. Check access before calling. */
export async function signedUrls(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const { data, error } = await admin().storage.from("files").createSignedUrls(paths, 3600);
  if (error) throw new Error(error.message);
  return Object.fromEntries(data.filter((d) => d.signedUrl).map((d) => [d.path!, d.signedUrl!.replace(env.supabaseUrl, env.supabasePublicUrl)]));
}
const kept = new Map<string, { url: string; until: number }>();
/** Links to logos and photos. They are on every page, so each one is kept for a day and the browser downloads it once. */
export async function faceUrls(paths: (string | null | undefined)[]): Promise<Record<string, string>> {
  const all = [...new Set(paths.filter((p): p is string => !!p))], now = Date.now(), need = all.filter((p) => (kept.get(p)?.until ?? 0) < now);
  if (need.length) {
    if (kept.size > 5000) kept.clear();
    const { data } = await admin().storage.from("files").createSignedUrls(need, 7 * 86400);
    for (const d of data ?? []) if (d.path && d.signedUrl) kept.set(d.path, { url: d.signedUrl.replace(env.supabaseUrl, env.supabasePublicUrl), until: now + 86400_000 });
  }
  return Object.fromEntries(all.flatMap((p) => { const k = kept.get(p); return k ? [[p, k.url]] : []; }));
}
export const isImage = (mime: string | null | undefined) => /^image\/(png|jpe?g|webp|gif|avif)$/.test(mime ?? "");
export const browserConfig = () => ({ url: env.supabasePublicUrl, anonKey: env.anonKey });
/** One logo or photo, for pages that show a single one. */
export const faceUrl = async (path?: string | null) => (path ? (await faceUrls([path]))[path] : undefined);
