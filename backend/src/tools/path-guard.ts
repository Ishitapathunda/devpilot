import path from "node:path";

export class PathTraversalError extends Error {
  constructor(attemptedPath: string) {
    super(`Path "${attemptedPath}" resolves outside the project workspace`);
  }
}

/**
 * Why this exists: the LLM supplies file paths as plain strings (e.g.
 * "../../etc/passwd" or "/etc/passwd"). If we naively did
 * `path.join(workspaceRoot, llmSuppliedPath)` and read that, a malicious
 * or confused LLM output could read/write files anywhere on the server's
 * filesystem the process has access to. This function is the one place
 * that decision gets made safely:
 *
 * 1. Reject absolute paths outright — every path must be relative to the
 *    workspace root.
 * 2. Resolve the joined path to its canonical absolute form (this
 *    collapses "..", ".", and repeated slashes).
 * 3. Verify the resolved path still starts with the workspace root.
 *    (We check with a trailing separator to prevent a sibling directory
 *    like "workspace-evil" from passing a naive `startsWith` check
 *    against "workspace".)
 *
 * Every tool that touches the filesystem calls this before touching disk.
 * There is no other path into workspace files.
 */
export function resolveSafePath(workspaceRoot: string, relativePath: string): string {
  if (path.isAbsolute(relativePath)) {
    throw new PathTraversalError(relativePath);
  }

  const resolved = path.resolve(workspaceRoot, relativePath);
  const rootWithSep = workspaceRoot.endsWith(path.sep) ? workspaceRoot : workspaceRoot + path.sep;

  if (resolved !== workspaceRoot && !resolved.startsWith(rootWithSep)) {
    throw new PathTraversalError(relativePath);
  }

  return resolved;
}
