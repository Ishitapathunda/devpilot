import type {
  LLMProvider,
  LLMMessage,
  LLMResponse,
  LLMToolCall,
  LLMToolSpec,
} from "./LLMProvider.js";

import { AnthropicProvider } from "./providers/anthropic.provider.js";
import { OllamaProvider } from "./providers/ollama.provider.js";
import { env } from "../config/env.js";

let instance: LLMProvider | null = null;

/**
 * Returns the configured LLM provider.
 *
 * Supported providers:
 * - ollama     → local Ollama model
 * - anthropic  → Anthropic API
 *
 * The rest of the application only depends on the
 * LLMProvider interface, so switching providers does
 * not require changing the agent or chat service.
 */
export function getLLMProvider(): LLMProvider {
  if (!instance) {
    if (env.LLM_PROVIDER === "ollama") {
      instance = new OllamaProvider();
    } else {
      instance = new AnthropicProvider();
    }
  }

  return instance;
}

// Re-export the shared LLM types so other parts of the
// application can import them from the llm module.
export type {
  LLMProvider,
  LLMMessage,
  LLMResponse,
  LLMToolCall,
  LLMToolSpec,
} from "./LLMProvider.js";