# DevPilot

**An AI coding agent that shows its work and asks for approval before changing files.**

DevPilot turns a coding request into a plan, inspects a project workspace through backend tools, and streams progress to the browser. When it proposes a file change, you can review the diff and approve or reject it before the change is applied.

[Try it locally](#quick-start) · [See the architecture](#architecture) · [Read the agent design](docs/AGENT_DESIGN.md)

## Try a sample task

Create a project, open **Agent Workspace**, and submit:

> Create a file named `hello.txt` containing `Hello from DevPilot`.

1. Watch the agent publish its plan and tool activity in the run timeline.
2. Open the proposed diff when the run pauses for approval.
3. Click **Approve** and verify that `hello.txt` appears in the project workspace.
4. Repeat with a different filename and click **Reject** to verify that the proposed file is never created.

## Features

| Feature | What it does |
| --- | --- |
| Project-aware chat | Answers questions about the project using backend tools to inspect the workspace. |
| Agent Workspace | Runs multi-step coding tasks in a background worker and tracks each run through explicit states. |
| Diff review and approval | Shows proposed file changes and waits for a human decision before applying them. |
| Live run timeline | Streams plans, tool activity, approval requests, and run status through Server-Sent Events (SSE). |
| Documentation retrieval | Optionally retrieves relevant project documentation to give the model more context. |
| Run evaluation | Summarizes execution time, retries, and success rates across agent runs. |

## Architecture

```mermaid
flowchart TD
    UI["React frontend"] -->|HTTP and SSE| API["Express API"]
    API --> DB["PostgreSQL via Prisma"]
    API -->|Enqueues agent runs| Queue["BullMQ and Redis"]
    Queue --> Worker["Agent worker"]
    Worker --> Model["LLM provider"]
    Worker --> Tools["Workspace tools"]
```

The API handles user requests and streams events to the frontend. The worker consumes queued runs, calls the model, and executes backend tools. Keeping the worker separate lets agent tasks continue while the API handles other requests.

**Design decisions**

- **Approval is part of the run lifecycle.** A run pauses when a file change needs review and records the user's decision before proceeding.
- **Tools enforce workspace boundaries.** Backend file tools validate paths against the selected project workspace.
- **Runs have execution limits.** The agent loop has iteration limits, retry limits, timeouts, and cancellation support.

See the [architecture](docs/ARCHITECTURE.md) and [security notes](docs/SECURITY.md) for implementation details and limitations.

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| API and worker | Node.js, Express, TypeScript |
| Database | PostgreSQL, Prisma |
| Background jobs | BullMQ, Redis |
| LLM and embeddings | Anthropic for the setup below, Voyage AI for optional retrieval |
| Live updates | Server-Sent Events |
| Local infrastructure | Docker Compose |

## Quick start

### Prerequisites

- Node.js 20 or later and npm
- Docker Desktop or Docker Engine with Docker Compose
- An Anthropic API key

### 1. Clone the repository and start PostgreSQL and Redis

```bash
git clone https://github.com/Ishitapathunda/devpilot.git
cd devpilot
docker compose up -d
```

### 2. Configure the backend and start the API

From the repository root, run the following in **Terminal 1**.

```powershell
cd backend
Copy-Item .env.example .env
```

On macOS or Linux, use `cp .env.example .env` in place of `Copy-Item`.

Open `backend/.env`, set `ANTHROPIC_API_KEY`, and check that the database and Redis settings match your local Docker Compose services. Keep the populated `.env` file out of Git.

From the `backend` directory, run:

```bash
npm install
npm run prisma:migrate
npm run dev
```

The API runs at `http://localhost:4000`.

### 3. Start the agent worker

Open **Terminal 2** at the repository root.

```bash
cd backend
npm run worker
```

The worker is required for Agent Workspace runs. If a run stays in `CREATED`, check that the worker is running and connected to Redis.

### 4. Start the frontend

Open **Terminal 3** at the repository root.

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173), register an account, create a project, and try the [sample task](#try-a-sample-task).

## Optional integrations

**Documentation retrieval.** Set `VOYAGE_API_KEY` in `backend/.env` and restart the API. In a project, open **Documentation**, ingest a document, and ask a question about it in Chat. Core chat and agent workflows can run without a Voyage AI key.

**MCP server.** Run `npm run mcp` from `backend` to start the standalone MCP server over stdio. See the [setup guide](docs/SETUP.md) for client configuration.

## Tests

From the repository root, run:

```bash
cd backend
npm test
```

The backend suite covers workspace path validation, agent state transitions, and reliability utilities. The [sample task](#try-a-sample-task) exercises the approval and rejection paths through the UI.

## Repository layout

| Path | Contents |
| --- | --- |
| [`backend/`](backend/) | API, agent runtime, worker, workspace tools, retrieval, and Prisma configuration |
| [`frontend/`](frontend/) | Chat, Agent Workspace, diff review, and run timeline |
| [`shared/types/`](shared/types/) | Shared TypeScript types |
| [`docs/`](docs/) | Setup, architecture, API, security, and evaluation documentation |
| [`docker-compose.yml`](docker-compose.yml) | Local PostgreSQL and Redis services |

## Documentation

- [Local setup](docs/SETUP.md)
- [System architecture](docs/ARCHITECTURE.md)
- [Agent design and state transitions](docs/AGENT_DESIGN.md)
- [API reference](docs/API.md)
- [Security and limitations](docs/SECURITY.md)
- [Evaluation metrics](docs/EVALUATION.md)

## Author

**Ishita Pathunda** · [GitHub](https://github.com/Ishitapathunda)







