import { defineConfig } from "@playwright/test";
process.loadEnvFile(".env.local");
// Needs: npm run db:start, npm run dev (SANDBOX=true, mail going to the local test inbox)
export default defineConfig({ testDir: "tests/e2e", timeout: 180_000, workers: 1, use: { baseURL: process.env.BASE_URL ?? "http://localhost:3200", viewport: { width: 1500, height: 940 }, trace: "retain-on-failure" }, expect: { timeout: 20_000 } });
