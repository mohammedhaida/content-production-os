import { cn } from "@/lib/utils";

const FILES: Record<string, string> = { Instagram: "instagram", TikTok: "tiktok", YouTube: "youtube", LinkedIn: "linkedin", Facebook: "facebook", X: "x" };
/** The platform's own logo. `name` shows its name behind it. */
export const Platform = ({ of, size = 16, name }: { of: string; size?: number; name?: boolean }) => {
  const f = FILES[of]; if (!f) return <>{of}</>;
  // eslint-disable-next-line @next/next/no-img-element -- a tiny static drawing
  const img = <img src={`/platforms/${f}.svg`} alt={name ? "" : of} title={of} width={size} height={size} draggable={false} className="shrink-0" />;
  return name ? <span className="inline-flex items-center gap-2 whitespace-nowrap">{img}{of}</span> : img;
};
export const Platforms = ({ of, size, className }: { of: unknown; size?: number; className?: string }) => (Array.isArray(of) && of.length ? <span className={cn("inline-flex flex-wrap items-center gap-1", className)}>{of.map((p) => <Platform key={String(p)} of={String(p)} size={size} />)}</span> : null);
/** What a post is called on each platform. */
export const kindOn = (platform: string, video: boolean) => (video ? { Instagram: "Reel", TikTok: "Video", YouTube: "Short", LinkedIn: "Video post", Facebook: "Reel", X: "Video post" } : { Instagram: "Post", TikTok: "Photo post", YouTube: "Community post", LinkedIn: "Post", Facebook: "Post", X: "Post" })[platform] ?? "Post";
