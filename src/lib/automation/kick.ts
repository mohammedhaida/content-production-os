import { tasks } from "@trigger.dev/sdk";

/** With Trigger.dev: start processing now. With the built-in worker: nothing to do, it polls. */
export async function kick() {
  if (!process.env.TRIGGER_SECRET_KEY) return;
  await tasks.trigger("process-events", {}).catch((e) => console.error("Trigger.dev:", e.message)); // the sweep picks it up
}
