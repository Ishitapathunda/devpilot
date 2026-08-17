import fs from "node:fs/promises";
import { env } from "../config/env.js";
import { getLLMProvider } from "../llm/index.js";
import type { LLMMessage, LLMToolCall } from "../llm/LLMProvider.js";
import { getToolSpecs, executeTool } from "../tools/registry.js";
import { resolveSafePath } from "../tools/path-guard.js";
import { getWorkspacePath } from "../services/workspace.service.js";
import { createPlan } from "./planner.js";
import { computeDiff } from "./diff.js";
import { withRetry } from "../utils/retry.js";
import { withTimeout } from "../utils/withTimeout.js";
import { redact } from "../utils/redact.js";
import { isTerminal } from "./state-machine.js";
import { publishEvent } from "../events/publisher.js";
import type { AgentState } from "@shared/types/index.js";
import * as runService from "../services/run.service.js";

interface PendingWrite {
  toolCallId: string;
  filePath: string;
  newContent: string;
  diff: string;
}

interface PausedState {
  workingMessages: LLMMessage[];
  pendingWrites: PendingWrite[];
  approvalId: string;
  iteration: number;
  tokenUsage: { inputTokens: number; outputTokens: number };
}

/** Entry point: called right after an AgentRun is created (CREATED state). */
export async function executeAgentRun(runId: string): Promise<void> {
  const run = await runService.getAgentRun(runId);
  if (!run) return;

  const workspaceRoot = getWorkspacePath(run.projectId);

  await publishEvent(runId, { type: "agent.started", runId, task: run.task });
  await runService.transitionRun(runId, run.state as AgentState, "PLANNING");
  await publishEvent(runId, { type: "agent.state_changed", runId, state: "PLANNING" });
  await publishEvent(runId, { type: "agent.planning", runId });

  let contextSummary = "";
  try {
    const structure = await executeTool("get_project_structure", {}, { workspaceRoot });
    contextSummary = JSON.stringify(structure.output).slice(0, 2000);
  } catch {
    contextSummary = "(unable to read project structure)";
  }

  let plan;
  try {
    plan = await withTimeout(
      createPlan(run.task, contextSummary),
      env.AGENT_STEP_TIMEOUT_MS,
      "planning",
    );
  } catch (err) {
    await failRun(runId, `Planning failed: ${err instanceof Error ? err.message : "unknown error"}`);
    return;
  }

  await runService.savePlan(runId, plan);
  await publishEvent(runId, { type: "agent.plan_ready", runId, plan });

  await runService.transitionRun(runId, "PLANNING", "EXECUTING", { startedAt: new Date() });
  await publishEvent(runId, { type: "agent.state_changed", runId, state: "EXECUTING" });

  const workingMessages: LLMMessage[] = [
    {
      role: "user",
      content:
        `Task: ${run.task}\n\n` +
        `Plan:\n${plan.steps.map((s, i) => `${i + 1}. ${s.description}`).join("\n")}\n\n` +
        `Work through this plan using the available tools. Inspect files before changing ` +
        `them. When you believe the task is complete, reply with a final summary and no ` +
        `further tool calls.`,
    },
  ];

  await runLoop(runId, workspaceRoot, workingMessages, 0, { inputTokens: 0, outputTokens: 0 });
}

/**
 * Resumes a run that was paused at WAITING_FOR_APPROVAL. Applies (or
 * discards) the pending writes, feeds the outcome back to the model as a
 * tool result, then re-enters the same loop this function itself started.
 */
export async function resumeAfterApproval(
  runId: string,
  approvalId: string,
  approved: boolean,
): Promise<void> {
  const run = await runService.getAgentRun(runId);
  if (!run || run.state !== "WAITING_FOR_APPROVAL" || !run.pausedState) {
    throw new Error("Run is not currently awaiting approval");
  }

  const paused = run.pausedState as unknown as PausedState;
  if (paused.approvalId !== approvalId) {
    throw new Error("Approval ID does not match this run's pending approval");
  }

  await runService.respondToApproval(approvalId, approved);
  const workspaceRoot = getWorkspacePath(run.projectId);
  const appliedPaths: string[] = [];

  for (const write of paused.pendingWrites) {
    if (approved) {
      const result = await executeTool(
        "write_file",
        { path: write.filePath, content: write.newContent },
        { workspaceRoot },
      );
      await runService.logToolCall(runId, "write_file", { path: write.filePath }, result, 0);
      if (result.success) appliedPaths.push(write.filePath);

      paused.workingMessages.push({
        role: "tool_result",
        toolCallId: write.toolCallId,
        content: JSON.stringify(
          result.success ? { applied: true } : { error: result.error ?? "write failed" },
        ),
      });
    } else {
      paused.workingMessages.push({
        role: "tool_result",
        toolCallId: write.toolCallId,
        content: JSON.stringify({ error: "The user rejected this change." }),
      });
    }
  }

  if (appliedPaths.length > 0) {
    await runService.markFileChangesApplied(runId, appliedPaths);
  }

  await runService.clearPausedState(runId);
  await runService.transitionRun(runId, "WAITING_FOR_APPROVAL", "EXECUTING");
  await publishEvent(runId, { type: "agent.state_changed", runId, state: "EXECUTING" });

  await runLoop(
    runId,
    workspaceRoot,
    paused.workingMessages,
    paused.iteration + 1,
    paused.tokenUsage,
  );
}

export async function cancelRun(runId: string): Promise<void> {
  const run = await runService.getAgentRun(runId);
  if (!run || isTerminal(run.state as AgentState)) return;
  await runService.transitionRun(runId, run.state as AgentState, "CANCELLED", {
    completedAt: new Date(),
  });
  await publishEvent(runId, { type: "agent.state_changed", runId, state: "CANCELLED" });
  await publishEvent(runId, { type: "agent.cancelled", runId });
}

// --- Internal loop ---

async function runLoop(
  runId: string,
  workspaceRoot: string,
  workingMessages: LLMMessage[],
  startIteration: number,
  tokenUsage: { inputTokens: number; outputTokens: number },
): Promise<void> {
  const provider = getLLMProvider();
  const toolSpecs = getToolSpecs();

  for (let iteration = startIteration; iteration < env.AGENT_MAX_ITERATIONS; iteration++) {
    // Bail out early if someone cancelled the run mid-loop (checked once
    // per iteration — cheap, and bounds how long cancellation takes to
    // actually stop work).
    const current = await runService.getAgentRun(runId);
    if (!current || current.state === "CANCELLED") return;

    let response;
    try {
      response = await withRetry(
        async () => {
          const r = await withTimeout(
            provider.send(workingMessages, toolSpecs),
            env.AGENT_STEP_TIMEOUT_MS,
            "llm_call",
          );
          if (r.stopReason === "error") {
            throw new Error("LLM provider returned an error");
          }
          return r;
        },
        {
          maxAttempts: env.AGENT_MAX_RETRIES + 1,
          isRetryable: () => true, // network/5xx/timeout are the only errors that reach here as throws
        },
      );
    } catch (err) {
      await failRun(
        runId,
        `LLM request failed after ${env.AGENT_MAX_RETRIES} retries: ${
          err instanceof Error ? err.message : "unknown error"
        }`,
      );
      return;
    }

    if (response.usage) {
      tokenUsage.inputTokens += response.usage.inputTokens;
      tokenUsage.outputTokens += response.usage.outputTokens;
    }

    if (response.stopReason !== "tool_use" || response.toolCalls.length === 0) {
      await completeRun(runId, response.content, tokenUsage);
      return;
    }

    workingMessages.push({
      role: "assistant",
      content: response.content,
      toolCalls: response.toolCalls,
    });

    const pendingWrites: PendingWrite[] = [];

    for (const call of response.toolCalls) {
      if (call.name === "write_file") {
        const preview = await previewWrite(workspaceRoot, call);
        pendingWrites.push(preview);
        continue; // executed only after approval — see below
      }

      await runToolCall(runId, workspaceRoot, call, workingMessages);
    }

    if (pendingWrites.length > 0) {
      await pauseForApproval(runId, workingMessages, pendingWrites, iteration + 1, tokenUsage);
      return;
    }
  }

  await failRun(runId, `Exceeded maximum agent iterations (${env.AGENT_MAX_ITERATIONS})`);
}

async function previewWrite(workspaceRoot: string, call: LLMToolCall): Promise<PendingWrite> {
  const input = call.input as { path: string; content: string };
  let oldContent = "";
  try {
    const absolutePath = resolveSafePath(workspaceRoot, input.path);
    oldContent = await fs.readFile(absolutePath, "utf-8");
  } catch {
    oldContent = ""; // new file
  }
  return {
    toolCallId: call.id,
    filePath: input.path,
    newContent: input.content,
    diff: computeDiff(input.path, oldContent, input.content),
  };
}

async function runToolCall(
  runId: string,
  workspaceRoot: string,
  call: LLMToolCall,
  workingMessages: LLMMessage[],
): Promise<void> {
  await publishEvent(runId, {
    type: "tool.started",
    runId,
    data: { toolName: call.name, input: redact(call.input) },
  });

  const isTestRun = call.name === "run_tests";
  if (isTestRun) {
    await publishEvent(runId, { type: "tests.started", runId });
  }

  const start = Date.now();
  const result = await withTimeout(
    executeTool(call.name, call.input, { workspaceRoot }),
    env.AGENT_STEP_TIMEOUT_MS,
    `tool:${call.name}`,
  ).catch((err) => ({
    success: false as const,
    output: undefined,
    error: err instanceof Error ? err.message : "timed out",
  }));
  const durationMs = Date.now() - start;

  await runService.logToolCall(runId, call.name, call.input, result, durationMs);

  await publishEvent(runId, {
    type: result.success ? "tool.completed" : "tool.failed",
    runId,
    data: {
      toolName: call.name,
      input: redact(call.input),
      output: redact(result.output),
      error: result.error,
      durationMs,
    },
  });

  if (isTestRun) {
    await publishEvent(runId, {
      type: "tests.completed",
      runId,
      passed: result.success,
      output: JSON.stringify(result.output ?? result.error ?? ""),
    });
  }

  workingMessages.push({
    role: "tool_result",
    toolCallId: call.id,
    content: JSON.stringify(result.success ? result.output : { error: result.error }),
  });
}

async function pauseForApproval(
  runId: string,
  workingMessages: LLMMessage[],
  pendingWrites: PendingWrite[],
  nextIteration: number,
  tokenUsage: { inputTokens: number; outputTokens: number },
): Promise<void> {
  for (const write of pendingWrites) {
    await runService.createFileChange(runId, write.filePath, write.diff);
    await publishEvent(runId, {
      type: "file.modified",
      runId,
      filePath: write.filePath,
      diff: write.diff,
    });
  }

  const description = `Apply ${pendingWrites.length} file change${pendingWrites.length > 1 ? "s" : ""}`;
  const filePaths = pendingWrites.map((w) => w.filePath);
  const approval = await runService.createApprovalRequest(runId, description, filePaths);

  const pausedState: PausedState = {
    workingMessages,
    pendingWrites,
    approvalId: approval.id,
    iteration: nextIteration,
    tokenUsage,
  };
  await runService.savePausedState(runId, pausedState as unknown as object);

  await runService.transitionRun(runId, "EXECUTING", "WAITING_FOR_APPROVAL");
  await publishEvent(runId, { type: "agent.state_changed", runId, state: "WAITING_FOR_APPROVAL" });
  await publishEvent(runId, {
    type: "approval.required",
    runId,
    data: { approvalId: approval.id, description, filesAffected: filePaths },
  });
}

async function completeRun(
  runId: string,
  summary: string,
  tokenUsage: { inputTokens: number; outputTokens: number },
): Promise<void> {
  const run = await runService.getAgentRun(runId);
  if (!run || isTerminal(run.state as AgentState)) return;

  await runService.transitionRun(runId, run.state as AgentState, "COMPLETED", {
    completedAt: new Date(),
    tokenUsage: tokenUsage as object,
  });
  await publishEvent(runId, { type: "agent.state_changed", runId, state: "COMPLETED" });
  await publishEvent(runId, { type: "agent.completed", runId, summary });
}

async function failRun(runId: string, message: string): Promise<void> {
  const run = await runService.getAgentRun(runId);
  if (!run || isTerminal(run.state as AgentState)) return;

  await runService.transitionRun(runId, run.state as AgentState, "FAILED", {
    lastError: message,
    completedAt: new Date(),
  });
  await publishEvent(runId, { type: "agent.state_changed", runId, state: "FAILED" });
  await publishEvent(runId, { type: "agent.failed", runId, error: message });
}
