"use client";

import { createContext, useContext, type ReactNode } from "react";
import { clientColor, initials } from "@/lib/look";

/** Picture links by name, so any list that shows a client or a teammate also shows their logo or photo. */
export type FaceMap = { clients: Record<string, string>; people: Record<string, string>; agency?: string };
const Pictures = createContext<FaceMap>({ clients: {}, people: {} });
export const Faces = ({ value, children }: { value: FaceMap; children: ReactNode }) => <Pictures.Provider value={value}>{children}</Pictures.Provider>;
export const useFaces = () => useContext(Pictures);

const corner = (size: number) => (size >= 40 ? 10 : size >= 28 ? 7 : size > 22 ? 6 : size > 16 ? 5 : 4);
const Pic = ({ src, size, round }: { src: string; size: number; round?: boolean }) =>
  // eslint-disable-next-line @next/next/no-img-element -- short-lived signed links of unknown size
  <img src={src} alt="" draggable={false} width={size} height={size} className="shrink-0 object-cover ring-1 ring-black/8 ring-inset" style={{ width: size, height: size, borderRadius: round ? "50%" : corner(size) }} />;

/** The client's logo, or their letter on their colour. */
export function Avatar({ name, color, size = 28 }: { name: string; color?: number | null; size?: number }) {
  const src = useFaces().clients[name];
  if (src) return <Pic src={src} size={size} />;
  return <span aria-hidden className="inline-grid shrink-0 place-items-center font-medium text-[#17171a]" style={{ width: size, height: size, background: clientColor(color), borderRadius: corner(size), fontSize: Math.round(size * 0.52) }}>{name.trim()[0]?.toUpperCase() ?? "?"}</span>;
}
/** A teammate's photo, or their initials. */
export function Person({ name, size = 22 }: { name: string; size?: number }) {
  const src = useFaces().people[name];
  return <span title={name} aria-label={name} role="img" className="inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-secondary font-medium text-muted-foreground" style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.42)) }}>{src ? <Pic src={src} size={size} round /> : initials(name)}</span>;
}
/** The agency's logo, or its letter. `src` is for pages outside the app. */
export function Logo({ name, size = 28, src }: { name: string; size?: number; src?: string }) {
  const own = useFaces().agency, pic = src ?? own;
  if (pic) return <Pic src={pic} size={size} />;
  return <span aria-hidden className="inline-grid shrink-0 place-items-center bg-primary font-medium text-primary-foreground" style={{ width: size, height: size, borderRadius: corner(size), fontSize: Math.round(size * 0.5) }}>{name.trim()[0]?.toUpperCase() ?? "C"}</span>;
}
