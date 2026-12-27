import Link from "next/link";
export default function NotFound() { return <main className="grid min-h-screen place-content-center gap-2 text-center"><h1 className="text-[26px] leading-9 font-semibold tracking-tight">Page not found</h1><p className="text-muted-foreground">The link may be old or incomplete.</p><Link href="/" className="mt-2 underline">Go to the home page</Link></main>; }
