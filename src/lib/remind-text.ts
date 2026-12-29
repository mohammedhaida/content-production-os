export type Reminder = "contract" | "invoice" | "review" | "form";
const hi = (name: string | null | undefined) => `Hi${name ? ` ${name.trim().split(" ")[0]}` : ""}`;

/** What a reminder says unless someone changes it. The pop-up and the server start from the same words. */
export const reminderText = (what: Reminder, d: { name?: string | null; amount?: string | null; due?: string | null }) => ({
  contract: `${hi(d.name)}, your contract is ready to sign. It takes about two minutes. Tell me if you'd like to change anything first.`,
  invoice: `${hi(d.name)}, a quick reminder about your invoice${d.amount ? ` for ${d.amount}` : ""}${d.due ? `, due ${d.due}` : ""}. If you already paid, you can ignore this.`,
  review: `${hi(d.name)}, some posts are waiting for your OK. Approve them, or tell us what to change.`,
  form: `${hi(d.name)}, we can start on your content as soon as your onboarding form is in. It takes about 20 minutes.`,
})[what];
