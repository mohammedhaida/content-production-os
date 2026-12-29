import Link from "next/link";
import { Button } from "@/components/ui/button";
export default function NotFound() { return <main className="grid min-h-screen place-content-center justify-items-center bg-sidebar px-4 text-center"><h1 className="text-[26px] leading-8 font-semibold tracking-[-0.022em]">Page not found</h1><p className="mt-1 text-muted-foreground">The link may be old or incomplete.</p><Button variant="outline" className="mt-5" asChild><Link href="/">Go to the home page</Link></Button></main>; }
