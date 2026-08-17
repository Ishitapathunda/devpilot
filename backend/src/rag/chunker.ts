const CHUNK_SIZE = 800; // characters, not tokens — simple and predictable for a portfolio-scale RAG pipeline
const CHUNK_OVERLAP = 100;

/**
 * Why fixed-size character chunking instead of something smarter
 * (sentence-boundary-aware, token-counted)? It's the simplest thing that
 * demonstrates the actual point of chunking — keeping each piece small
 * enough to embed meaningfully and small enough that a handful of them
 * fit in an LLM context window — without pulling in a tokenizer
 * dependency. The overlap means a sentence that straddles a chunk
 * boundary still appears intact in at least one chunk.
 */
export function chunkText(text: string): string[] {
  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    const end = Math.min(start + CHUNK_SIZE, text.length);
    chunks.push(text.slice(start, end));
    if (end >= text.length) break;
    start = end - CHUNK_OVERLAP;
  }

  return chunks.filter((c) => c.trim().length > 0);
}
