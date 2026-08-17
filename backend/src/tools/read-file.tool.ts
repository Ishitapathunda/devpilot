import fs from "node:fs/promises";
import { z } from "zod";
import type { ToolDefinition } from "./types.js";
import { resolveSafePath } from "./path-guard.js";

const inputSchema = z.object({
  path: z.string().min(1).describe("File path relative to the project root, e.g. 'src/index.js'"),
});

const MAX_FILE_BYTES = 200_000; // ~200KB — enough for any real source file, caps LLM context blowup

export const readFileTool: ToolDefinition<z.infer<typeof inputSchema>> = {
  name: "read_file",
  description: "Read the full contents of a single text file in the project.",
  inputSchema,
  async execute({ path: relativePath }, ctx) {
    try {
      const absolutePath = resolveSafePath(ctx.workspaceRoot, relativePath);
      const stat = await fs.stat(absolutePath);

      if (!stat.isFile()) {
        return { success: false, error: `"${relativePath}" is not a file` };
      }
      if (stat.size > MAX_FILE_BYTES) {
        return {
          success: false,
          error: `File is ${stat.size} bytes, exceeds the ${MAX_FILE_BYTES}-byte read limit`,
        };
      }

      const content = await fs.readFile(absolutePath, "utf-8");
      return { success: true, output: { path: relativePath, content } };
    } catch (err) {
      return { success: false, error: describeFsError(err, relativePath) };
    }
  },
};

export function describeFsError(err: unknown, relativePath: string): string {
  if (err instanceof Error && "code" in err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return `No such file or directory: "${relativePath}"`;
    if (code === "EACCES") return `Permission denied: "${relativePath}"`;
  }
  if (err instanceof Error) return err.message;
  return "Unknown filesystem error";
}
