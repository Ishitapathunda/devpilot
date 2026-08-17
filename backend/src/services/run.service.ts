import { prisma } from "../database/client.js";
import type { AgentState, Plan } from "@shared/types/index.js";
import { assertTransition } from "../agents/state-machine.js";

export async function createAgentRun(projectId: string, task: string) {
  return prisma.agentRun.create({ data: { projectId, task, state: "CREATED" } });
}

export async function getAgentRun(id: string) {
  return prisma.agentRun.findUnique({
    where: { id },
    include: { toolCalls: true, approvals: true, fileChanges: true },
  });
}

/** Ownership check: is this run under a project owned by userId? */
export async function getOwnedAgentRun(userId: string, runId: string) {
  const run = await getAgentRun(runId);
  if (!run) return null;
  const project = await prisma.project.findFirst({ where: { id: run.projectId, userId } });
  return project ? run : null;
}

export async function listRunsForProject(projectId: string) {
  return prisma.agentRun.findMany({ where: { projectId }, orderBy: { createdAt: "desc" } });
}

/**
 * Validates the transition against the state machine before writing —
 * this is the one place AgentRun.state ever changes, so it's impossible
 * for a caller to bypass validation.
 */
export async function transitionRun(
  runId: string,
  from: AgentState,
  to: AgentState,
  extra: Record<string, unknown> = {},
) {
  assertTransition(from, to);
  return prisma.agentRun.update({
    where: { id: runId },
    data: { state: to, ...extra },
  });
}

export async function savePlan(runId: string, plan: Plan) {
  return prisma.agentRun.update({ where: { id: runId }, data: { plan: plan as object } });
}

export async function savePausedState(runId: string, pausedState: unknown) {
  return prisma.agentRun.update({ where: { id: runId }, data: { pausedState: pausedState as object } });
}

export async function clearPausedState(runId: string) {
  return prisma.agentRun.update({ where: { id: runId }, data: { pausedState: null as any } });
}

export async function incrementRetryCount(runId: string) {
  return prisma.agentRun.update({
    where: { id: runId },
    data: { retryCount: { increment: 1 } },
  });
}

export async function logToolCall(
  runId: string,
  toolName: string,
  input: unknown,
  result: { success: boolean; output?: unknown; error?: string },
  durationMs: number,
) {
  return prisma.toolCallLog.create({
    data: {
      agentRunId: runId,
      toolName,
      input: input as object,
      output: (result.output ?? null) as object | undefined,
      status: result.success ? "SUCCESS" : "FAILED",
      error: result.error,
      durationMs,
    },
  });
}

export async function createApprovalRequest(
  runId: string,
  description: string,
  filesAffected: string[],
) {
  return prisma.approvalRequest.create({
    data: { agentRunId: runId, description, filesAffected: filesAffected as object },
  });
}

export async function respondToApproval(approvalId: string, approved: boolean) {
  return prisma.approvalRequest.update({
    where: { id: approvalId },
    data: { status: approved ? "APPROVED" : "REJECTED", respondedAt: new Date() },
  });
}

export async function getApproval(approvalId: string) {
  return prisma.approvalRequest.findUnique({ where: { id: approvalId } });
}

export async function createFileChange(runId: string, filePath: string, diff: string) {
  return prisma.fileChange.create({ data: { agentRunId: runId, filePath, diff } });
}

export async function markFileChangesApplied(runId: string, filePaths: string[]) {
  return prisma.fileChange.updateMany({
    where: { agentRunId: runId, filePath: { in: filePaths } },
    data: { applied: true },
  });
}
