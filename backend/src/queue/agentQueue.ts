import { Queue } from "bullmq";
import { env } from "../config/env.js";

export const AGENT_QUEUE_NAME = "agent-runs";

// BullMQ wants connection options, not a URL string directly.
const connection = { url: env.REDIS_URL };

export const agentQueue = new Queue(AGENT_QUEUE_NAME, {
  connection: connection as unknown as { url: string },
});

export interface AgentJobData {
  runId: string;
}

/**
 * Enqueues a run for the worker to pick up. Using the AgentRun's own ID
 * as the BullMQ jobId (not an auto-generated one) gives us idempotency
 * for free: BullMQ refuses to enqueue a second job with a jobId that's
 * already active/waiting, so if a client double-submits (e.g. a retried
 * HTTP request after a dropped connection), the run only ever executes
 * once instead of twice.
 */
export async function enqueueAgentRun(runId: string): Promise<void> {
  await agentQueue.add(
    "execute",
    { runId } satisfies AgentJobData,
    {
      jobId: runId,
      attempts: 1, // retries are handled *inside* the loop (LLM calls), not by re-running the whole job
      removeOnComplete: { age: 3600 },
      removeOnFail: { age: 86400 },
    },
  );
}
