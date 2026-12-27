import { admin } from "./supabase/admin";

export async function agencyByToken(token: string) {
  if (!/^[0-9a-f]{48}$/.test(token)) return null;
  return (await admin().from("agencies").select("id").eq("webhook_token", token).maybeSingle()).data;
}
export const reply = (status: number, message: string) => Response.json({ message }, { status });
