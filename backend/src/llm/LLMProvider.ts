/**
 * Why an interface at all, instead of calling the Anthropic SDK directly
 * from chat.service.ts? Two reasons:
 *
 * 1. It's genuinely useful for this project — swapping in a second
 *    provider later (OpenAI, a local model) means writing one new file
 *    that implements this interface. Nothing in chat.service.ts or the
 *    future agent loop changes.
 * 2. It's testable — chat.service.ts can be unit tested against a fake
 *    LLMProvider that returns canned responses, without hitting a real
 *    API or spending tokens.
 *
 * The shapes below (LLMMessage, LLMToolCall, etc.) are DevPilot's own
 * vocabulary, not Anthropic's wire format. The Anthropic provider's job
 * is translating between the two — that translation is where
 * provider-specific quirks get absorbed, instead of leaking into the
 * rest of the app.
 */

export type LLMRole = "user" | "assistant";

export interface LLMToolCall {
  id: string;
  name: string;
  input: unknown;
}

export interface LLMToolResultMessage {
  role: "tool_result";
  toolCallId: string;
  content: string; // stringified tool output or error, fed back to the model
}

export interface LLMTextMessage {
  role: LLMRole;
  content: string;
  // Present when this is an assistant message that requested tool calls —
  // needed so a later turn can reconstruct the full conversation history
  // (Anthropic's API requires the assistant's tool_use blocks to appear
  // before the corresponding tool_result blocks).
  toolCalls?: LLMToolCall[];
}

export type LLMMessage = LLMTextMessage | LLMToolResultMessage;

export interface LLMToolSpec {
  name: string;
  description: string;
  inputSchema: object; // JSON Schema
}

export type LLMStopReason = "end_turn" | "tool_use" | "max_tokens" | "error";

export interface LLMResponse {
  content: string;
  toolCalls: LLMToolCall[];
  stopReason: LLMStopReason;
  usage?: { inputTokens: number; outputTokens: number };
}

export interface LLMProvider {
  send(messages: LLMMessage[], tools?: LLMToolSpec[]): Promise<LLMResponse>;
}
