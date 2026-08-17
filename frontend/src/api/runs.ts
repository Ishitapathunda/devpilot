import { apiFetch, getToken } from "./client";
import type { AgentRun } from "../types/agent";

export function listRuns(projectId: string): Promise<{ runs: AgentRun[] }> {
  return apiFetch<{ runs: AgentRun[] }>(`/projects/${projectId}/runs`);
}

export function createRun(projectId: string, task: string): Promise<{ run: AgentRun }> {
  return apiFetch<{ run: AgentRun }>(`/projects/${projectId}/runs`, {
    method: "POST",
    body: JSON.stringify({ task }),
  });
}

export function getRun(runId: string): Promise<{ run: AgentRun }> {
  return apiFetch<{ run: AgentRun }>(`/runs/${runId}`);
}

export function approveRun(runId: string): Promise<{ status: string }> {
  return apiFetch<{ status: string }>(`/runs/${runId}/approve`, { method: "POST" });
}

export function rejectRun(runId: string): Promise<{ status: string }> {
  return apiFetch<{ status: string }>(`/runs/${runId}/reject`, { method: "POST" });
}

export function cancelRun(runId: string): Promise<{ status: string }> {
  return apiFetch<{ status: string }>(`/runs/${runId}/cancel`, { method: "POST" });
}

/**
 * EventSource can't set an Authorization header, so the SSE endpoint
 * takes the token as a query param instead (see backend/src/api/run.routes.ts).
 * This builds that URL.
 */
export function getRunStreamUrl(runId: string): string {
  const token = getToken() ?? "";
  return `/api/runs/${runId}/stream?token=${encodeURIComponent(token)}`;
}
