import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type { ToolDefinition } from "./types.js";
import { resolveSafePath } from "./path-guard.js";
import { describeFsError } from "./read-file.tool.js";

const inputSchema = z.object({
  path: z.string().min(1).describe("File path relative to the project root to write"),
  content: z.string().describe("Full new content of the file"),
});

const MAX_WRITE_BYTES = 500_000;

export const writeFileTool: ToolDefinition<z.infer<typeof inputSchema>> & {
  requiresApproval: true;
} = {
  name: "write_file",
  description:
    "Write (create or overwrite) a file in the project. Requires human approval before it takes effect.",
  inputSchema,
  requiresApproval: true,
  async execute({ path: relativePath, content }, ctx) {
    try {
      if (Buffer.byteLength(content, "utf-8") > MAX_WRITE_BYTES) {
        return { success: false, error: `Content exceeds the ${MAX_WRITE_BYTES}-byte write limit` };
      }

      const absolutePath = resolveSafePath(ctx.workspaceRoot, relativePath);
      await fs.mkdir(path.dirname(absolutePath), { recursive: true });
      await fs.writeFile(absolutePath, content, "utf-8");

      return { success: true, output: { path: relativePath, bytesWritten: Buffer.byteLength(content) } };
    } catch (err) {
      return { success: false, error: describeFsError(err, relativePath) };
    }
  },
};
