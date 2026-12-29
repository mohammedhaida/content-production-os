"use client";

import { useState } from "react";
import { replyToClient } from "@/app/actions/reply";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAction } from "./bits";

export function ReplyBox({ id, name }: { id: string; name: string }) {
  const [text, setText] = useState(""), { pending, run } = useAction();
  return <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); run(() => replyToClient(id, text), { success: `Sent to ${name}`, then: () => setText("") }); }}>
    <Input aria-label={`Reply to ${name}`} placeholder={`Reply to ${name}`} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} />{text.trim() && <Button variant="outline" disabled={pending} className="h-9">Send</Button>}</form>;
}
