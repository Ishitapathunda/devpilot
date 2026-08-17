import { prisma } from "../database/client.js";
import { getLLMProvider } from "../llm/index.js";
import type { LLMMessage } from "../llm/LLMProvider.js";
import { getToolSpecs, executeTool } from "../tools/registry.js";
import { getWorkspacePath } from "./workspace.service.js";
import { AppError } from "../utils/AppError.js";
import { retrieveRelevantChunks } from "../rag/retrieve.service.js";
import { env } from "../config/env.js";

// Hard ceiling on LLM<->tool round trips within a single chat turn. This
// is the Phase-4 stand-in for the full "maximum iterations" limit Phase 5's
// agent loop will enforce with proper state tracking — the same idea
// (never let the model loop forever), simpler mechanism for now.
const MAX_TOOL_ITERATIONS = 5;

export interface ToolCallTrace {
  name: string;
  input: unknown;
  success: boolean;
  output?: unknown;
  error?: string;
}

export interface ChatTurnResult {
  content: string;
  toolCalls: ToolCallTrace[];
}

export async function getChatHistory(projectId: string) {
  return prisma.chatMessage.findMany({
    where: { projectId },
    orderBy: { createdAt: "asc" },
  });
}

export async function runChatTurn(projectId: string, userMessage: string): Promise<ChatTurnResult> {
  // Persist the user's message immediately, before calling the LLM — if
  // the LLM call fails, the user still sees their message wasn't lost.
  await prisma.chatMessage.create({
    data: { projectId, role: "user", content: userMessage },
  });

  const priorMessages = await getChatHistory(projectId);
  const workingMessages: LLMMessage[] = priorMessages.map((m) => ({
    role: m.role as "user" | "assistant",
    content: m.content,
  }));

  // RAG augmentation: if the project has ingested documents (Phase 11)
  // and Voyage is configured, retrieve relevant chunks and prepend them
  // to *just the outgoing request* — not persisted to chat history, so
  // the stored conversation stays clean and re-runs re-retrieve fresh
  // context rather than baking stale context in permanently.
  if (env.VOYAGE_API_KEY) {
    try {
      const chunks = await retrieveRelevantChunks(projectId, userMessage, 3);
      if (chunks.length > 0) {
        const contextBlock = chunks
          .map((c) => `[${c.sourceName}]\n${c.content}`)
          .join("\n\n---\n\n");
        const lastMessage = workingMessages[workingMessages.length - 1]!;
        lastMessage.content =
          `Relevant project documentation:\n\n${contextBlock}\n\n---\n\n` +
          `User question: ${lastMessage.content}`;
      }
    } catch (err) {
      // RAG is additive — a retrieval failure should degrade to a normal
      // chat turn, not break the conversation.
      console.error("RAG retrieval failed, continuing without it:", err);
    }
  }

  const provider = getLLMProvider();
  const toolSpecs = getToolSpecs();
  const workspaceRoot = getWorkspacePath(projectId);

  const trace: ToolCallTrace[] = [];

  for (let iteration = 0; iteration < MAX_TOOL_ITERATIONS; iteration++) {
    const response = await provider.send(workingMessages, toolSpecs);

    if (response.stopReason === "error") {
      throw new AppError(502, "The AI provider request failed. Please try again.");
    }

    if (response.stopReason !== "tool_use" || response.toolCalls.length === 0) {
      // Model is done — persist and return the final assistant turn.
      await prisma.chatMessage.create({
        data: {
          projectId,
          role: "assistant",
          content: response.content,
          toolCalls: trace.length > 0 ? (trace as unknown as object) : undefined,
        },
      });
      return { content: response.content, toolCalls: trace };
    }

    // Model wants to use one or more tools. Record its request in the
    // working history exactly as the provider needs it (see
    // AnthropicProvider.toAnthropicMessages for why toolCalls travel
    // alongside the assistant message).
    workingMessages.push({
      role: "assistant",
      content: response.content,
      toolCalls: response.toolCalls,
    });

    for (const call of response.toolCalls) {
      const result = await executeTool(call.name, call.input, { workspaceRoot });

      trace.push({
        name: call.name,
        input: call.input,
        success: result.success,
        output: result.output,
        error: result.error,
      });

      workingMessages.push({
        role: "tool_result",
        toolCallId: call.id,
        content: JSON.stringify(result.success ? result.output : { error: result.error }),
      });
    }
  }

  // Exceeded MAX_TOOL_ITERATIONS without the model settling on a final
  // answer. Surface this as a real (if unusual) assistant turn rather than
  // a 500 — the user should see what was attempted, not a generic error.
  const fallback =
    "I wasn't able to finish within the tool-call limit for this turn. " +
    "Try narrowing your request, or ask again.";
  await prisma.chatMessage.create({
    data: {
      projectId,
      role: "assistant",
      content: fallback,
      toolCalls: trace as unknown as object,
    },
  });
  return { content: fallback, toolCalls: trace };
}
