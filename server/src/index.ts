import { createApp } from "./app.js";
import { env } from "./config/env.js";

async function main() {
  if (process.env.START_WORKERS === "true") {
    try {
      const { startWorkers } = await import("./queues/workers.js");
      startWorkers();
      console.log("BullMQ workers started.");
    } catch (error) {
      console.warn("BullMQ workers did not start. Is Redis running?", error);
    }
  }

  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`LeadGen API running at http://127.0.0.1:${env.PORT}`);
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
