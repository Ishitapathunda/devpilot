import { Worker, type Job } from "bullmq";
import { env } from "../config/env.js";
import { AGENT_QUEUE_NAME, type AgentJobData } from "../queue/agentQueue.js";
import { executeAgentRun } from "../agents/loop.js";

const connection = { url: env.REDIS_URL };

/**
 * Why a separate worker process instead of running the agent loop inside
 * the Express handler? An agent run can take minutes — writing files,
 * running a real test suite, waiting on an LLM. Running that inside an
 * HTTP request ties up a request thread/connection for the entire
 * duration and means a dropped client connection or a deploy/restart of
 * the API kills the run outright. A worker decouples "the run is
 * happening" from "an HTTP request is open" — the API returns
 * immediately after enqueueing, and the worker can be scaled, restarted,
 * or crash-and-retry independently of the API process.
 */
export const agentWorker = new Worker<AgentJobData>(
  AGENT_QUEUE_NAME,
  async (job: Job<AgentJobData>) => {
    console.log(`[worker] Starting agent run ${job.data.runId}`);
    await executeAgentRun(job.data.runId);
    console.log(`[worker] Finished agent run ${job.data.runId}`);
  },
  {
    connection: connection as unknown as { url: string },
    concurrency: 4, // up to 4 runs execute in parallel per worker process
  },
);

agentWorker.on("failed", (job, err) => {
  console.error(`[worker] Job ${job?.id} failed:`, err);
});
