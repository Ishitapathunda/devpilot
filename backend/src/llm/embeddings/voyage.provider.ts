import { env } from "../../config/env.js";
import type { EmbeddingProvider } from "./EmbeddingProvider.js";
import { EmbeddingNotConfiguredError } from "./EmbeddingProvider.js";

const VOYAGE_ENDPOINT = "https://api.voyageai.com/v1/embeddings";

export class VoyageEmbeddingProvider implements EmbeddingProvider {
  async embed(texts: string[]): Promise<number[][]> {
    if (!env.VOYAGE_API_KEY) {
      throw new EmbeddingNotConfiguredError();
    }

    const response = await fetch(VOYAGE_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.VOYAGE_API_KEY}`,
      },
      body: JSON.stringify({ input: texts, model: env.VOYAGE_MODEL }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error(`Voyage embeddings request failed (${response.status}): ${body}`);
    }

    const data = (await response.json()) as { data: { embedding: number[] }[] };
    return data.data.map((d) => d.embedding);
  }
}
