# DevPilot

AI-powered software development platform with a controlled, observable agent runtime.

**Status: all 14 planned phases implemented.** Auth + projects, LLM chat with tool calling,
a full agentic run system (structured planning, explicit state machine, SSE streaming,
human approval + diff review, BullMQ background execution, retry/timeout/idempotency,
observability, RAG, evaluation metrics, an MCP server), plus tests and security docs.

See `docs/` for the full write-up:
- `ARCHITECTURE.md` — the three-plane design and key tradeoffs
- `AGENT_DESIGN.md` — the state machine and agent loop in detail
- `API.md` — full endpoint reference
- `SECURITY.md` — what's implemented and what's a stated, known limitation
- `EVALUATION.md` — how metrics are computed
- `SETUP.md` — full local run instructions (three processes: API, worker, frontend)

## Quick start

```bash
docker compose up -d
cd backend && npm install && cp .env.example .env   # add ANTHROPIC_API_KEY
npm run prisma:migrate
npm run dev            # terminal 1 — API on :4000
npm run worker         # terminal 2 — required for Agent Workspace runs
cd ../frontend && npm install && npm run dev   # terminal 3 — :5173
```

Full instructions, including optional RAG and MCP setup, are in `docs/SETUP.md`.

## Verifying it all works

1. Register → create a project (seeds a sandboxed sample workspace).
2. **Chat tab**: ask "what does add() do?" — watch it call `read_file` and answer correctly.
3. **Agent Workspace tab**: submit a task like "add a `subtract` function with a test file."
   Requires the worker process running. Watch the live timeline; when it proposes a file
   write, review the diff and Approve or Reject.
4. **Documentation tab** (optional, needs `VOYAGE_API_KEY`): paste in a doc, then ask the
   chat something it answers using that context.
5. **Evaluation tab**: after a few runs, see aggregate success rate / retry / timing metrics.
6. `cd backend && npm test` — path-traversal, state-machine, and reliability-utility tests.

## Project structure

```
frontend/   React + TypeScript + Vite + Tailwind
backend/    Node + TypeScript + Express + Prisma + BullMQ
shared/     Types shared between frontend and backend (AgentEvent, Plan, AgentState)
docs/       Architecture, agent design, API, security, evaluation, setup
```
