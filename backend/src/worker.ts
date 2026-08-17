import "./workers/agent.worker.js";

console.log("DevPilot agent worker started, waiting for jobs...");

process.on("SIGTERM", async () => {
  console.log("Worker shutting down...");
  process.exit(0);
});
