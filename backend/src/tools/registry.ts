import { zodToJsonSchema } from "zod-to-json-schema";
import type { ToolDefinition, ToolContext, ToolResult } from "./types.js";
import { readFileTool } from "./read-file.tool.js";
import { listFilesTool } from "./list-files.tool.js";
import { searchCodeTool } from "./search-code.tool.js";
import { getProjectStructureTool } from "./get-project-structure.tool.js";
import { writeFileTool } from "./write-file.tool.js";
import { runTestsTool } from "./run-tests.tool.js";
import { runLinterTool } from "./run-linter.tool.js";
import { getGitDiffTool } from "./get-git-diff.tool.js";

/**
 * The allowlist. This is deliberately a flat, explicit object rather than
 * something dynamic (e.g. auto-discovering files in this directory) —
 * the LLM can only ever call a tool name that appears as a key here.
 */
const TOOL_REGISTRY: Record<string, ToolDefinition<any>> = {
  read_file: readFileTool,
  list_files: listFilesTool,
  search_code: searchCodeTool,
  get_project_structure: getProjectStructureTool,
  write_file: writeFileTool,
  run_tests: runTestsTool,
  run_linter: runLinterTool,
  get_git_diff: getGitDiffTool,
};

export function getTool(name: string): ToolDefinition<any> | undefined {
  return TOOL_REGISTRY[name];
}

export interface ToolSpecForLLM {
  name: string;
  description: string;
  inputSchema: object;
}

/** Describes every allowlisted tool to the LLM, in JSON Schema form. */
export function getToolSpecs(): ToolSpecForLLM[] {
  return Object.values(TOOL_REGISTRY).map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: zodToJsonSchema(tool.inputSchema, { target: "openApi3" }),
  }));
}

/**
 * The single entry point for actually running a tool. Three layers of
 * defense before any filesystem access happens:
 *   1. Name must exist in TOOL_REGISTRY (the allowlist).
 *   2. Input must pass the tool's own zod schema.
 *   3. Inside execute(), any path argument passes through resolveSafePath.
 * A failure at any layer returns a normal ToolResult with success: false —
 * never throws — so the agent loop can feed the failure back to the LLM
 * as an observation instead of crashing the request.
 */
export async function executeTool(
  name: string,
  rawInput: unknown,
  ctx: ToolContext,
): Promise<ToolResult> {
  const tool = TOOL_REGISTRY[name];
  if (!tool) {
    return { success: false, error: `Unknown tool: "${name}". This tool is not allowlisted.` };
  }

  const parsed = tool.inputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: `Invalid input for "${name}": ${parsed.error.message}`,
    };
  }

  try {
    return await tool.execute(parsed.data, ctx);
  } catch (err) {
    // A tool's execute() should return {success:false} on expected failures
    // (file not found, etc.) — reaching this catch means something
    // unexpected happened. Log it fully server-side, but don't leak
    // internals to the LLM/client.
    console.error(`Tool "${name}" threw unexpectedly:`, err);
    return { success: false, error: `Tool "${name}" failed unexpectedly` };
  }
}
