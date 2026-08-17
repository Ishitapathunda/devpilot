import { apiFetch } from "./client";

export interface ToolCallTrace {
  name: string;
  input: unknown;
  success: boolean;
  output?: unknown;
  error?: string;
}

export interface ChatMessage {
  id: string;
  projectId: string;
  role: "user" | "assistant";
  content: string;
  toolCalls: ToolCallTrace[] | null;
  createdAt: string;
}

export function fetchChatHistory(projectId: string): Promise<{ messages: ChatMessage[] }> {
  return apiFetch<{ messages: ChatMessage[] }>(`/projects/${projectId}/chat`);
}

export interface ChatTurnResult {
  content: string;
  toolCalls: ToolCallTrace[];
}

export function sendChatMessage(projectId: string, content: string): Promise<ChatTurnResult> {
  return apiFetch<ChatTurnResult>(`/projects/${projectId}/chat`, {
    method: "POST",
    body: JSON.stringify({ content }),
  });
}
