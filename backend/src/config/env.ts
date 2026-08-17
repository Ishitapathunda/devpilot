import "dotenv/config";
import { z } from "zod";

/**
 * Why validate env vars with zod instead of just reading process.env directly?
 *
 * Without this, a missing DATABASE_URL or other variable doesn't fail until
 * the first query/request that needs it. Validating once at startup means
 * the app either boots with a fully typed, guaranteed-valid config object,
 * or fails immediately with a clear message.
 */

const envSchema = z.object({
  // ─── Server ─────────────────────────────────────────────────────────────

  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  PORT: z
    .coerce
    .number()
    .int()
    .positive()
    .default(4000),

  // ─── Database ──────────────────────────────────────────────────────────

  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL is required"),

  // ─── Redis ──────────────────────────────────────────────────────────────

  REDIS_URL: z
    .string()
    .min(1)
    .default("redis://localhost:6379"),

  // ─── Authentication ────────────────────────────────────────────────────

  JWT_SECRET: z
    .string()
    .min(16, "JWT_SECRET must be at least 16 characters"),

  JWT_EXPIRES_IN: z
    .string()
    .default("7d"),

  // ─── LLM Provider ──────────────────────────────────────────────────────
  //
  // Supported providers:
  //   anthropic → hosted Claude API
  //   ollama    → local Ollama model
  //
  // This allows the rest of DevPilot to depend only on LLMProvider
  // rather than knowing which provider is being used.

  LLM_PROVIDER: z
    .enum(["anthropic", "ollama"])
    .default("ollama"),

  // ─── Anthropic ─────────────────────────────────────────────────────────

  // Optional because Anthropic is not required when using Ollama.
  ANTHROPIC_API_KEY: z
    .string()
    .optional(),

  ANTHROPIC_MODEL: z
    .string()
    .min(1)
    .default("claude-sonnet-4-6"),

  // ─── Ollama ────────────────────────────────────────────────────────────

  OLLAMA_BASE_URL: z
    .string()
    .url()
    .default("http://localhost:11434"),

  OLLAMA_MODEL: z
    .string()
    .min(1)
    .default("qwen3:8b"),

  // ─── RAG / Embeddings ──────────────────────────────────────────────────

  // Optional because RAG should degrade gracefully when no embedding
  // provider is configured.
  VOYAGE_API_KEY: z
    .string()
    .optional(),

  VOYAGE_MODEL: z
    .string()
    .min(1)
    .default("voyage-3"),

  // ─── Agent ─────────────────────────────────────────────────────────────

  AGENT_MAX_ITERATIONS: z
    .coerce
    .number()
    .int()
    .positive()
    .default(15),

  AGENT_MAX_RETRIES: z
    .coerce
    .number()
    .int()
    .min(0)
    .default(2),

  AGENT_STEP_TIMEOUT_MS: z
    .coerce
    .number()
    .int()
    .positive()
    .default(60_000),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment variables:");
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;