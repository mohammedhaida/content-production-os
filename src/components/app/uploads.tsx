"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { addFile, removeFile } from "@/app/actions/files";
import { saveReceipt } from "@/app/actions/sales";
import { Button } from "@/components/ui/button";
import { ActionButton } from "./bits";

type Config = { url: string; anonKey: string };
async function upload(c: Config, folder: string, file: File) {
  const db = createBrowserClient(c.url, c.anonKey, { cookieOptions: { name: "content-os-auth" } });
  const path = `${folder}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]+/g, "_").slice(-80)}`;
  const { error } = await db.storage.from("files").upload(path, file, { contentType: file.type || undefined });
  if (error) throw new Error(error.message);
  return path;
}

function Picker({ label, accept, onFiles }: { label: string; accept?: string; onFiles: (f: File[]) => Promise<void> }) {
  const [busy, setBusy] = useState(false), router = useRouter();
  return <Button size="sm" variant="outline" asChild><label className="cursor-pointer" aria-disabled={busy}>{busy ? "Uploading…" : label}
    <input type="file" multiple={!accept?.includes("pdf")} accept={accept} className="sr-only" disabled={busy} onChange={async (e) => {
      const files = [...(e.target.files ?? [])]; e.target.value = ""; if (!files.length) return;
      setBusy(true);
      try { await onFiles(files); router.refresh(); } catch (x) { toast.error(x instanceof Error ? x.message : "Upload failed"); }
      setBusy(false);
    }} /></label></Button>;
}

export function ContentFiles({ config, agencyId, contentId, files }: { config: Config; agencyId: string; contentId: string; files: { id: string; name: string; mime: string | null; url: string }[] }) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3">{files.map((f) => (
        <figure key={f.id} className="overflow-hidden rounded-xl border bg-card">
          <Media file={f} />
          <figcaption className="flex items-center justify-between gap-2 px-2 py-1 text-xs"><span className="truncate">{f.name}</span><ActionButton size="xs" variant="ghost" action={() => removeFile(f.id)}>Remove</ActionButton></figcaption></figure>))}</div>
      <Picker label={files.length ? "Add another file" : "Upload files"} onFiles={async (list) => { for (const f of list) {
        const r = await addFile({ contentId, path: await upload(config, `${agencyId}/content/${contentId}`, f), name: f.name, mime: f.type, size: f.size });
        if (!r.ok) throw new Error(r.error);
      } }} />
    </div>
  );
}
/* Uploaded files have unknown sizes and short-lived links, so next/image doesn't fit here. */
export function Media({ file, className = "max-h-72 w-full bg-black/30 object-contain" }: { file: { name: string; mime: string | null; url: string }; className?: string }) {
  if (file.mime?.startsWith("video/")) return <video src={file.url} controls preload="metadata" className={className} />;
  // eslint-disable-next-line @next/next/no-img-element
  if (/^image\/(png|jpe?g|webp|gif|avif)$/.test(file.mime ?? "")) return <img src={file.url} alt={file.name} className={className} />;
  return <a href={file.url} target="_blank" rel="noreferrer" className="block p-6 text-center text-sm text-brand hover:underline">Open {file.name}</a>;
}
export function Receipt({ config, agencyId, expenseId, url }: { config: Config; agencyId: string; expenseId: string; url: string | null }) {
  return <div className="flex items-center gap-2">{url && <Button size="sm" variant="outline" asChild><a href={url} target="_blank" rel="noreferrer">Open receipt</a></Button>}
    <Picker label={url ? "Replace receipt" : "Upload receipt"} accept="image/*,application/pdf" onFiles={async ([f]) => { const r = await saveReceipt(expenseId, await upload(config, `${agencyId}/receipts`, f)); if (!r.ok) throw new Error(r.error); }} /></div>;
}
