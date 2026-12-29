"use client";

import { Bookmark, ChevronLeft, ChevronRight, Heart, MessageCircle, MoreHorizontal, Music2, Play, Repeat2, Send, Share, ThumbsDown, ThumbsUp } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Avatar, Cover } from "./kit";
import { kindOn, Platform } from "./platforms";

export type Shot = { id: string; name: string; url: string; mime: string | null; poster?: string };
export type PreviewPost = { title: string; caption: string; client: string; color: number; handles: string | null; shots: Shot[] };
export const isVideo = (s?: Shot) => !!s?.mime?.startsWith("video/");
const isPicture = (s: Shot) => /^image\/(png|jpe?g|webp|gif|avif)$/.test(s.mime ?? "");
/** Their name on that platform, from what they wrote in the onboarding form. */
function handleOn(platform: string, text: string | null, client: string) {
  return (new RegExp(`${platform}[^@\\n]{0,14}@([\\w.]+)`, "i").exec(text ?? "") ?? /@([\w.]+)/.exec(text ?? ""))?.[1] ?? (client.toLowerCase().replace(/[^a-z0-9]+/g, "") || "yourclient");
}

/** The video or pictures of a post. A video plays on click, several pictures have arrows. */
function Picture({ post, className }: { post: PreviewPost; className?: string }) {
  const video = useRef<HTMLVideoElement>(null), [playing, setPlaying] = useState(false), [at, setAt] = useState(0), shots = post.shots.filter((s) => isVideo(s) || isPicture(s)), s = shots[Math.min(at, shots.length - 1)], fill = "absolute inset-0 size-full object-cover";
  const arrow = "absolute top-1/2 z-10 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white";
  return <div className={cn("relative overflow-hidden bg-[#1b1b1f]", className)}>
    {!s ? <Cover title={post.title} color={post.color} className="absolute inset-0 aspect-auto h-full rounded-none" /> : isVideo(s) ? <><video ref={video} key={s.id} src={s.url} poster={s.poster} playsInline loop preload={s.poster ? "none" : "metadata"} className={fill} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      <button type="button" aria-label={playing ? "Pause the video" : "Play the video"} onClick={() => { const v = video.current; if (v) void (v.paused ? v.play().catch(() => {}) : v.pause()); }} className="absolute inset-0 grid place-items-center">{!playing && <span className="grid size-[68px] place-items-center rounded-full bg-black/50"><Play className="ml-1 size-7 fill-white text-white" /></span>}</button></>
      // eslint-disable-next-line @next/next/no-img-element -- short-lived signed links of unknown size
      : <img src={s.url} alt={s.name} className={fill} />}
    {shots.length > 1 && <>{at > 0 && <button type="button" aria-label="Previous picture" className={cn(arrow, "left-2")} onClick={() => setAt(at - 1)}><ChevronLeft className="size-4" /></button>}{at < shots.length - 1 && <button type="button" aria-label="Next picture" className={cn(arrow, "right-2")} onClick={() => setAt(at + 1)}><ChevronRight className="size-4" /></button>}
      <span className="absolute top-3 right-3 z-10 rounded-full bg-black/55 px-2 py-0.5 text-xs text-white tabular-nums">{at + 1}/{shots.length}</span></>}</div>;
}

const none = "pointer-events-none";
/** A tall video, the way each app draws it. */
function Phone({ on, post }: { on: string; post: PreviewPost }) {
  const at = handleOn(on, post.handles, post.client), tik = on === "TikTok", tube = on === "YouTube", face = (size: number) => <span className="inline-flex overflow-hidden rounded-full"><Avatar name={post.client} color={post.color} size={size} /></span>;
  const icons: ReactNode[] = tik ? [<span key="a" className="mb-1 rounded-full ring-2 ring-white">{face(44)}</span>, <Heart key="h" className="fill-white" />, <MessageCircle key="m" className="fill-white" />, <Bookmark key="b" className="fill-white" />, <Share key="s" className="fill-white" />] : tube ? [<ThumbsUp key="u" />, <ThumbsDown key="d" />, <MessageCircle key="m" />, <Share key="s" />] : [<Heart key="h" />, <MessageCircle key="m" />, <Send key="s" />, <MoreHorizontal key="o" />];
  const words = post.caption || (tube ? "" : "The caption shows here.");
  return <div className="relative h-[636px] w-[357px] overflow-hidden rounded-[20px] bg-black text-white [text-shadow:0_1px_3px_rgb(0_0_0/.35)]">
    <Picture post={post} className="absolute inset-0" /><span aria-hidden className={cn(none, "absolute inset-x-0 bottom-0 h-[45%] bg-linear-to-t from-black/75 to-transparent")} /><span aria-hidden className={cn(none, "absolute inset-x-0 top-0 h-20 bg-linear-to-b from-black/35 to-transparent")} />
    <div className={cn(none, "absolute top-5 text-[22px] leading-7 font-semibold", tik ? "inset-x-0 flex justify-center gap-5 text-[17px]" : "left-5")}>{tik ? <><span className="opacity-70">Following</span><span>For You</span></> : tube ? "Shorts" : "Reels"}</div>
    <div className={cn(none, "absolute right-[18px] bottom-6 flex flex-col items-center gap-[26px] [&_svg]:size-7")}>{icons}</div>
    <div className={cn(none, "absolute right-[76px] bottom-5 left-5 space-y-2.5")}>
      <div className="flex items-center gap-3 text-[17px] leading-6 font-semibold">{!tik && face(36)}<span className="truncate">{tik || tube ? `@${at}` : at}</span>{!tik && <span className={cn("shrink-0 rounded-lg border px-3 py-1 text-[15px] leading-5", tube && "border-white bg-white text-black [text-shadow:none]")}>{tube ? "Subscribe" : "Follow"}</span>}</div>
      <p className={cn("text-base leading-6 [overflow-wrap:anywhere]", tik ? "line-clamp-3" : "line-clamp-2", !post.caption && !tube && "opacity-70")}>{tube ? post.title : words}</p>
      {!tube && <p className="flex items-center gap-2 text-[15px] leading-5"><Music2 className="size-4" />{tik ? "Original sound" : "Original audio"}</p>}</div></div>;
}
/** A post in a feed. These apps are white whatever colour ours has. */
function Card({ on, post }: { on: string; post: PreviewPost }) {
  const insta = on === "Instagram", at = handleOn(on, post.handles, post.client), words = post.caption || "The caption shows here.", text = <p className={cn("line-clamp-6 px-[18px] text-[15px] leading-[22px] whitespace-pre-line [overflow-wrap:anywhere]", !post.caption && "text-[#8a8a93]")}>{insta && <b className="font-semibold text-[#17171a]">{at} </b>}{words}</p>;
  const under = on === "X" ? [["", MessageCircle], ["", Repeat2], ["", Heart], ["", Share]] as const : on === "Facebook" ? [["Like", ThumbsUp], ["Comment", MessageCircle], ["Share", Share]] as const : on === "YouTube" ? [["", ThumbsUp], ["", ThumbsDown], ["", MessageCircle]] as const : [["Like", ThumbsUp], ["Comment", MessageCircle], ["Repost", Repeat2], ["Send", Send]] as const;
  return <div className="flex w-[357px] flex-col overflow-hidden rounded-[20px] border bg-white py-[18px] text-[#17171a]">
    <div className="mb-3.5 flex items-center gap-3 px-[18px]"><span className={cn("inline-flex overflow-hidden", on !== "LinkedIn" && "rounded-full")}><Avatar name={post.client} color={post.color} size={insta ? 36 : 46} /></span><span className="min-w-0"><span className="block truncate text-[17px] leading-[22px] font-semibold">{insta ? at : post.client}</span>{!insta && <span className="block truncate text-sm leading-5 text-[#6f6f78]">{on === "LinkedIn" ? "Company page, now" : on === "Facebook" ? "Just now" : `@${at}`}</span>}</span></div>
    {!insta && <div className="mb-3.5">{text}</div>}<Picture post={post} className={insta ? "aspect-[4/5]" : isVideo(post.shots[0]) ? "aspect-[357/384]" : "aspect-square"} />
    {insta ? <><div className="flex gap-4 px-[18px] pt-3.5 pb-2.5 [&_svg]:size-6"><Heart /><MessageCircle /><Send /><Bookmark className="ml-auto" /></div>{text}</> : <div className="flex justify-between px-[18px] pt-[18px] text-sm leading-5 text-[#55555e] [&_svg]:size-[18px]">{under.map(([l, Icon], i) => <span key={i} className="flex items-center gap-1.5"><Icon />{l}</span>)}</div>}</div>;
}
const One = ({ on, post }: { on: string; post: PreviewPost }) => { const video = isVideo(post.shots[0]); return on === "TikTok" || (video && !["LinkedIn", "X"].includes(on)) || (!post.shots.length && on === "YouTube") ? <Phone on={on} post={post} /> : <Card on={on} post={post} />; };
const called = (on: string, video: boolean) => (on === "TikTok" ? "TikTok" : on === "LinkedIn" ? "LinkedIn post" : `${on} ${kindOn(on, video).toLowerCase().replace("reel", "Reel").replace("short", "Short")}`);

/** The post as it will look on each platform. With `all` picked they stand next to each other, and the parts beside the preview make room. */
export function PostStage({ post, platforms, below, details, side }: { post: PreviewPost; platforms: string[]; below: ReactNode; details: ReactNode; side: ReactNode }) {
  const [pick, setPick] = useState<string>(), list = platforms.length ? platforms : ["Instagram"], all = pick === "all" && list.length > 1, now = pick && list.includes(pick) ? pick : list[0], video = isVideo(post.shots[0]);
  const tab = (k: string, on: boolean, text: ReactNode) => <button key={k} type="button" role="tab" aria-selected={on} onClick={() => setPick(k)} className={cn("flex h-[30px] shrink-0 items-center gap-2 rounded-lg border px-2.5 text-[13px] font-medium text-muted-foreground outline-none hover:bg-popover focus-visible:ring-2 focus-visible:ring-ring", on && "border-brand bg-popover text-foreground")}>{text}</button>;
  return <div className="lg:flex lg:h-full lg:min-h-0">
    <section aria-label="Preview" className={cn("shrink-0 bg-canvas px-4 py-5 lg:overflow-y-auto dark:bg-background", all ? "lg:w-full" : "lg:w-[430px] lg:border-r xl:w-[470px] 2xl:w-[510px]")}>
      <div role="tablist" aria-label="Preview on" className="mx-auto flex w-fit max-w-full flex-wrap justify-center gap-1.5">{list.length > 1 && tab("all", all, "All")}{list.map((p) => tab(p, !all && p === now, <Platform of={p} name size={16} />))}</div>
      {all ? <div className="mt-5 flex flex-wrap justify-center gap-6">{list.map((p) => <figure key={p}><figcaption className="mb-2.5 flex items-center gap-2 font-medium"><Platform of={p} size={20} />{called(p, video)}</figcaption><div style={{ zoom: 0.714 }}><One on={p} post={post} /></div></figure>)}</div>
        : <div className="mt-5 flex justify-center max-sm:[zoom:.9]"><One key={now} on={now} post={post} /></div>}
      {!platforms.length && <p className="mt-3 text-center text-[13px] text-faint">Pick where it goes, and see it on each platform.</p>}
      <div className="mt-5">{below}</div></section>
    <div hidden={all} className="min-w-0 flex-1 lg:overflow-y-auto xl:flex xl:overflow-hidden"><div className="min-w-0 space-y-7 px-4 py-6 sm:px-6 xl:flex-1 xl:overflow-y-auto">{details}</div><div data-side className="space-y-7 border-t px-5 py-5 xl:w-[280px] xl:shrink-0 xl:overflow-y-auto xl:border-t-0 xl:border-l">{side}</div></div>
  </div>;
}
