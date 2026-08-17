import { prisma } from "../database/client.js";

export interface ProjectEvaluationMetrics {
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

/**
 * Deliberately computed on demand from existing AgentRun/ToolCallLog
 * rows rather than maintained in a separate EvaluationMetric table kept
 * in sync on every write. For a portfolio-scale project, recomputing
 * from source data on each dashboard load is simpler and can never drift
 * out of sync with the underlying runs — the tradeoff (recomputing on
 * every request) only matters at a scale this project isn't operating at.
 */
export async function computeProjectMetrics(projectId: string): Promise<ProjectEvaluationMetrics> {
  const runs = await prisma.agentRun.findMany({ where: { projectId } });
  const toolCalls = await prisma.toolCallLog.findMany({
    where: { agentRun: { projectId } },
  });

  const totalRuns = runs.length;
  const completedRuns = runs.filter((r) => r.state === "COMPLETED").length;
  const failedRuns = runs.filter((r) => r.state === "FAILED").length;

  const totalToolCalls = toolCalls.length;
  const successfulToolCalls = toolCalls.filter((t) => t.status === "SUCCESS").length;

  const testCalls = toolCalls.filter((t) => t.toolName === "run_tests");
  const passedTestCalls = testCalls.filter((t) => t.status === "SUCCESS");

  const executionTimes = runs
    .filter((r) => r.startedAt && r.completedAt)
    .map((r) => r.completedAt!.getTime() - r.startedAt!.getTime());

  const tokenTotals = runs.reduce(
    (acc, r) => {
      const usage = r.tokenUsage as { inputTokens?: number; outputTokens?: number } | null;
      if (usage) {
        acc.input += usage.inputTokens ?? 0;
        acc.output += usage.outputTokens ?? 0;
      }
      return acc;
    },
    { input: 0, output: 0 },
  );

  return {
    totalRuns,
    completedRuns,
    failedRuns,
    taskSuccessRate: totalRuns > 0 ? completedRuns / totalRuns : null,
    totalToolCalls,
    successfulToolCalls,
    toolCallSuccessRate: totalToolCalls > 0 ? successfulToolCalls / totalToolCalls : null,
    totalTestRuns: testCalls.length,
    passedTestRuns: passedTestCalls.length,
    testPassRate: testCalls.length > 0 ? passedTestCalls.length / testCalls.length : null,
    averageRetries: totalRuns > 0 ? runs.reduce((s, r) => s + r.retryCount, 0) / totalRuns : null,
    averageExecutionTimeMs:
      executionTimes.length > 0
        ? executionTimes.reduce((s, t) => s + t, 0) / executionTimes.length
        : null,
    totalInputTokens: tokenTotals.input,
    totalOutputTokens: tokenTotals.output,
  };
}
