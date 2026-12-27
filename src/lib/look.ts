/** How things look: client colours, and the plain words and tone for every status. Database values never change here. */
export const PALETTE = ["#ff8a4c", "#e3bc72", "#86be94", "#6fb1ff", "#c79bea", "#ff9ec4", "#6fd0c0", "#b9cc6e", "#a9b4c2", "#f0a58f"] as const;
export const clientColor = (n: number | null | undefined) => PALETTE[(n ?? 0) % PALETTE.length];

const LABELS: Record<string, string> = {
  "Lead Captured": "New lead", "Call Booked": "Call booked", "Contract Sent": "Contract sent", "Contract Signed": "Contract signed", "Invoice Sent": "Invoice sent",
  "Paid - Onboarding": "Onboarding", "Closed - Active Client": "Active", Inactive: "Past client",
  "In Production": "In production", Revisions: "Changes asked", "Ready for Client Review": "With client", "Client Approved": "Approved", "Static Post": "Static post",
  "Discovery Call": "Discovery call", "Onboarding Kickoff": "Onboarding kickoff", "Monthly Review": "Monthly review", Overdue: "Late", owner: "Owner", admin: "Admin", member: "Member",
  pending: "Waiting", running: "Running", done: "Done", failed: "Didn't run",
};
export const label = (v: string) => LABELS[v] ?? v;

export type Tone = "neutral" | "good" | "warn" | "bad" | "accent";
const TONES: Record<string, Tone> = {
  "Closed - Active Client": "good", "Paid - Onboarding": "accent", "Contract Sent": "warn", "Invoice Sent": "warn", "Contract Signed": "good", Lost: "bad",
  Revisions: "bad", "Ready for Client Review": "warn", "Client Approved": "good", Published: "good", Declined: "bad",
  Sent: "warn", Signed: "good", Paid: "good", Overdue: "bad", Done: "good", "In progress": "accent", High: "bad", done: "good", failed: "bad",
};
export const toneOf = (v: string): Tone => TONES[v] ?? "neutral";

export const EVENTS: Record<string, string> = {
  "lead.created": "New lead", "contract.viewed": "Contract opened", "client.stage_changed": "Status changed", "client.activated": "Became an active client", "meeting.booked": "Call booked", "meeting.cancelled": "Call cancelled",
  "contract.requested": "Contract prepared", "contract.sent": "Contract sent", "contract.signed": "Contract signed", "contract.declined": "Contract declined", "contract.cancelled": "Contract cancelled",
  "invoice.requested": "Invoice prepared", "invoice.sent": "Invoice sent", "invoice.paid": "Invoice paid", "invoice.overdue": "Invoice is late", "invoice.void": "Invoice voided", "onboarding.submitted": "Onboarding form filled in",
  "content.created": "Post created", "content.in_production": "Post in production", "content.ready_for_review": "Post sent for approval", "content.changes_requested": "Client asked for changes", "content.approved": "Client approved a post",
  "content.scheduled": "Post scheduled", "content.published": "Post published", "content.declined": "Post declined",
};
export const eventName = (t: string) => EVENTS[t] ?? t;
