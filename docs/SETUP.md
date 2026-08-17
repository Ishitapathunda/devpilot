# Setup

## Prerequisites
- Node.js 20+
- Docker Desktop
- An Anthropic API key
- (Optional) A Voyage AI API key, for RAG (Phase 11)

## Processes

DevPilot now runs as **three separate processes** in development, reflecting the
control-plane / execution-plane split described in `ARCHITECTURE.md`:

```bash
# 1. Infra
docker compose up -d          # Postgres + Redis

# 2. Database
cd backend
cp .env.example .env          # fill in ANTHROPIC_API_KEY at minimum
npm install
npm run prisma:migrate

# 3. API (terminal 1)
npm run dev                   # http://localhost:4000

# 4. Agent worker (terminal 2) — required for Agent Workspace runs to execute
cd backend
npm run worker

# 5. Frontend (terminal 3)
cd frontend
npm install
npm run dev                   # http://localhost:5173
```

Chat (Phase 3/4) works with just the API running. **The Agent Workspace (Phase 5+) requires
the worker process** — without it, runs will sit in `CREATED` forever since nothing is
consuming the BullMQ queue.

## Optional: MCP server

```bash
cd backend
npm run mcp
```

Runs a standalone MCP server over stdio — connect it from an MCP-compatible client (e.g.
Claude Desktop's config) pointed at `node dist/mcp/server.js` (after `npm run build`) or
`npx tsx src/mcp/server.ts` directly. See `backend/src/mcp/server.ts` for the tools exposed.

## Optional: RAG

Set `VOYAGE_API_KEY` in `backend/.env`, restart the API, then use the "Documentation" tab
on a project to ingest text. Without this key, chat and MCP both degrade gracefully (RAG
retrieval is skipped, everything else works normally).

## Running tests

```bash
cd backend
npm test
```
