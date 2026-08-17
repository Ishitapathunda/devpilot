import type { ZodSchema } from "zod";

export interface ToolContext {
  workspaceRoot: string;
}

export interface ToolResult {
  success: boolean;
  output?: unknown;
  error?: string;
}

/**
 * Every tool declares its own zod input schema. This schema does double
 * duty: (1) it validates the LLM's tool call input before we ever touch
 * the filesystem — an LLM can and does occasionally produce malformed
 * arguments — and (2) it's converted to JSON Schema (see registry.ts) to
 * describe the tool to the LLM in the first place. One definition, two
 * uses, impossible for them to drift apart.
 */
export interface ToolDefinition<TInput = unknown> {
  name: string;
  description: string;
  inputSchema: ZodSchema<TInput>;
  execute(input: TInput, ctx: ToolContext): Promise<ToolResult>;
  /** True for tools that mutate state (currently just write_file). The
   * agent loop checks this flag to decide whether a plan step needs to
   * pause for human approval before executing. */
  requiresApproval?: boolean;
}
