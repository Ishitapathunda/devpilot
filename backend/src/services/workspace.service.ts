import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

// All project workspaces live under this single root, outside of source
// control (see .gitignore). Each project gets exactly one subdirectory,
// named by its project ID, and no tool is ever allowed to read or write
// outside of its own project's subdirectory — see tools/path-guard.ts.
export const WORKSPACE_ROOT = path.resolve(process.cwd(), "workspaces");

export function getWorkspacePath(projectId: string): string {
  return path.join(WORKSPACE_ROOT, projectId);
}

/**
 * Seeds a brand-new project workspace with a tiny sample app. Without
 * this, a fresh project's workspace is an empty directory and there's
 * nothing for read_file/search_code/etc. to demonstrate on. In a later
 * phase this is where "clone my actual repo into the sandbox" would hook in.
 */
export async function createWorkspace(projectId: string): Promise<void> {
  const root = getWorkspacePath(projectId);
  await fs.mkdir(path.join(root, "src"), { recursive: true });

  await fs.writeFile(
    path.join(root, "package.json"),
    JSON.stringify(
      { name: "sample-app", version: "1.0.0", main: "src/index.js", scripts: { start: "node src/index.js" } },
      null,
      2,
    ),
  );

  await fs.writeFile(
    path.join(root, "src", "index.js"),
    `function add(a, b) {\n  return a + b;\n}\n\nconsole.log("Sample app running. 2 + 3 =", add(2, 3));\n\nmodule.exports = { add };\n`,
  );

  await fs.writeFile(
    path.join(root, "README.md"),
    `# Sample App\n\nThis is a starter workspace so DevPilot's tools (read_file, list_files, ` +
      `search_code, get_project_structure) have something to inspect. Ask the assistant ` +
      `things like "what does add() do?" or "list the files in this project" to see tool calls in action.\n`,
  );

  // git init + an initial commit gives get_git_diff a baseline to diff
  // against — without a first commit, "everything" would show as a new
  // untracked file rather than a reviewable diff.
  try {
    await execFileAsync("git", ["init"], { cwd: root });
    await execFileAsync("git", ["config", "user.email", "devpilot@local"], { cwd: root });
    await execFileAsync("git", ["config", "user.name", "DevPilot"], { cwd: root });
    await execFileAsync("git", ["add", "."], { cwd: root });
    await execFileAsync("git", ["commit", "-m", "Initial workspace"], { cwd: root });
  } catch (err) {
    // Non-fatal — get_git_diff will just report "not a git repo" if this
    // failed (e.g. git isn't installed on the host). Chat/tools still work.
    console.error(`git init failed for workspace ${projectId}:`, err);
  }
}

export async function deleteWorkspace(projectId: string): Promise<void> {
  const root = getWorkspacePath(projectId);
  await fs.rm(root, { recursive: true, force: true });
}
