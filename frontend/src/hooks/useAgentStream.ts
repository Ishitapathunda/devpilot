import { useEffect, useRef, useState } from "react";
import { getRunStreamUrl } from "../api/runs";
import type { AgentEvent } from "../types/agent";

/**
 * Why EventSource instead of fetch + a manual ReadableStream reader?
 * EventSource is the browser's built-in SSE client — it handles
 * reconnection on drop automatically and parses the `data: ...\n\n`
 * framing for us. The tradeoff (documented in run.routes.ts) is that it
 * can't set custom headers, hence the query-param token.
 */
export function useAgentStream(runId: string | null) {
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [connected, setConnected] = useState(false);
  const sourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!runId) return;

    setEvents([]);
    const source = new EventSource(getRunStreamUrl(runId));
    sourceRef.current = source;

    source.addEventListener("connected", () => setConnected(true));

    source.onmessage = (e) => {
      try {
        const event = JSON.parse(e.data) as AgentEvent;
        setEvents((prev) => [...prev, event]);
      } catch (err) {
        console.error("Failed to parse SSE event:", err);
      }
    };

    source.onerror = () => {
      setConnected(false);
      // EventSource retries automatically; if the run has reached a
      // terminal state the server just won't publish more events, so we
      // don't need to manually close here.
    };

    return () => {
      source.close();
      sourceRef.current = null;
    };
  }, [runId]);

  return { events, connected };
}
