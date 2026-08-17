import { z } from "zod";
import type { ToolDefinition } from "./types.js";
import { runRestrictedCommand } from "./exec.js";

const inputSchema = z.object({});

export const runTestsTool: ToolDefinition<z.infer<typeof inputSchema>> = {
  name: "run_tests",
  description: "Run the project's test suite (npm test) and report pass/fail with output.",
  inputSchema,
  async execute(_input, ctx) {
    const result = await runRestrictedCommand("npm", ["test", "--if-present"], ctx.workspaceRoot);

    if (result.timedOut) {
      return { success: false, error: "Test run timed out" };
    }

    return {
      success: result.exitCode === 0,
      output: {
        exitCode: result.exitCode,
        stdout: result.stdout.slice(-5000), // tail — most relevant output is usually at the end
        stderr: result.stderr.slice(-5000),
      },
      ...(result.exitCode !== 0 ? { error: "Tests failed" } : {}),
    };
  },
};
