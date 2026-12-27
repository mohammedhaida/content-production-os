"use client";

import { startTransition, useActionState, type ReactNode } from "react";
import type { FormState } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";

/** A form that shows the action's error, or replaces itself with the success message. */
export function StateForm({ action, submit, children, className = "space-y-4", variant = "default", replace = true }: { action: (s: FormState, fd: FormData) => Promise<FormState>; submit: string; children?: ReactNode; className?: string; variant?: "default" | "outline"; replace?: boolean }) {
  const [state, run, pending] = useActionState(action, null);
  if (state?.sent && replace) return <p role="status" className="rounded-lg bg-good-soft text-good px-4 py-3 text-sm">{state.sent}</p>;
  // onSubmit instead of action=, so React doesn't clear the fields when there's an error
  return <form className={className} onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => run(fd)); }}>
    {children}{state?.error && <p role="alert" className="text-sm text-bad">{state.error}</p>}
    <Button className="w-full" size="lg" variant={variant} disabled={pending}>{pending ? "One moment…" : submit}</Button></form>;
}
