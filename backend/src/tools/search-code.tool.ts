import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type { ToolDefinition } from "./types.js";
import { resolveSafePath } from "./path-guard.js";

const inputSchema = z.object({
  query: z.string().min(1).describe("Text or substring to search for across all project files"),
  path: z.string().default(".").describe("Directory to search within, relative to project root"),
});

const MAX_MATCHES = 50;
const MAX_FILE_BYTES = 500_000; // skip anything larger — almost certainly a binary/generated file
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build"]);

interface Match {
  file: string;
  line: number;
  text: string;
}

async function searchDir(
  absoluteDir: string,
  workspaceRoot: string,
  query: string,
  matches: Match[],
): Promise<void> {
  if (matches.length >= MAX_MATCHES) return;

  const entries = await fs.readdir(absoluteDir, { withFileTypes: true });

  for (const entry of entries) {
    if (matches.length >= MAX_MATCHES) return;
    if (SKIP_DIRS.has(entry.name)) continue;

    const absolutePath = path.join(absoluteDir, entry.name);

    if (entry.isDirectory()) {
      await searchDir(absolutePath, workspaceRoot, query, matches);
      continue;
    }

    const stat = await fs.stat(absolutePath);
    if (stat.size > MAX_FILE_BYTES) continue;

    let content: string;
    try {
      content = await fs.readFile(absolutePath, "utf-8");
    } catch {
      continue; // likely a binary file that fails utf-8 decoding — skip silently
    }

    const relativePath = path.relative(workspaceRoot, absolutePath);
    const lines = content.split("\n");

    for (let i = 0; i < lines.length; i++) {
      if (matches.length >= MAX_MATCHES) break;
      if (lines[i]!.toLowerCase().includes(query.toLowerCase())) {
        matches.push({ file: relativePath, line: i + 1, text: lines[i]!.trim() });
      }
    }
  }
}

export const searchCodeTool: ToolDefinition<z.input<typeof inputSchema>> = {
  name: "search_code",
  description:
    "Search all project files for a text string, returning matching file paths and line numbers.",
  inputSchema,
  async execute({ query, path: relativePath = "." }, ctx) {
    const absoluteDir = resolveSafePath(ctx.workspaceRoot, relativePath);

    const matches: Match[] = [];
    await searchDir(absoluteDir, ctx.workspaceRoot, query, matches);

    return {
      success: true,
      output: { query, matches, truncated: matches.length >= MAX_MATCHES },
    };
  },
};
