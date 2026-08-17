import { prisma } from "../database/client.js";
import { VoyageEmbeddingProvider } from "../llm/embeddings/voyage.provider.js";

const embeddingProvider = new VoyageEmbeddingProvider();

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    normA += a[i]! * a[i]!;
    normB += b[i]! * b[i]!;
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB) || 1);
}

export interface RetrievedChunk {
  sourceName: string;
  content: string;
  score: number;
}

/**
 * Computes similarity against EVERY stored chunk for the project, in
 * application code, rather than using a database-side vector index. This
 * is O(n) per query — fine at the scale of a single project's docs
 * (dozens to low hundreds of chunks), and honest about not needing
 * pgvector for a portfolio project. Documented as a known scaling
 * limit in docs/ARCHITECTURE.md — the fix at real scale is a proper
 * vector index (pgvector, or a dedicated vector DB), not a different
 * algorithm.
 */
export async function retrieveRelevantChunks(
  projectId: string,
  query: string,
  topK = 3,
): Promise<RetrievedChunk[]> {
  const chunks = await prisma.documentChunk.findMany({ where: { projectId } });
  if (chunks.length === 0) return [];

  const [queryEmbedding] = await embeddingProvider.embed([query]);
  if (!queryEmbedding) return [];

  const scored = chunks.map((chunk) => ({
    sourceName: chunk.sourceName,
    content: chunk.content,
    score: cosineSimilarity(queryEmbedding, chunk.embedding as unknown as number[]),
  }));

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}
