import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type { ToolDefinition } from "./types.js";

const inputSchema = z.object({});

const MAX_DEPTH = 6;
const MAX_ENTRIES = 500; // hard cap so a huge workspace can't blow up the LLM's context

interface TreeNode {
  name: string;
  type: "file" | "directory";
  children?: TreeNode[];
}

async function walk(dir: string, depth: number, counter: { count: number }): Promise<TreeNode[]> {
  if (depth > MAX_DEPTH || counter.count >= MAX_ENTRIES) return [];

  const entries = await fs.readdir(dir, { withFileTypes: true });
  const nodes: TreeNode[] = [];

  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (counter.count >= MAX_ENTRIES) break;
    counter.count++;

    if (entry.isDirectory()) {
      nodes.push({
        name: entry.name,
        type: "directory",
        children: await walk(path.join(dir, entry.name), depth + 1, counter),
      });
    } else {
      nodes.push({ name: entry.name, type: "file" });
    }
  }

  return nodes;
}

export const getProjectStructureTool: ToolDefinition<z.infer<typeof inputSchema>> = {
  name: "get_project_structure",
  description: "Return the full directory tree of the project (files and folders), depth-limited.",
  inputSchema,
  async execute(_input, ctx) {
    const counter = { count: 0 };
    const tree = await walk(ctx.workspaceRoot, 0, counter);
    return {
      success: true,
      output: { tree, truncated: counter.count >= MAX_ENTRIES },
    };
  },
};
