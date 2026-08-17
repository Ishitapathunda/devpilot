import type {
  LLMProvider,
  LLMMessage,
  LLMToolSpec,
  LLMResponse,
  LLMToolCall,
} from "../LLMProvider.js";
import { env } from "../../config/env.js";

const REQUEST_TIMEOUT_MS = 180_000;

interface OllamaMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_calls?: Array<{
    function: {
      name: string;
      arguments: unknown;
    };
  }>;
}

interface OllamaResponse {
  message: OllamaMessage;
  done: boolean;
  prompt_eval_count?: number;
  eval_count?: number;
}

export class OllamaProvider implements LLMProvider {
  private readonly baseUrl: string;
  private readonly model: string;

  constructor() {
    this.baseUrl = env.OLLAMA_BASE_URL.replace(/\/$/, "");
    this.model = env.OLLAMA_MODEL;
  }

  async send(
    messages: LLMMessage[],
    tools: LLMToolSpec[] = [],
  ): Promise<LLMResponse> {
    const ollamaMessages = toOllamaMessages(messages);

    const body: Record<string, unknown> = {
      model: this.model,
      messages: ollamaMessages,
      stream: false,
      think: false,
    };

    if (tools.length > 0) {
      body.tools = tools.map((tool) => ({
        type: "function",
        function: {
          name: tool.name,
          description: tool.description,
          parameters: tool.inputSchema,
        },
      }));
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(
        () => controller.abort(),
        REQUEST_TIMEOUT_MS,
      );

      let response: Response;

      try {
        response = await fetch(`${this.baseUrl}/api/chat`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }

      if (!response.ok) {
        const errorText = await response.text();

        console.error(
          `Ollama API request failed (${response.status}):`,
          errorText,
        );

        return {
          content: "",
          toolCalls: [],
          stopReason: "error",
        };
      }

      const data = (await response.json()) as OllamaResponse;

      return fromOllamaResponse(data);
    } catch (err) {
      console.error("Ollama API request failed:", err);

      return {
        content: "",
        toolCalls: [],
        stopReason: "error",
      };
    }
  }
}

// ------------------------------------------------------------
// DevPilot messages -> Ollama messages
// ------------------------------------------------------------

function toOllamaMessages(messages: LLMMessage[]): OllamaMessage[] {
  const result: OllamaMessage[] = [];

  for (const message of messages) {
    if (message.role === "tool_result") {
      result.push({
        role: "tool",
        content: message.content,
      });

      continue;
    }

    result.push({
      role: message.role,
      content: message.content,
    });
  }

  return result;
}

// ------------------------------------------------------------
// Ollama response -> DevPilot response
// ------------------------------------------------------------

function fromOllamaResponse(response: OllamaResponse): LLMResponse {
  const toolCalls: LLMToolCall[] = [];

  if (response.message.tool_calls) {
    for (const call of response.message.tool_calls) {
      toolCalls.push({
        id: crypto.randomUUID(),
        name: call.function.name,
        input: call.function.arguments,
      });
    }
  }

  let stopReason: LLMResponse["stopReason"] = "end_turn";

  if (toolCalls.length > 0) {
    stopReason = "tool_use";
  }

  return {
    content: response.message.content ?? "",
    toolCalls,
    stopReason,
    usage: {
      inputTokens: response.prompt_eval_count ?? 0,
      outputTokens: response.eval_count ?? 0,
    },
  };
}