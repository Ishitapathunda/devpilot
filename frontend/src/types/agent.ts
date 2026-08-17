export type { AgentState, AgentEvent, Plan, PlanStep } from "@shared/types/index";

export interface ToolCallLog {
  id: string;
  agentRunId: string;
  toolName: string;
  input: unknown;
  output: unknown;
  status: "SUCCESS" | "FAILED";
  error: string | null;
  durationMs: number;
  createdAt: string;
}

export interface ApprovalRequest {
  id: string;
  agentRunId: string;
  description: string;
  filesAffected: string[];
  status: "PENDING" | "APPROVED" | "REJECTED";
  respondedAt: string | null;
  createdAt: string;
}

export interface FileChange {
  id: string;
  agentRunId: string;
  filePath: string;
  diff: string;
  applied: boolean;
  createdAt: string;
}

export interface AgentRun {
  id: string;
  projectId: string;
  task: string;
  state: string;
  plan: { steps: { id: string; description: string; status: string }[] } | null;
  retryCount: number;
  lastError: string | null;
  tokenUsage: { inputTokens: number; outputTokens: number } | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  toolCalls: ToolCallLog[];
  approvals: ApprovalRequest[];
  fileChanges: FileChange[];
}

export interface EvaluationMetrics {
  totalRuns: number;
  completedRuns: number;
  failedRuns: number;
  taskSuccessRate: number | null;
  totalToolCalls: number;
  successfulToolCalls: number;
  toolCallSuccessRate: number | null;
  totalTestRuns: number;
  passedTestRuns: number;
  testPassRate: number | null;
  averageRetries: number | null;
  averageExecutionTimeMs: number | null;
  totalInputTokens: number;
  totalOutputTokens: number;
}
