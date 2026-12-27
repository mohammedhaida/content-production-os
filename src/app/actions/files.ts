"use server";

import { revalidatePath } from "next/cache";
import { assertMember } from "@/lib/session";
import { admin, must } from "@/lib/supabase/admin";
import { userDb } from "@/lib/supabase/server";
import type { Result } from "./records";

export async function addFile(f: { contentId: string; path: string; name: string; mime: string; size: number }): Promise<Result> {
  try {
    const m = await assertMember();
    if (!f.path.startsWith(`${m.agencyId}/content/${f.contentId}/`)) throw new Error("Invalid file.");
    must(await (await userDb()).from("files").insert({ agency_id: m.agencyId, content_id: f.contentId, path: f.path, name: String(f.name).slice(0, 200), mime: String(f.mime).slice(0, 100), size: Number(f.size) || 0 }).select("id"));
    revalidatePath("/content");
    return { ok: true };
  } catch { return { ok: false, error: "The file could not be attached." }; }
}
export async function removeFile(id: string): Promise<Result> {
  try {
    const m = await assertMember();
    const [f] = must(await (await userDb()).from("files").delete().eq("agency_id", m.agencyId).eq("id", id).select("path"));
    if (f) await admin().storage.from("files").remove([f.path]);
    revalidatePath("/content");
    return { ok: true };
  } catch { return { ok: false, error: "The file could not be removed." }; }
}
