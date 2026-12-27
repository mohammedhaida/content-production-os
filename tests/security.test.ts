import { beforeAll, describe, expect, it } from "vitest";
import { decrypt, encrypt } from "@/lib/crypto";
import { parseField } from "@/lib/entities";
import { firstRecurringDate } from "@/lib/format";
import { isPrivate } from "@/lib/safe-fetch";
import { db, makeAgency, makeClient, makeInvoice, makeUser } from "./helpers";

type Agency = Awaited<ReturnType<typeof makeAgency>>; type User = Awaited<ReturnType<typeof makeUser>>;
let a: Agency, b: Agency, owner: User, member: User, portal: User;
beforeAll(async () => {
  [a, b, owner, member, portal] = await Promise.all([makeAgency(), makeAgency(), makeUser(), makeUser(), makeUser()]);
  await db.from("members").insert([{ agency_id: a.id, user_id: owner.id, email: owner.email, role: "owner" }, { agency_id: a.id, user_id: member.id, email: member.email, role: "member" }]);
  for (const x of [a, b]) { const c = await makeClient(x); await makeInvoice(c); if (x === a) await db.from("client_users").insert({ agency_id: a.id, client_id: c.id, user_id: portal.id, email: portal.email }); }
});
const TABLES = ["agencies", "members", "integrations", "packages", "clients", "meetings", "contracts", "contract_events", "notices", "onboarding_submissions", "content_items", "content_reviews", "posts", "tasks", "sops", "invoices", "expenses", "subscriptions", "files", "client_users", "events", "event_runs", "webhook_endpoints", "webhook_deliveries", "email_log"] as const;

describe("agency separation", () => {
  it("an owner sees only their own agency", async () => {
    const { data } = await owner.client.from("clients").select("agency_id"); expect(data).toHaveLength(1); expect(data![0].agency_id).toBe(a.id);
    expect((await owner.client.from("invoices").select("agency_id")).data).toEqual([{ agency_id: a.id }]);
  });
  it("nobody can write into another agency, or link to its records", async () => {
    expect((await owner.client.from("clients").insert({ agency_id: b.id, name: "x" })).error).toBeTruthy();
    const other = (await db.from("clients").select("id").eq("agency_id", b.id).single()).data!;
    expect((await owner.client.from("tasks").insert({ agency_id: a.id, client_id: other.id, name: "x" })).error?.message).toMatch(/foreign key/);
    expect((await owner.client.from("clients").update({ name: "hacked" }).eq("id", other.id).select()).data).toEqual([]);
  });
  it("members can't see money, and can't change protected fields or their role", async () => {
    expect((await member.client.from("invoices").select("id")).data).toEqual([]); expect((await member.client.from("expenses").insert({ agency_id: a.id, name: "x" })).error).toBeTruthy();
    expect((await member.client.from("packages").update({ monthly_retainer_cents: 1 }).eq("agency_id", a.id).select()).data).toEqual([]);
    expect((await member.client.from("clients").update({ stripe_customer_id: "x" }).eq("agency_id", a.id)).error).toBeTruthy();
    expect((await member.client.from("members").update({ role: "owner" }).eq("user_id", member.id)).error).toBeTruthy();
    expect((await member.client.from("contracts").update({ status: "Signed" }).eq("agency_id", a.id)).error).toBeTruthy();
  });
  it("secrets are never readable, even by the owner", async () => {
    for (const t of ["integrations", "webhook_endpoints", "client_users"] as const) expect((await owner.client.from(t).select("*")).error).toBeTruthy();
    expect((await owner.client.from("agencies").select("webhook_token")).error).toBeTruthy(); expect((await owner.client.from("agencies").select("name")).data).toHaveLength(1);
  });
  it("portal clients can't read a single table directly", async () => {
    for (const t of TABLES) { const r = await portal.client.from(t).select("*").limit(5); expect(r.data ?? [], t).toEqual([]); }
  });
  it("users can't call the internal functions", async () => {
    expect((await owner.client.rpc("claim_events", { batch: 1 })).error).toBeTruthy(); expect((await owner.client.rpc("advance_stage", { p_client: a.id, p_stage: "Lost" })).error).toBeTruthy();
    expect((await owner.client.rpc("submit_review", { p_client: a.id, p_content: a.id, p_decision: "approved", p_feedback: "", p_email: "x" })).error).toBeTruthy();
    expect(((await owner.client.rpc("dashboard_stats", { aid: b.id })).data as { stages: object }).stages).toEqual({});
  });
  it("files stay inside the agency, and receipts are for admins", async () => {
    const up = (u: User, path: string) => u.client.storage.from("files").upload(path, new Blob(["x"]), { contentType: "text/plain" });
    const id = crypto.randomUUID();
    expect((await up(member, `${a.id}/content/${id}/a.txt`)).error).toBeNull(); expect((await up(member, `${b.id}/content/${id}/a.txt`)).error).toBeTruthy();
    expect((await up(member, `${a.id}/receipts/${id}.txt`)).error).toBeTruthy(); expect((await up(owner, `${a.id}/receipts/${id}.txt`)).error).toBeNull(); expect((await up(portal, `${a.id}/content/${id}/b.txt`)).error).toBeTruthy();
    expect((await portal.client.storage.from("files").download(`${a.id}/content/${id}/a.txt`)).error).toBeTruthy();
  });
});

describe("events", () => {
  it("are written with the change, once per status change, and claimed by one worker only", async () => {
    const x = await makeAgency(); await db.from("agencies").update({ automations_paused: false }).eq("id", x.id);
    const c = await makeClient(x); await db.from("clients").update({ notes: "no event" }).eq("id", c.id); await db.from("clients").update({ stage: "Qualified" }).eq("id", c.id);
    const ev = (await db.from("events").select("type,payload").eq("agency_id", x.id).order("created_at")).data!;
    expect(ev.map((e) => e.type)).toEqual(["lead.created", "client.stage_changed"]); expect(JSON.stringify(ev)).not.toContain(c.onboarding_token);
    const claims = await Promise.all([1, 2, 3].map(() => db.rpc("claim_events", { batch: 50 }))); const ids = claims.flatMap((r) => r.data!.map((e) => e.id)); expect(new Set(ids).size).toBe(ids.length);
    if (ids.length) await db.from("events").update({ status: "pending", attempts: 0, locked_until: null }).in("id", ids);
  });
});

it("encrypted keys can't be moved to another agency", () => {
  const s = encrypt("sk_live_1", "a:stripe"); expect(s).not.toContain("sk_live"); expect(decrypt(s, "a:stripe")).toBe("sk_live_1"); expect(() => decrypt(s, "b:stripe")).toThrow();
});
it("private network addresses are recognised", () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "169.254.169.254", "192.168.1.1", "172.20.0.1", "::1", "::ffff:127.0.0.1", "fd00::1", "fe80::1", "64:ff9b::a00:1"]) expect(isPrivate(ip), ip).toBe(true);
  for (const ip of ["1.1.1.1", "172.32.0.1", "2606:4700::1111"]) expect(isPrivate(ip), ip).toBe(false);
});
it("field values are checked", () => {
  const f = (type: "money" | "url" | "email" | "number") => ({ key: "x", label: "X", type });
  expect(parseField(f("money"), "$5,500.10")).toBe(550010); expect(parseField(f("url"), "acme.com")).toBe("https://acme.com"); expect(parseField(f("email"), "A@B.co")).toBe("a@b.co");
  expect(() => parseField(f("url"), "javascript:alert(1)")).toThrow(); expect(() => parseField(f("money"), "abc")).toThrow(); expect(() => parseField(f("number"), "-1")).toThrow();
});
it("monthly billing starts on the right day", () => {
  const d = (s: string, day: number | null) => firstRecurringDate(new Date(`${s}T10:00:00Z`), day).toISOString().slice(0, 10);
  expect(d("2026-11-13", null)).toBe("2026-12-13"); expect(d("2027-01-31", null)).toBe("2027-02-28"); expect(d("2026-11-13", 1)).toBe("2026-12-01"); expect(d("2026-11-25", 1)).toBe("2027-01-01"); expect(d("2026-12-15", 15)).toBe("2027-01-15");
});
