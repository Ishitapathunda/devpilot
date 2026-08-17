import fs from "node:fs/promises";
import { z } from "zod";
import type { ToolDefinition } from "./types.js";
import { resolveSafePath } from "./path-guard.js";
import { describeFsError } from "./read-file.tool.js";

const inputSchema = z.object({
  path: z
    .string()
    .default(".")
    .describe("Directory path relative to the project root. Use '.' for the root."),
});

export const listFilesTool: ToolDefinition<z.input<typeof inputSchema>> = {
  name: "list_files",
  description: "List files and subdirectories directly inside a given directory (non-recursive).",
  inputSchema,
  async execute({ path: relativePath = "." }, ctx) {
    try {
      const absolutePath = resolveSafePath(ctx.workspaceRoot, relativePath);
      const entries = await fs.readdir(absolutePath, { withFileTypes: true });

      const listing = entries
        // Never expose the tool's own bookkeeping — not relevant here since
        // workspaces don't contain one, but this is where you'd filter
        // .git, node_modules, etc. if the workspace ever grows those.
        .map((entry) => ({
          name: entry.name,
          type: entry.isDirectory() ? ("directory" as const) : ("file" as const),
        }))
        .sort((a, b) => a.name.localeCompare(b.name));

      return { success: true, output: { path: relativePath, entries: listing } };
    } catch (err) {
      return { success: false, error: describeFsError(err, relativePath) };
    }
  },
};
