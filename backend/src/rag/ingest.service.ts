import { prisma } from "../database/client.js";
import { chunkText } from "./chunker.js";
import { VoyageEmbeddingProvider } from "../llm/embeddings/voyage.provider.js";

const embeddingProvider = new VoyageEmbeddingProvider();

export async function ingestDocument(
  projectId: string,
  sourceName: string,
  content: string,
): Promise<{ chunksCreated: number }> {
  const chunks = chunkText(content);
  if (chunks.length === 0) return { chunksCreated: 0 };

  const embeddings = await embeddingProvider.embed(chunks);

  // Replace any prior chunks from the same source — re-ingesting a
  // document (e.g. an updated README) shouldn't leave stale duplicates
  // behind that would keep surfacing in retrieval.
  await prisma.documentChunk.deleteMany({ where: { projectId, sourceName } });

  await prisma.documentChunk.createMany({
    data: chunks.map((content, i) => ({
      projectId,
      sourceName,
      content,
      embedding: embeddings[i] as unknown as object,
      chunkIndex: i,
    })),
  });

  return { chunksCreated: chunks.length };
}

export async function listDocumentSources(projectId: string) {
  const chunks = await prisma.documentChunk.findMany({
    where: { projectId },
    select: { sourceName: true },
    distinct: ["sourceName"],
  });
  return chunks.map((c) => c.sourceName);
}
