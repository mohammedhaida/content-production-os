"use server";

import { revalidatePath } from "next/cache";
import { assertMember } from "@/lib/session";
import { admin, must } from "@/lib/supabase/admin";
import { userDb } from "@/lib/supabase/server";
import type { Result } from "./records";

export async function addFile(f: { contentId: string; path: string; name: string; mime: string; size: number; cover?: string; seconds?: number }): Promise<Result> {
  try {
    const m = await assertMember();
    if (!f.path.startsWith(`${m.agencyId}/content/${f.contentId}/`)) throw new Error("Invalid file.");
    if (f.cover && !f.cover.startsWith(`${m.agencyId}/content/${f.contentId}/`)) throw new Error("Invalid picture.");
    must(await (await userDb()).from("files").insert({ agency_id: m.agencyId, content_id: f.contentId, path: f.path, name: String(f.name).slice(0, 200), mime: String(f.mime).slice(0, 100), size: Number(f.size) || 0, cover_path: f.cover ?? null, seconds: Number.isFinite(f.seconds) ? Math.max(0, Math.round(f.seconds!)) : null }).select("id"));
    revalidatePath("/content");
    return { ok: true };
  } catch { return { ok: false, error: "The file could not be attached." }; }
}
export async function removeFile(id: string): Promise<Result> {
  try {
    const m = await assertMember();
    const [f] = must(await (await userDb()).from("files").delete().eq("agency_id", m.agencyId).eq("id", id).select("path,cover_path"));
    if (f) await admin().storage.from("files").remove([f.path, ...(f.cover_path ? [f.cover_path] : [])]);
    revalidatePath("/content");
    return { ok: true };
  } catch { return { ok: false, error: "The file could not be removed." }; }
}

/** Puts a logo on the agency or a client, or a photo on a team member. Without a path it takes the picture away. */
export async function saveFace(what: "agency" | "client" | "member", id: string, path: string | null): Promise<Result> {
  try {
    const m = await assertMember(), db = admin(), old: (string | null | undefined)[] = [];
    if (path && !new RegExp(`^${m.agencyId}/faces/[\\w.-]+$`).test(path)) throw new Error("Invalid picture.");
    if (what === "agency") {
      if (!m.isAdmin || id !== m.agencyId) throw new Error("Only an admin can change the logo.");
      old.push(must(await db.from("agencies").select("logo_path").eq("id", id).single()).logo_path);
      must(await db.from("agencies").update({ logo_path: path }).eq("id", id).select("id").single());
    } else if (what === "client") {
      old.push(must(await db.from("clients").select("logo_path").eq("agency_id", m.agencyId).eq("id", id).single()).logo_path);
      must(await db.from("clients").update({ logo_path: path }).eq("agency_id", m.agencyId).eq("id", id).select("id").single());
    } else {
      if (!m.isAdmin && id !== m.id) throw new Error("You can only change your own photo.");
      old.push(must(await db.from("members").select("photo_path").eq("agency_id", m.agencyId).eq("id", id).single()).photo_path);
      must(await db.from("members").update({ photo_path: path }).eq("agency_id", m.agencyId).eq("id", id).select("id").single());
    }
    const gone = old.filter((p): p is string => !!p && p !== path);
    if (gone.length) await db.storage.from("files").remove(gone);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) { return { ok: false, error: e instanceof Error ? e.message : "The picture could not be saved." }; }
}
