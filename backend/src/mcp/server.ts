import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { prisma } from "../database/client.js";
import { executeTool } from "../tools/registry.js";
import { getWorkspacePath } from "../services/workspace.service.js";
import { runRestrictedCommand } from "../tools/exec.js";
import { retrieveRelevantChunks } from "../rag/retrieve.service.js";

/**
 * What is MCP, and why does DevPilot need its own server?
 *
 * Model Context Protocol is a standard way for an LLM client (Claude
 * Desktop, an IDE assistant, another agent) to discover and call tools
 * exposed by a separate process, over a well-defined transport (stdio,
 * here) — without that client needing custom integration code for every
 * tool provider it talks to. DevPilot already has a REST API, but that
 * API is designed for DevPilot's *own* frontend (session cookies/JWTs,
 * response shapes tailored to React components). MCP exposes a narrower,
 * purpose-built slice of the same underlying data — "what's in this
 * project," "search it," "read its docs," "what's its git status" — in
 * the shape any MCP-speaking client already knows how to consume, with
 * zero custom glue code on the client side.
 *
 * Scope limitation, stated plainly: this server takes a bare projectId
 * per call and does not itself enforce DevPilot's user-level ownership
 * checks the REST API has (requireAuth + getOwnedProject). It's built
 * for local, single-user/trusted use (e.g. connecting your own DevPilot
 * instance to Claude Desktop on your own machine) — not as a multi-
 * tenant, internet-facing service. Adding OAuth-based MCP auth for a
 * hosted, multi-tenant deployment is real additional work, intentionally
 * out of scope here.
 */

const server = new McpServer({ name: "devpilot", version: "0.1.0" });

server.tool(
  "get_project",
  "Get basic information about a DevPilot project by ID.",
  { projectId: z.string() },
  async ({ projectId }) => {
    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (!project) {
      return { content: [{ type: "text", text: `No project found with id "${projectId}"` }] };
    }
    return { content: [{ type: "text", text: JSON.stringify(project, null, 2) }] };
  },
);

server.tool(
  "search_repository",
  "Search a DevPilot project's workspace for a text string.",
  { projectId: z.string(), query: z.string() },
  async ({ projectId, query }) => {
    const workspaceRoot = getWorkspacePath(projectId);
    const result = await executeTool("search_code", { query, path: "." }, { workspaceRoot });
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  },
);

server.tool(
  "get_project_documentation",
  "Retrieve relevant ingested documentation chunks for a project, given a query.",
  { projectId: z.string(), query: z.string() },
  async ({ projectId, query }) => {
    try {
      const chunks = await retrieveRelevantChunks(projectId, query, 5);
      return { content: [{ type: "text", text: JSON.stringify(chunks, null, 2) }] };
    } catch (err) {
      return {
        content: [
          {
            type: "text",
            text: `Documentation retrieval unavailable: ${err instanceof Error ? err.message : "unknown error"}`,
          },
        ],
      };
    }
  },
);

server.tool(
  "get_git_status",
  "Get the current git status of a DevPilot project's workspace.",
  { projectId: z.string() },
  async ({ projectId }) => {
    const workspaceRoot = getWorkspacePath(projectId);
    const result = await runRestrictedCommand("git", ["status", "--short"], workspaceRoot);
    return { content: [{ type: "text", text: result.stdout || "(clean working tree)" }] };
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("DevPilot MCP server running on stdio");
}

main().catch((err) => {
  console.error("MCP server failed to start:", err);
  process.exit(1);
});
