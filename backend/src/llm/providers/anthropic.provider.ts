import Anthropic from "@anthropic-ai/sdk";
import type {
  LLMProvider,
  LLMMessage,
  LLMToolSpec,
  LLMResponse,
  LLMToolCall,
  LLMStopReason,
} from "../LLMProvider.js";
import { env } from "../../config/env.js";

const SYSTEM_PROMPT = `You are DevPilot, an AI software engineering assistant embedded in a
developer's project. You can inspect the project's files using the tools provided to you.
Always use tools to look at actual code before answering questions about it — never guess
at file contents. Be concise and technical in your responses.`;

const MAX_TOKENS = 2048;
const REQUEST_TIMEOUT_MS = 30_000;

export class AnthropicProvider implements LLMProvider {
  private client: Anthropic;

  constructor() {
    this.client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: REQUEST_TIMEOUT_MS });
  }

  async send(messages: LLMMessage[], tools: LLMToolSpec[] = []): Promise<LLMResponse> {
    const anthropicMessages = toAnthropicMessages(messages);
    const anthropicTools = tools.map((t) => ({
      name: t.name,
      description: t.description,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      input_schema: t.inputSchema as any,
    }));

    try {
      const response = await this.client.messages.create({
        model: env.ANTHROPIC_MODEL,
        max_tokens: MAX_TOKENS,
        system: SYSTEM_PROMPT,
        messages: anthropicMessages,
        ...(anthropicTools.length > 0 ? { tools: anthropicTools } : {}),
      });

      return fromAnthropicResponse(response);
    } catch (err) {
      // Network failures, rate limits, and API errors all land here.
      // Surfacing them as a normal LLMResponse (rather than throwing) lets
      // the chat service decide how to handle it — retry logic in later
      // phases hooks in right here.
      console.error("Anthropic API request failed:", err);
      return { content: "", toolCalls: [], stopReason: "error" };
    }
  }
}

// --- Translation helpers: our vocabulary <-> Anthropic's wire format ---

function toAnthropicMessages(messages: LLMMessage[]): Anthropic.MessageParam[] {
  const result: Anthropic.MessageParam[] = [];

  for (const msg of messages) {
    if (msg.role === "tool_result") {
      result.push({
        role: "user",
        content: [{ type: "tool_result", tool_use_id: msg.toolCallId, content: msg.content }],
      });
      continue;
    }

    if (msg.role === "assistant" && msg.toolCalls && msg.toolCalls.length > 0) {
      const blocks: Anthropic.ContentBlock[] = [];
      if (msg.content) {
        blocks.push({ type: "text", text: msg.content });
      }
      for (const call of msg.toolCalls) {
        blocks.push({
          type: "tool_use",
          id: call.id,
          name: call.name,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          input: call.input as any,
        });
      }
      result.push({ role: "assistant", content: blocks });
      continue;
    }

    result.push({ role: msg.role, content: msg.content });
  }

  return result;
}

function fromAnthropicResponse(response: Anthropic.Message): LLMResponse {
  let content = "";
  const toolCalls: LLMToolCall[] = [];

  for (const block of response.content) {
    if (block.type === "text") {
      content += block.text;
    } else if (block.type === "tool_use") {
      toolCalls.push({ id: block.id, name: block.name, input: block.input });
    }
  }

  return { content, toolCalls, stopReason: mapStopReason(response.stop_reason), usage: {
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
  } };
}

function mapStopReason(reason: Anthropic.Message["stop_reason"]): LLMStopReason {
  if (reason === "tool_use") return "tool_use";
  if (reason === "max_tokens") return "max_tokens";
  if (reason === "end_turn" || reason === "stop_sequence") return "end_turn";
  return "error";
}
