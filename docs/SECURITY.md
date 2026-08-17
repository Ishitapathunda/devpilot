# Security

## Implemented

- **Password hashing**: bcrypt (cost 12), never plaintext, never reversible.
- **JWT auth**: signed, expiring tokens; stateless (see known limitation below).
- **Authorization at the data layer**: every project/run/chat/document query is scoped by
  `userId` inside the service function itself — not just checked in the route handler —
  so there's no code path that can accidentally cross tenants.
- **Path traversal protection**: `tools/path-guard.ts` — every filesystem tool routes
  through `resolveSafePath()`, which rejects absolute paths and verifies the resolved path
  stays inside the project's sandboxed workspace.
- **Command execution restriction**: `tools/exec.ts` only runs `execFile` (no shell) against
  a fixed allowlist (`npm`, `git`) — no string built from LLM/user input is ever
  interpolated into a shell command.
- **Tool allowlist**: the LLM can only invoke tool names present in `tools/registry.ts`.
  Input is validated against each tool's zod schema before any filesystem access.
- **Human approval for writes**: `write_file` never executes without an explicit approval —
  this is structural (the loop literally cannot execute it directly), not a check that could
  be forgotten.
- **Rate limiting**: global (300/15min/IP) + a tighter limiter on auth endpoints (20/15min).
- **Secret redaction**: `utils/redact.ts` strips key-shaped fields before logging tool
  inputs/outputs, since a file the agent reads could itself contain a credential.
- **Safe error messages**: the centralized error handler only exposes `AppError` messages
  (deliberately safe strings); unexpected exceptions are logged in full server-side but
  reduced to a generic message for the client.
- **Enumeration resistance**: login returns an identical error for "no such user" and
  "wrong password."

## Known, stated limitations (not oversights)

- **JWT in localStorage** (frontend `api/client.ts`): simpler than httpOnly cookies, but
  more exposed to XSS. A hardened deployment would move to httpOnly cookies + CSRF tokens.
- **SSE auth via query-param token**: `EventSource` can't set headers, so the token travels
  in the URL for that one endpoint. Same signature verification as everywhere else, just a
  different transport.
- **MCP server has no per-call authorization**: `mcp/server.ts` takes a bare `projectId` and
  doesn't enforce the REST API's ownership checks — built for local/trusted use, not a
  multi-tenant deployment.
- **Sandboxed workspaces, not real repos**: by design (see ARCHITECTURE.md) — this *reduces*
  risk relative to touching a real filesystem path, not a shortcut that adds risk.

## What we explicitly do NOT do

- Never execute arbitrary shell commands built from LLM or user input.
- Never log raw API keys/passwords (see redaction).
- Never claim "production-ready" without stating what's actually been tested and what hasn't.
