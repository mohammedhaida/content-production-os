import { env } from "./env";
import { admin } from "./supabase/admin";

/** Links that work for an hour, on the address the browser can reach. Check access before calling. */
export async function signedUrls(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const { data, error } = await admin().storage.from("files").createSignedUrls(paths, 3600);
  if (error) throw new Error(error.message);
  return Object.fromEntries(data.filter((d) => d.signedUrl).map((d) => [d.path!, d.signedUrl!.replace(env.supabaseUrl, env.supabasePublicUrl)]));
}
export const browserConfig = () => ({ url: env.supabasePublicUrl, anonKey: env.anonKey });
