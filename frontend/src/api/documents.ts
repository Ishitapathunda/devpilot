import { apiFetch } from "./client";
import type { EvaluationMetrics } from "../types/agent";

export function listDocumentSources(projectId: string): Promise<{ sources: string[] }> {
  return apiFetch<{ sources: string[] }>(`/projects/${projectId}/documents`);
}

export function ingestDocument(
  projectId: string,
  sourceName: string,
  content: string,
): Promise<{ chunksCreated: number }> {
  return apiFetch<{ chunksCreated: number }>(`/projects/${projectId}/documents`, {
    method: "POST",
    body: JSON.stringify({ sourceName, content }),
  });
}

export function getEvaluationMetrics(projectId: string): Promise<{ metrics: EvaluationMetrics }> {
  return apiFetch<{ metrics: EvaluationMetrics }>(`/projects/${projectId}/evaluation`);
}
