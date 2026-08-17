import { describe, it, expect } from "vitest";
import path from "node:path";
import { resolveSafePath, PathTraversalError } from "../src/tools/path-guard.js";

describe("resolveSafePath", () => {
  const root = "/tmp/devpilot-test-workspace";

  it("resolves a normal relative path inside the root", () => {
    const result = resolveSafePath(root, "src/index.js");
    expect(result).toBe(path.join(root, "src/index.js"));
  });

  it("resolves '.' to the root itself", () => {
    expect(resolveSafePath(root, ".")).toBe(root);
  });

  it("rejects an absolute path", () => {
    expect(() => resolveSafePath(root, "/etc/passwd")).toThrow(PathTraversalError);
  });

  it("rejects a relative path that escapes the root via ..", () => {
    expect(() => resolveSafePath(root, "../../../etc/passwd")).toThrow(PathTraversalError);
  });

  it("rejects a sibling directory that shares a string prefix with root", () => {
    // Regression test: a naive `resolved.startsWith(root)` check (without
    // the trailing separator) would incorrectly allow this — a directory
    // literally named `${root}-evil` string-prefix-matches `root`.
    expect(() => resolveSafePath(root, `../${path.basename(root)}-evil/file.txt`)).toThrow(
      PathTraversalError,
    );
  });
});
