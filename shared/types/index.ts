// Shared types so the frontend and backend never drift apart on wire
// formats — one definition of "what an agent event looks like," imported
// on both sides.

export type AgentState =
  | "CREATED"
  | "PLANNING"
  | "WAITING_FOR_APPROVAL"
  | "EXECUTING"
  | "TESTING"
  | "FAILED"
  | "RETRYING"
  | "COMPLETED"
  | "CANCELLED";

export interface PlanStep {
  id: string;
  description: string;
  status: "pending" | "in_progress" | "done" | "failed";
}

export interface Plan {
  steps: PlanStep[];
}

export interface ToolCallEventData {
  toolName: string;
  input: unknown;
  output?: unknown;
  error?: string;
  durationMs?: number;
}

export interface ApprovalRequiredEventData {
  approvalId: string;
  description: string;
  filesAffected: string[];
}

/**
 * The full set of events the backend can publish for a run, and the
 * frontend can subscribe to over SSE. Discriminated by `type` so the
 * frontend can switch on it exhaustively.
 */
export type AgentEvent =
  | { type: "agent.started"; runId: string; task: string }
  | { type: "agent.planning"; runId: string }
  | { type: "agent.plan_ready"; runId: string; plan: Plan }
  | { type: "tool.started"; runId: string; data: ToolCallEventData }
  | { type: "tool.completed"; runId: string; data: ToolCallEventData }
  | { type: "tool.failed"; runId: string; data: ToolCallEventData }
  | { type: "file.modified"; runId: string; filePath: string; diff: string }
  | { type: "tests.started"; runId: string }
  | { type: "tests.completed"; runId: string; passed: boolean; output: string }
  | { type: "agent.retrying"; runId: string; attempt: number; reason: string }
  | { type: "approval.required"; runId: string; data: ApprovalRequiredEventData }
  | { type: "agent.state_changed"; runId: string; state: AgentState }
  | { type: "agent.completed"; runId: string; summary: string }
  | { type: "agent.failed"; runId: string; error: string }
  | { type: "agent.cancelled"; runId: string };
