"use client";

import { useEffect } from "react";
import { contractSeen } from "@/app/actions/public";
import { Button } from "@/components/ui/button";

/** Counts a visit once the page is in front of someone. */
export function ContractSeen({ token }: { token: string }) {
  useEffect(() => {
    let sent = false;
    const go = () => { if (!sent && document.visibilityState === "visible") { sent = true; void contractSeen(token, "viewed").catch(() => {}); } };
    const t = setTimeout(go, 1000);
    document.addEventListener("visibilitychange", go);
    return () => { clearTimeout(t); document.removeEventListener("visibilitychange", go); };
  }, [token]);
  return null;
}

export const SignLink = ({ token, href }: { token: string; href: string }) =>
  <Button size="lg" className="w-full" asChild><a href={href} onClick={() => void contractSeen(token, "sign_started").catch(() => {})}>Continue to sign</a></Button>;
