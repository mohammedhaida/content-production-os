const Bone = ({ className }: { className: string }) => <div className={`animate-pulse rounded-md bg-secondary ${className}`} />;
/** Shown the moment you click, until the page is ready. */
export default function Loading() {
  return <main role="status" aria-label="Loading" className="flex min-h-full flex-col bg-background">
    <div className="flex h-[52px] shrink-0 items-center justify-between border-b px-4 sm:px-5"><Bone className="h-4 w-40" /><Bone className="h-8 w-24 rounded-lg" /></div>
    <div className="flex h-12 shrink-0 items-center gap-1.5 border-b px-4 sm:px-5">{[0, 1, 2].map((i) => <Bone key={i} className="h-7 w-16 rounded-lg" />)}</div>
    {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <div key={i} className="flex h-[46px] items-center gap-4 border-b px-4 sm:px-5"><Bone className="size-5" /><Bone className="h-3.5 w-44" /><Bone className="ml-auto h-3.5 w-24" /></div>)}</main>;
}
