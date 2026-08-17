# Architecture

## Three planes

**Control plane** (`backend/src/index.ts` + `api/`) — Express handlers for auth, projects,
chat, and run creation. Validates requests and either answers directly (auth, CRUD) or
enqueues work (agent runs) and returns immediately. Never blocks on long-running agent work.

**Execution plane** (`backend/src/agents/loop.ts` + `workers/agent.worker.ts`) — the agent
state machine and tool-calling loop, run inside a separate BullMQ worker process
(`npm run worker`). Decoupled from the API process so a run survives API restarts/deploys
and isn't bound by HTTP request timeouts.

**Presentation plane** (`events/publisher.ts` + SSE route + React) — the worker publishes
`AgentEvent`s to Redis pub/sub; the API's `/api/runs/:id/stream` endpoint subscribes and
forwards them to the browser over Server-Sent Events.

## Why Redis pub/sub for events, not an in-memory EventEmitter?

An EventEmitter only bridges code in the same process. Since the agent loop runs in a
separate worker process from the API (which owns the SSE connections), only a cross-process
mechanism works — Redis pub/sub, already required for BullMQ, was the natural choice.

**Known limitation:** Redis pub/sub has no replay/history — a client that connects to the
SSE stream *after* an event was published never sees it. The Agent Workspace UI works around
this by also polling `GET /api/runs/:id` for full run state (plan, tool call log, approvals)
rather than relying on the event stream alone. A production system would use Redis Streams
(which support replay) instead of plain pub/sub.

## Why sandboxed workspaces instead of real local repos?

Tools operate on `backend/workspaces/<projectId>/`, not an arbitrary path on your machine.
Letting an LLM read/write paths from a free-text field would be a serious path-traversal
risk with no isolation. `tools/path-guard.ts` enforces this boundary; connecting a real repo
safely (controlled clone/sync into the sandbox) is future work.

## Why cosine similarity in application code instead of pgvector?

`DocumentChunk.embedding` is stored as JSON, and `rag/retrieve.service.ts` computes cosine
similarity against every chunk in a project on each query. This is O(n) — correct at
portfolio scale (dozens to low hundreds of chunks per project), but doesn't use a vector
index. The honest fix at real scale is the pgvector Postgres extension (or a dedicated
vector database), not a smarter algorithm — noted here rather than silently ignored.

## Data model

See `backend/prisma/schema.prisma` for the authoritative shape. Key relationships:
`User` → `Project` → (`ChatMessage` | `AgentRun` → `ToolCallLog`/`ApprovalRequest`/
`FileChange` | `DocumentChunk`).
