/**
 * A separate interface from LLMProvider because embeddings and chat
 * completions are genuinely different capabilities — Anthropic itself
 * doesn't serve an embeddings endpoint and recommends Voyage AI instead,
 * so DevPilot's RAG pipeline talks to a different vendor than its chat
 * does. Keeping this as its own small interface means that's an
 * implementation detail, not something baked into chat/agent code.
 */
export interface EmbeddingProvider {
  embed(texts: string[]): Promise<number[][]>;
}

export class EmbeddingNotConfiguredError extends Error {
  constructor() {
    super("VOYAGE_API_KEY is not set — RAG features are disabled until it is configured.");
  }
}
