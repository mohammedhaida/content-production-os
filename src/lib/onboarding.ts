import { PLATFORMS } from "./entities";

export type Question = { key: string; label: string; help?: string; type?: "text" | "email" | "long" | "multi" | "choice"; options?: readonly string[]; required?: boolean; column?: string };

/** The questions from the Notion form. `column` says which client field the answer fills in. */
export const QUESTIONS: Question[] = [
  { key: "legal_name", label: "What is your legal business name?", help: "Used for invoicing", required: true, column: "legal_name" },
  { key: "brand_name", label: "What is your brand name / trading name?", help: "If different from legal name", required: true },
  { key: "country", label: "What is your business country?", help: "Used for invoices", required: true, column: "country" },
  { key: "billing_email", label: "What is your billing email?", help: "Leave blank to keep the one we have", type: "email", column: "billing_email" },
  { key: "website", label: "What is your website?", column: "website" },
  { key: "handles", label: "What are your social media handles?", required: true, column: "handles" },
  { key: "platforms", label: "Which platforms should we post on?", type: "multi", options: PLATFORMS, required: true, column: "platforms" },
  { key: "target_audience", label: "Who is your target audience?", type: "long", required: true, column: "target_audience" },
  { key: "brand_voice", label: "How would you describe your brand voice?", help: "e.g. professional, casual, bold, educational, humorous", type: "long", required: true, column: "brand_voice" },
  { key: "content_pillars", label: "What are your top 3 content pillars / topics?", help: "The main themes you want your content to cover every month.", type: "long", required: true, column: "content_pillars" },
  { key: "topics_to_avoid", label: "Are there any topics, words, or content styles you want to avoid?", type: "long", required: true, column: "topics_to_avoid" },
  { key: "competitors", label: "Who are your top 2–3 competitors?", help: "Brands you're up against or want to benchmark against.", type: "long", required: true, column: "competitors" },
  { key: "posting_times", label: "What are your preferred posting days and times?", help: "e.g. Tuesday, Thursday, Saturday — 9am and 6pm", required: true, column: "posting_times" },
  { key: "assets_location", label: "Where are your brand assets stored?", help: "A link to Google Drive, Dropbox, etc.", required: true, column: "assets_location" },
  { key: "social_access", label: "Have you added us to your social accounts?", type: "choice", options: ["Yes", "No, I'll wait for your instructions"], required: true },
  { key: "campaigns", label: "Do you have any upcoming campaigns or launches?", type: "long" },
  { key: "anything_else", label: "Is there anything else we should know?", type: "long" },
];

/** The form in five short steps. Every question above belongs to one of them. */
export const STEPS: { title: string; keys: string[]; minutes: number }[] = [
  { title: "Your business", minutes: 4, keys: ["legal_name", "brand_name", "country", "billing_email", "website"] },
  { title: "Your audience", minutes: 4, keys: ["target_audience", "platforms", "handles"] },
  { title: "Your voice", minutes: 6, keys: ["brand_voice", "content_pillars", "topics_to_avoid", "competitors"] },
  { title: "Your files", minutes: 4, keys: ["assets_location", "posting_times", "campaigns"] },
  { title: "Your accounts", minutes: 2, keys: ["social_access", "anything_else"] },
];
