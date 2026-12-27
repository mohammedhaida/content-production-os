"use client";
import { Button } from "@/components/ui/button";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="px-10 py-24 text-center"><h1 className="mb-2 text-xl font-semibold">This page didn&apos;t load</h1><p className="mb-5 text-muted-foreground">Your data is safe. Try again in a moment.</p><Button onClick={reset}>Try again</Button></main>;
}
