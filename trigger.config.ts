import { defineConfig } from "@trigger.dev/sdk";

export default defineConfig({ project: process.env.TRIGGER_PROJECT_REF ?? "proj_not_set", maxDuration: 300, dirs: ["./trigger"] });
