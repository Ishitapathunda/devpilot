import { z } from "zod";
import type { ToolDefinition } from "./types.js";
import { runRestrictedCommand } from "./exec.js";

const inputSchema = z.object({});

export const runLinterTool: ToolDefinition<z.infer<typeof inputSchema>> = {
  name: "run_linter",
  description: "Run the project's linter (npm run lint) and report any issues found.",
  inputSchema,
  async execute(_input, ctx) {
    const result = await runRestrictedCommand("npm", ["run", "lint", "--if-present"], ctx.workspaceRoot);

    if (result.timedOut) {
      return { success: false, error: "Lint run timed out" };
    }

    return {
      success: result.exitCode === 0,
      output: {
        exitCode: result.exitCode,
        stdout: result.stdout.slice(-5000),
        stderr: result.stderr.slice(-5000),
      },
      ...(result.exitCode !== 0 ? { error: "Linting found issues" } : {}),
    };
  },
};
