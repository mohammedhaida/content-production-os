"use client";

import { createBrowserClient } from "@supabase/ssr";
import { ImageUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { addFile, saveFace } from "@/app/actions/files";
import { saveReceipt } from "@/app/actions/sales";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

type Config = { url: string; anonKey: string };
async function upload(c: Config, folder: string, file: File) {
  const db = createBrowserClient(c.url, c.anonKey, { cookieOptions: { name: "content-os-auth" } });
  const path = `${folder}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]+/g, "_").slice(-80)}`;
  const { error } = await db.storage.from("files").upload(path, file, { contentType: file.type || undefined });
  if (error) throw new Error(error.message);
  return path;
}

const soon = <T,>(p: Promise<T>, ms = 8000) => Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error("too slow")), ms))]);
/** Draws a picture smaller, so logos and covers load fast. */
async function draw(from: CanvasImageSource, w: number, h: number, max: number, type: string) {
  const k = Math.min(1, max / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  c.getContext("2d")!.drawImage(from, 0, 0, c.width, c.height);
  return new Promise<Blob>((ok, no) => c.toBlob((x) => (x ? ok(x) : no(new Error("This picture can't be read."))), type, 0.82));
}
/** The length of a video and a picture from its start. A format the browser can't play just goes without. */
async function look(file: File): Promise<{ seconds?: number; cover?: File }> {
  const v = document.createElement("video"), src = URL.createObjectURL(file), on = (e: string) => soon(new Promise<void>((ok, no) => { v.addEventListener(e, () => ok(), { once: true }); v.addEventListener("error", () => no(new Error("can't play")), { once: true }); }));
  try {
    v.muted = true; v.playsInline = true; v.preload = "auto"; const ready = on("loadeddata"); v.src = src; await ready;
    const seconds = Number.isFinite(v.duration) ? Math.round(v.duration) : undefined, moved = on("seeked"); v.currentTime = Math.min(0.6, (v.duration || 1) / 3); await moved;
    return { seconds, cover: new File([await draw(v, v.videoWidth, v.videoHeight, 1080, "image/jpeg")], "cover.jpg", { type: "image/jpeg" }) };
  } catch { return {}; } finally { URL.revokeObjectURL(src); v.removeAttribute("src"); }
}

function Picker({ label, accept, onFiles }: { label: string; accept?: string; onFiles: (f: File[]) => Promise<void> }) {
  const [busy, setBusy] = useState(false), router = useRouter();
  return <Button variant="outline" asChild><label className="cursor-pointer has-focus-visible:ring-2 has-focus-visible:ring-ring" aria-disabled={busy}>{busy ? "Uploading" : label}
    <input type="file" multiple={!accept?.includes("pdf")} accept={accept} className="sr-only" disabled={busy} onChange={async (e) => {
      const files = [...(e.target.files ?? [])]; e.target.value = ""; if (!files.length) return;
      setBusy(true);
      try { await onFiles(files); router.refresh(); } catch (x) { toast.error(x instanceof Error ? x.message : "Upload failed"); }
      setBusy(false);
    }} /></label></Button>;
}
/** Adds a new version of a post: one video, or several pictures at once. */
export const VersionPicker = ({ config, agencyId, contentId, label }: { config: Config; agencyId: string; contentId: string; label: string }) =>
  <Picker label={label} onFiles={async (list) => { const folder = `${agencyId}/content/${contentId}`; for (const f of list) {
    const { cover, seconds } = f.type.startsWith("video/") ? await look(f) : {}, path = await upload(config, folder, f);
    const r = await addFile({ contentId, path, name: f.name, mime: f.type, size: f.size, seconds, cover: cover && (await upload(config, folder, cover)) });
    if (!r.ok) throw new Error(r.error);
  } }} />;

/** A logo or photo you can click to change. */
export function FacePicker({ config, what, id, name, agencyId, has, children }: { config: Config; what: "agency" | "client" | "member"; id: string; name: string; agencyId: string; has: boolean; children: ReactNode }) {
  const input = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false), router = useRouter(), kind = what === "member" ? "photo" : "logo";
  const save = async (file?: File) => {
    setBusy(true);
    try {
      let path: string | null = null;
      if (file) { const img = new Image(), src = URL.createObjectURL(file); try { img.src = src; await img.decode(); path = await upload(config, `${agencyId}/faces`, new File([await draw(img, img.naturalWidth || 256, img.naturalHeight || 256, 256, "image/png")], `${what}.png`, { type: "image/png" })); } catch (x) { throw x instanceof DOMException ? new Error("This picture can't be read. Try a PNG or JPG.") : x; } finally { URL.revokeObjectURL(src); } }
      const r = await saveFace(what, id, path); if (!r.ok) throw new Error(r.error);
      router.refresh();
    } catch (x) { toast.error(x instanceof Error ? x.message : "Upload failed"); }
    setBusy(false);
  };
  const cls = cn("group/face relative inline-flex shrink-0 cursor-pointer rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring", busy && "opacity-50"), tip = `${has ? "Change" : "Add"} the ${kind} of ${name}`;
  const over = <span aria-hidden className={cn("absolute inset-0 hidden place-items-center bg-black/50 text-white group-hover/face:grid group-focus-visible/face:grid", what === "member" ? "rounded-full" : "rounded-md")}><ImageUp className="size-1/2 max-h-4" /></span>;
  return <>{has ? <DropdownMenu><DropdownMenuTrigger aria-label={tip} title={tip} disabled={busy} className={cls}>{children}{over}</DropdownMenuTrigger><DropdownMenuContent align="start"><DropdownMenuItem onSelect={() => input.current?.click()}>Change {kind}</DropdownMenuItem><DropdownMenuItem onSelect={() => void save()}>Remove {kind}</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
    : <button type="button" aria-label={tip} title={tip} disabled={busy} className={cls} onClick={() => input.current?.click()}>{children}{over}</button>}
    <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void save(f); }} /></>;
}
/* Uploaded files have unknown sizes and short-lived links, so next/image doesn't fit here. */
export function Media({ file, className = "max-h-72 w-full bg-muted object-contain" }: { file: { name: string; mime: string | null; url: string; poster?: string }; className?: string }) {
  if (file.mime?.startsWith("video/")) return <video src={file.url} poster={file.poster} playsInline controls preload="metadata" className={className} />;
  // eslint-disable-next-line @next/next/no-img-element
  if (/^image\/(png|jpe?g|webp|gif|avif)$/.test(file.mime ?? "")) return <img src={file.url} alt={file.name} className={className} />;
  return <a href={file.url} target="_blank" rel="noreferrer" className="block p-6 text-center text-sm text-brand hover:underline">Open {file.name}</a>;
}
export function Receipt({ config, agencyId, expenseId, url }: { config: Config; agencyId: string; expenseId: string; url: string | null }) {
  return <div className="flex items-center gap-2">{url && <Button size="sm" variant="outline" asChild><a href={url} target="_blank" rel="noreferrer">Open receipt</a></Button>}
    <Picker label={url ? "Replace receipt" : "Upload receipt"} accept="image/*,application/pdf" onFiles={async ([f]) => { const r = await saveReceipt(expenseId, await upload(config, `${agencyId}/receipts`, f)); if (!r.ok) throw new Error(r.error); }} /></div>;
}
