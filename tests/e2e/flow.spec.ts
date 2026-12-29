import { expect, test, type Page } from "@playwright/test";
import { admin, must } from "../../src/lib/supabase/admin";

const MAIL = `${process.env.MAIL_URL ?? "http://127.0.0.1:54324"}/api/v1`, id = Date.now().toString(36), brand = `Acme Studio ${id}`, email = `jane-${id}@acmestudio.example`;
const slug = `e2e-${id}`, owner = `owner-${id}@e2e.example`, password = `pw-${crypto.randomUUID()}`;
// The test makes its own workspace, so it never touches the demo one, and removes it at the end
let made: { agency?: string; user?: string } = {};
test.beforeAll(async () => {
  const db = admin(), u = await db.auth.admin.createUser({ email: owner, password, email_confirm: true });
  if (u.error) throw u.error;
  made.user = u.data.user.id;
  const agency_id = made.agency = must(await db.from("agencies").insert({ name: "Test Workspace", slug }).select("id").single()).id;
  must(await db.from("members").insert({ agency_id, user_id: made.user, email: owner, name: "Test Owner", role: "owner" }).select("id"));
  must(await db.from("packages").insert({ agency_id, name: "Scale", monthly_retainer_cents: 550000, posts_per_month: 40, max_revisions: 3, platforms_count: 4 }).select("id"));
});
test.afterAll(async () => {
  const db = admin();
  if (made.agency) await db.from("agencies").delete().eq("id", made.agency);
  if (made.user) await db.auth.admin.deleteUser(made.user);
  made = {};
});
const shot = (p: Page, n: string) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : null);

async function mailLink(to: string, subject: RegExp, find: RegExp) {
  for (let i = 0; i < 40; i++) {
    const list = await (await fetch(`${MAIL}/search?query=${encodeURIComponent(`to:${to}`)}`)).json();
    const m = list.messages?.find((x: { Subject: string }) => subject.test(x.Subject));
    if (m) { const body = await (await fetch(`${MAIL}/message/${m.ID}`)).json(); const l = find.exec(body.Text); if (l) return l[0]; }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No email "${subject}" for ${to}`);
}

test("lead → contract → payment → onboarding → content approval", async ({ page, browser }) => {
  // 1. The lead asks for a call
  const guest = await (await browser.newContext()).newPage();
  await guest.goto(`/book/${slug}`);
  await guest.getByLabel("Your name").fill("Jane Doe"); await guest.getByLabel("Brand name").fill(brand); await guest.getByLabel("Email").fill(email);
  await guest.getByRole("button", { name: "Request a call" }).click();
  await expect(guest.getByText("We'll be in touch soon")).toBeVisible();

  // 2. The agency picks a package and sends the contract
  await page.goto("/login");
  await page.getByText("Use a password instead").click();
  await page.locator("#pw-email").fill(owner); await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page.getByRole("heading", { name: /^(Welcome|Good)/ })).toBeVisible();
  await page.goto("/pipeline");
  const main = page.getByRole("main"), panel = main;
  await main.getByRole("link", { name: brand }).click(); await page.waitForURL(/\/clients\/[0-9a-f-]{36}$/);
  await panel.getByRole("button", { name: "Send contract", exact: true }).click();
  const box = page.getByRole("dialog");
  await box.getByLabel("Package").selectOption({ label: "Scale, $5,500 a month" });
  await expect(box.getByLabel("Monthly price")).toHaveValue("$5,500");
  await box.getByRole("button", { name: "Posts, billing and extra terms" }).click();
  await box.getByLabel("Posts a month").fill("44"); await expect(box.getByText("Only this client gets these numbers.")).toBeVisible();
  await box.getByLabel("Legal name").fill(`${brand} LLC`); await box.getByLabel("Country").fill("United States"); await box.getByLabel(/Additional terms/).fill("Photos are included.");
  await expect(box.getByRole("region", { name: "Preview" })).toContainText("44 posts"); await expect(box.getByRole("region", { name: "Preview" })).toContainText("Photos are included.");
  await shot(page, "flow-contract-form");
  await box.getByRole("button", { name: "Send contract" }).click();
  await expect(box.getByText("Not opened yet.")).toBeVisible();
  await expect(box.getByRole("link", { name: /\/contract\// })).toBeVisible();

  // 3. The client opens the email and the contract twice, then signs. The pop-up follows along, and the invoice goes out on its own
  const contract = await mailLink(email, /Your agreement with/, /http\S+\/contract\/[0-9a-f]{48}/);
  await guest.request.get(contract.replace("/contract/", "/api/open/"));
  await expect(box.getByText("Email opened")).toHaveCount(2);
  await guest.goto(contract); await expect(guest.getByText("Photos are included.")).toBeVisible();
  await expect(box.getByText("Opened once.")).toBeVisible();
  await expect(page.getByText(`${brand} opened the contract`)).toBeVisible({ timeout: 20_000 });
  await shot(page, "flow-contract-open");
  await guest.getByLabel("Type your full name").fill("Jane Doe"); await guest.getByRole("button", { name: "Sign contract" }).click();
  await expect(guest.getByRole("heading", { name: /^Signed\. Welcome to/ })).toBeVisible();
  await expect(box.getByText(/^Signed by Jane Doe\./)).toBeVisible();
  await expect(page.getByText(`${brand} signed the contract`)).toBeVisible({ timeout: 20_000 });
  await shot(page, "flow-contract-signed");
  await mailLink(owner, new RegExp(`${brand} signed the contract`), /http\S+\/clients\/\S+/);
  await page.keyboard.press("Escape");
  await expect(async () => { await page.goto("/invoices"); await expect(page.getByRole("row", { name: new RegExp(brand) })).toContainText("Sent", { timeout: 1000 }); }).toPass();
  await expect(page.getByRole("row", { name: new RegExp(brand) })).toContainText("$5,500");

  // A reminder goes to the client once a day at most
  await page.getByRole("row", { name: new RegExp(brand) }).getByRole("link").first().click();
  const invoice = page.getByRole("complementary");
  for (const said of ["Reminder sent", "A reminder already went out today."]) {
    await invoice.getByRole("button", { name: "Send reminder" }).click(); await page.getByRole("dialog").getByRole("button", { name: "Send reminder" }).click();
    await expect(page.getByText(said)).toBeVisible();
  }
  const pay = await mailLink(email, /Invoice for \$5,500/, /http\S+\/sandbox\/pay\/\S+/);

  // 4. The client pays: welcome email, portal, Slack channel
  await guest.goto(pay);
  await guest.getByRole("button", { name: "Pay invoice" }).click();
  await expect(guest.getByText("Invoice paid.")).toBeVisible();
  const form = await mailLink(email, /Welcome on board/, /http\S+\/onboarding\/[0-9a-f]+/);

  // 5. Onboarding form → active client
  await guest.goto(form);
  const steps = ["Your business", "Your audience", "Your voice", "Your files", "Your accounts"], next = (n: number) => guest.getByRole("button", { name: n === 4 ? "Send answers" : `Next: ${steps[n + 1].toLowerCase()}` });
  for (let n = 0; n < 5; n++) {
    await expect(guest.getByRole("heading", { name: steps[n], exact: true })).toBeVisible();
    if (n === 1) {
      await guest.reload(); await expect(guest.getByText("Step 2 of 5")).toBeVisible(); // the draft survives a reload
      await next(n).click(); await expect(guest.getByText("We need an answer to this one.").first()).toBeVisible();
      await guest.getByRole("button", { name: "Instagram" }).click();
    }
    for (const field of await guest.locator("form input[type=text], form textarea").all()) if (!(await field.inputValue())) await field.fill("Test answer");
    if (n === 4) await guest.getByRole("button", { name: "Yes", exact: true }).click();
    if (n === 2) await shot(guest, "flow-form");
    await next(n).click();
  }
  await expect(guest.getByText("Your response has been submitted.")).toBeVisible();
  await expect(async () => { await page.goto("/clients"); await expect(main.getByRole("link", { name: brand })).toBeVisible({ timeout: 1000 }); }).toPass();
  await main.getByRole("link", { name: brand }).click();
  await page.getByRole("link", { name: "Brand and files" }).click();
  await expect(panel.getByLabel("Brand voice")).toHaveValue("Test answer");
  await page.getByRole("link", { name: "Activity" }).click();
  await expect(panel).toContainText("Send welcome email"); await expect(panel).toContainText("Simulated: #acme-studio");
  await shot(page, "flow-client");

  // 6. Content goes to the client for review
  await panel.getByRole("button", { name: "New post" }).click();
  await box.getByLabel("Title").fill(`First reel ${id}`); await expect(box.getByLabel("Client").locator("option:checked")).toHaveText(brand);
  await box.getByRole("button", { name: "Add", exact: true }).click();
  await page.waitForURL(/\/content\/[0-9a-f-]{36}$/);
  await expect(panel.getByLabel("Content title")).toHaveValue(`First reel ${id}`);
  await panel.getByLabel(/Internal notes/).fill("SECRET-NOTE"); await panel.getByLabel(/Internal notes/).blur();
  await panel.getByRole("group", { name: "Platforms" }).getByRole("button", { name: "TikTok" }).click();
  await expect(panel.getByRole("button", { name: "TikTok" })).toHaveAttribute("aria-pressed", "true");
  await panel.locator("input[type=file]").setInputFiles({ name: "cover.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64") });
  await expect(panel.getByRole("img", { name: "cover.png" })).toBeVisible();
  await panel.getByLabel("Status", { exact: true }).selectOption("Ready for Client Review");
  await mailLink(email, /waiting for your approval/, /http\S+\/portal\/\S+/);

  // 7. The client logs in by email, asks for a change, then approves
  await guest.goto("/login"); await guest.getByLabel("Email", { exact: true }).first().fill(email);
  await guest.getByRole("button", { name: "Email me a login link" }).click();
  await guest.goto(await mailLink(email, /login link/, /http\S+\/auth\/confirm\S+/));
  await guest.getByRole("button", { name: "Continue" }).click();
  await expect(guest.getByRole("heading", { name: /one post needs your OK/ })).toBeVisible();
  await shot(guest, "flow-portal-home");
  // every page opens for a real client, not only for the agency's preview
  for (const [name, heading] of [["Calendar", "Calendar"], ["Results", /December|Results/], ["Account", "Account"], ["Home", /one post needs your OK/]] as const) {
    await guest.getByRole("navigation", { name: "Portal" }).getByRole("link", { name }).click();
    await expect(guest.getByRole("main").getByRole("heading", { level: 1, name: heading })).toBeVisible(); await expect(guest).toHaveURL(/\/portal\//);
  }
  await guest.getByRole("link", { name: /^Ask for changes/ }).click();
  await expect(guest.getByRole("img", { name: "cover.png" })).toBeVisible();
  expect(await guest.content()).not.toContain("SECRET-NOTE");
  await shot(guest, "flow-portal");
  await guest.getByLabel("Anything to change?").fill("Edit the font");
  await guest.getByRole("button", { name: "Ask for changes" }).click();
  await expect(guest.getByRole("heading", { name: /you're all caught up/i })).toBeVisible();
  await expect(async () => { await page.goto("/tasks"); await expect(page.getByRole("link", { name: `Revise: First reel ${id}` })).toBeVisible({ timeout: 1000 }); }).toPass();
  await page.goto("/content?view=active"); await page.getByRole("link", { name: `First reel ${id}` }).click();
  await expect(panel.getByText("Edit the font")).toBeVisible();
  // the team can answer, and the client sees it in the portal and by email
  await panel.getByLabel(/Reply to/).fill("Done, it's bigger now."); await panel.getByRole("button", { name: "Send", exact: true }).click();
  await expect(panel.getByText("Done, it's bigger now.")).toBeVisible();
  await panel.getByLabel("Status", { exact: true }).selectOption("Ready for Client Review");
  await expect(async () => { await guest.reload(); await expect(guest.getByRole("button", { name: "Approve", exact: true })).toBeVisible({ timeout: 1000 }); }).toPass();
  await guest.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(guest.getByRole("heading", { name: /you're all caught up/i })).toBeVisible();

  // 8. Scheduling creates the post
  await page.reload(); await expect(panel.getByLabel("Status", { exact: true })).toHaveValue("Client Approved");
  await panel.getByLabel("Status", { exact: true }).selectOption("Scheduled");
  await expect(async () => { await page.goto("/posts?view=all"); await expect(page.getByRole("link", { name: `First reel ${id}` })).toBeVisible({ timeout: 1000 }); }).toPass();

  // The client can't open the agency side or someone else's portal
  await guest.goto("/pipeline"); await expect(guest).toHaveURL(/\/portal\//);
  await expect(guest.getByRole("heading", { name: /you're all caught up/i })).toBeVisible();
  await guest.goto("/"); await expect(guest.getByRole("heading", { name: /you're all caught up/i })).toBeVisible();
});
