import { execFile } from "node:child_process";

export interface ExecResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  timedOut: boolean;
}

// Every command this app will EVER run, by design. Nothing constructs a
// command string from user or LLM input — execFile takes a fixed binary
// and an argument array, which means there's no shell involved and
// therefore no shell-injection surface (unlike `exec("npm test " + arg)`,
// which would be catastrophic if `arg` ever came from an LLM).
const ALLOWED_COMMANDS = new Set(["npm", "git"]);

const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_OUTPUT_BYTES = 200_000;

/**
 * Runs `command args...` inside `cwd`, which callers MUST set to a
 * project's workspace root (see workspace.service.ts) — this function
 * does not itself enforce that, so every caller (run-tests.tool.ts,
 * run-linter.tool.ts, get-git-diff.tool.ts) must pass the workspace path,
 * never a path derived from user input.
 *
 * NEVER execute arbitrary shell commands: this function refuses anything
 * outside ALLOWED_COMMANDS, and uses execFile (not exec), so there's no
 * shell to inject into even if an argument contained shell metacharacters.
 */
export function runRestrictedCommand(
  command: string,
  args: string[],
  cwd: string,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<ExecResult> {
  if (!ALLOWED_COMMANDS.has(command)) {
    return Promise.reject(new Error(`Command "${command}" is not in the allowlist`));
  }

  return new Promise((resolve) => {
    const child = execFile(
      command,
      args,
      { cwd, timeout: timeoutMs, maxBuffer: MAX_OUTPUT_BYTES },
      (error, stdout, stderr) => {
        const timedOut = !!error && "killed" in error && error.killed === true && error.signal === "SIGTERM";
        resolve({
          stdout: stdout.toString(),
          stderr: stderr.toString(),
          exitCode: error && "code" in error ? (error.code as number) ?? 1 : 0,
          timedOut,
        });
      },
    );
    // Belt-and-suspenders: execFile's own `timeout` option already kills
    // the process, this just guards against edge cases where it doesn't.
    const hardKill = setTimeout(() => child.kill("SIGKILL"), timeoutMs + 5000);
    child.on("exit", () => clearTimeout(hardKill));
  });
}
