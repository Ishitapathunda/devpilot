import { Redis } from "ioredis";
import { env } from "../config/env.js";
import type { AgentEvent } from "@shared/types/index.js";

const CHANNEL_PREFIX = "devpilot:run:";

/**
 * Why Redis pub/sub instead of a plain in-memory EventEmitter? An
 * EventEmitter only works if the code publishing the event and the code
 * subscribing to it live in the *same process*. That's true today (the
 * agent loop runs inside the API's HTTP handler), but Phase 8 moves
 * execution into a separate BullMQ worker process — at that point an
 * EventEmitter can't bridge the two processes at all. Building on Redis
 * pub/sub now means SSE streaming doesn't need to change when the worker
 * is introduced; it's the same interface either way.
 */

// ioredis requires separate connections for pub vs sub — a connection
// that's actively subscribed can't also issue normal commands.
const publisher = new Redis(env.REDIS_URL);

export async function publishEvent(runId: string, event: AgentEvent): Promise<void> {
  await publisher.publish(CHANNEL_PREFIX + runId, JSON.stringify(event));
}

export function subscribeToRun(
  runId: string,
  onEvent: (event: AgentEvent) => void,
): () => void {
  const subscriber = new Redis(env.REDIS_URL);
  const channel = CHANNEL_PREFIX + runId;

  subscriber.subscribe(channel).catch((err) => {
    console.error(`Failed to subscribe to ${channel}:`, err);
  });

  subscriber.on("message", (_channel, message) => {
    try {
      onEvent(JSON.parse(message) as AgentEvent);
    } catch (err) {
      console.error("Failed to parse agent event:", err);
    }
  });

  return () => {
    subscriber.unsubscribe(channel).catch(() => {});
    subscriber.quit().catch(() => {});
  };
}
