export default function Loading() {
  return <div className="px-5 pt-6 sm:px-8" aria-busy="true" aria-label="Loading"><div className="h-9 w-48 animate-pulse rounded-lg bg-card" /><div className="mt-10 grid grid-cols-2 gap-6 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-16 animate-pulse rounded-lg bg-card" />)}</div><div className="mt-8 h-72 animate-pulse rounded-xl bg-card" /></div>;
}
