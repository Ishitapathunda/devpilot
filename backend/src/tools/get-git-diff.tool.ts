import { z } from "zod";
import type { ToolDefinition } from "./types.js";
import { runRestrictedCommand } from "./exec.js";

const inputSchema = z.object({});

export const getGitDiffTool: ToolDefinition<z.infer<typeof inputSchema>> = {
  name: "get_git_diff",
  description: "Return the current uncommitted git diff for the project.",
  inputSchema,
  async execute(_input, ctx) {
    const result = await runRestrictedCommand("git", ["diff"], ctx.workspaceRoot);

    if (result.timedOut) {
      return { success: false, error: "git diff timed out" };
    }
    if (result.exitCode !== 0) {
      return { success: false, error: result.stderr || "git diff failed (is this a git repo?)" };
    }

    return { success: true, output: { diff: result.stdout } };
  },
};
