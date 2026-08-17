# DevPilot 🚀

> An AI-powered software development platform with a controlled, observable agent runtime.

DevPilot is an AI coding agent that can understand software-development tasks, plan the required actions, use tools to inspect and modify a project workspace, and execute those actions through a controlled agent workflow.

Unlike a simple AI chat application, DevPilot focuses on **agent execution, safety, observability, human approval, and reliable background processing**.

---

## ✨ Features

### 🤖 AI Chat with Tool Calling

- LLM-powered project chat
- Context-aware conversations
- Function/tool calling
- Project-aware code assistance
- File inspection through tools

### 🧠 Agentic Task Execution

DevPilot can execute development tasks through a structured agent loop:

1. Receive a task
2. Analyze the task
3. Generate an execution plan
4. Execute tools
5. Stream progress to the frontend
6. Propose file changes
7. Request human approval
8. Apply or reject changes
9. Verify the result
10. Complete the task

### 🛠️ Tool Execution

The agent can interact with the project workspace through controlled tools such as:

- File listing
- File reading
- File writing
- Code search
- Test execution

Tool execution is performed inside the backend rather than directly by the frontend.

### 🔐 Human Approval & Diff Review

DevPilot does not blindly apply AI-generated file modifications.

Before a proposed change is applied:

```text
AI Agent
   ↓
Proposes Change
   ↓
Diff Generated
   ↓
Human Review
   ↓
Approve / Reject
   ↓
Apply Change

```

This provides an additional safety layer for AI-generated code modifications.

🔄 Explicit Agent State Machine

Agent execution is controlled through explicit states instead of relying on implicit status changes.

Example flow:
CREATED
   ↓
PLANNING
   ↓
EXECUTING
   ↓
WAITING_FOR_APPROVAL
   ↓
EXECUTING
   ↓
COMPLETED

Failures and cancellation are also represented explicitly.

This makes invalid transitions easier to prevent and makes the execution lifecycle observable.

⚡ Real-Time SSE Updates

DevPilot uses Server-Sent Events (SSE) to stream agent execution updates from the backend to the frontend.

The Agent Workspace can therefore display live events such as:

Task started
↓
Planning
↓
Plan ready
↓
Running tool
↓
File change proposed
↓
Waiting for approval
↓
Executing
↓
Completed

📦 Background Job Processing

Long-running agent tasks are processed asynchronously using:

BullMQ
Redis

The worker consumes agent jobs from the queue and executes them independently from the API request.

This prevents long-running agent operations from blocking normal API requests.

🔁 Reliability Features

The agent runtime includes mechanisms for:

Retry handling
Timeouts
Idempotency
Controlled iteration limits
Failure handling
📚 RAG / Documentation Search

DevPilot supports Retrieval-Augmented Generation for project documentation.

The Documentation section allows project documentation to be:

Ingested
Chunked
Embedded
Stored for retrieval
Used as context during chat

RAG is an optional feature and requires a Voyage AI API key.

Without the key, the core chat and agent functionality continues to work while RAG features remain disabled.

📊 Evaluation

The Evaluation section provides metrics for agent execution, including:

Success rate
Retry information
Execution timing
Aggregate run information
🔌 MCP Server

DevPilot also includes an MCP server for exposing project capabilities through the Model Context Protocol.

🔒 Security

The project includes security-focused controls and documentation covering areas such as:

Authentication
Workspace isolation
Path traversal protection
Controlled tool execution
Human approval before file modifications
Environment secret protection
🏗️ Architecture

DevPilot follows a backend-driven agent architecture.

                    ┌─────────────────────┐
                    │      Frontend       │
                    │ React + TypeScript  │
                    │      + Vite         │
                    └──────────┬──────────┘
                               │
                               │ HTTP / SSE
                               ▼
                    ┌─────────────────────┐
                    │       API           │
                    │ Express + TypeScript│
                    └──────────┬──────────┘
                               │
                 ┌─────────────┼─────────────┐
                 │             │             │
                 ▼             ▼             ▼
            PostgreSQL      Redis/BullMQ    LLM
             / Prisma        Job Queue     Provider
                 │             │
                 │             ▼
                 │        Agent Worker
                 │             │
                 │             ▼
                 │       Agent Runtime
                 │             │
                 │       ┌─────┴─────┐
                 │       │           │
                 │       ▼           ▼
                 │     Tools       State
                 │                 Machine
                 │
                 ▼
             Projects /
             Workspaces

🔄 Agent Execution Flow

A typical Agent Workspace request follows this flow:

User submits task
        ↓
Create agent run
        ↓
Queue background job
        ↓
Worker picks up job
        ↓
Agent enters PLANNING
        ↓
LLM creates execution plan
        ↓
Agent enters EXECUTING
        ↓
LLM requests tools
        ↓
Tools execute against workspace
        ↓
Results returned to LLM
        ↓
File change proposed
        ↓
WAITING_FOR_APPROVAL
        ↓
Human reviews diff
        ↓
     ┌───────────────┐
     │               │
   APPROVE         REJECT
     │               │
     ▼               ▼
Apply change      Stop change
     │
     ▼
Continue execution
     │
     ▼
Verify result
     │
     ▼
COMPLETED

🧰 Tech Stack
Frontend
React
TypeScript
Vite
Tailwind CSS
Backend
Node.js
TypeScript
Express.js
Prisma
AI / LLM
Ollama
Anthropic provider support
Tool calling
Structured agent execution
Background Processing
Redis
BullMQ
Database
Prisma
SQLite/local development database
Real-Time Communication
Server-Sent Events (SSE)
Retrieval / RAG
Voyage AI embeddings
Documentation chunking and retrieval
Development & Infrastructure
Docker
Docker Compose
Git
GitHub
📁 Project Structure
devpilot/
│
├── backend/
│   ├── prisma/
│   ├── src/
│   │   ├── agents/
│   │   ├── config/
│   │   ├── events/
│   │   ├── llm/
│   │   ├── middleware/
│   │   ├── rag/
│   │   ├── services/
│   │   ├── tools/
│   │   ├── workers/
│   │   └── ...
│   │
│   ├── package.json
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   ├── features/
│   │   ├── hooks/
│   │   ├── routes/
│   │   └── ...
│   │
│   └── package.json
│
├── shared/
│   └── types/
│
├── docs/
│   ├── AGENT_DESIGN.md
│   ├── API.md
│   ├── ARCHITECTURE.md
│   ├── EVALUATION.md
│   ├── SECURITY.md
│   └── SETUP.md
│
├── tests/
│
├── docker-compose.yml
├── .gitignore
└── README.md
🚀 Getting Started
Prerequisites

Make sure you have:

Node.js
npm
Docker
Docker Compose
Git

For local LLM execution with Ollama:

Ollama
A supported local model
1. Clone the repository
git clone https://github.com/Ishitapathunda/devpilot.git
cd devpilot
2. Start infrastructure

Start the required Docker services:

docker compose up -d
3. Configure the backend
cd backend
npm install

Create your environment file:

cp .env.example .env

Then configure the required environment variables.

For example:

DATABASE_URL="file:./dev.db"


REDIS_URL="redis://localhost:6379"


JWT_SECRET="your-long-random-secret"


OLLAMA_BASE_URL="http://localhost:11434"
OLLAMA_MODEL="qwen3:8b"

If using Anthropic:

ANTHROPIC_API_KEY="your-api-key"

RAG is optional:

VOYAGE_API_KEY="your-voyage-api-key"

If VOYAGE_API_KEY is not configured, RAG features remain disabled while the core application can continue to run.

4. Run database migrations

From the backend directory:

npm run prisma:migrate
5. Start the API server
npm run dev

The API runs on:

http://localhost:4000
6. Start the background worker

Open another terminal:

cd backend
npm run worker

The worker is required for Agent Workspace tasks.

7. Start the frontend

Open another terminal:

cd frontend
npm install
npm run dev

The frontend runs on:

http://localhost:5173
🧪 Testing the Application

After starting the API, worker, infrastructure, and frontend, open the frontend.

1. Authentication

Register a new account and log in.

2. Create a Project

Create a project from the Projects section.

A sandboxed sample workspace is created for the project.

3. Test AI Chat

Open the Chat section and ask something like:

What does add() do?

The assistant should be able to inspect the project using the available tools and provide an answer.

4. Test Agent Workspace

Open Agent Workspace and submit:

Create a new file called test.txt containing: Hello from DevPilot

The expected flow is:

PLANNING
   ↓
Plan ready
   ↓
EXECUTING
   ↓
File change proposed
   ↓
WAITING_FOR_APPROVAL
   ↓
Approve
   ↓
EXECUTING
   ↓
COMPLETED

After approval, verify that the file exists inside the project workspace.

5. Test Rejection

Submit another file-change task.

When the approval screen appears, select:

Reject

The proposed modification should not be applied.

6. Test Real-Time Updates

While an Agent Workspace task is running, observe the execution timeline.

The frontend receives live agent events through SSE.

7. Test RAG

RAG requires a configured:

VOYAGE_API_KEY

Then:

Open Documentation
Add project documentation
Ingest the document
Open Chat
Ask a question related to the uploaded documentation

The relevant documentation should be retrieved and used as context for the answer.

8. Run Backend Tests

From the backend directory:

npm test

The test suite covers areas including:

Path traversal protection
State-machine behavior
Reliability utilities
🔐 Security Considerations

DevPilot is designed around controlled agent execution.

Important safeguards include:

Workspace isolation

Agent operations are restricted to the appropriate project workspace.

Path traversal protection

File operations validate paths to prevent an agent from accessing arbitrary locations outside the workspace.

Human approval

AI-generated file modifications require explicit human approval before they are applied.

Environment secrets

Real environment files are excluded from Git through .gitignore.

Never commit:

.env
.env.local
API keys
JWT secrets
private credentials
📡 Real-Time Event Streaming

DevPilot uses Server-Sent Events to provide execution updates to the frontend.

Example event sequence:

agent.started
       ↓
agent.planning
       ↓
agent.plan_ready
       ↓
agent.tool_started
       ↓
agent.tool_completed
       ↓
agent.approval_required
       ↓
agent.executing
       ↓
agent.completed

This allows the UI to show what the agent is doing instead of waiting for the entire task to finish.

🔁 Reliability & Control

Long-running AI agents can fail or become stuck.

DevPilot therefore includes:

Maximum agent iterations
Retry limits
Request timeouts
Idempotency handling
Explicit state transitions
Background job execution
Failure states
Cancellation support

These controls help prevent uncontrolled agent loops and make the system easier to debug.

📊 Evaluation

The Evaluation section provides aggregate information about agent execution.

Metrics include:

Agent success rate
Retry behavior
Execution timing
Run statistics

This makes it possible to evaluate the agent beyond simply checking whether an individual chat response looks correct.

📚 Documentation

Additional technical documentation is available inside the docs/ directory.

Document	Description
ARCHITECTURE.md	System architecture and design decisions
AGENT_DESIGN.md	Agent loop and state-machine design
API.md	Backend API reference
SECURITY.md	Security implementation and limitations
EVALUATION.md	Evaluation metrics
SETUP.md	Detailed local setup instructions
🧠 Design Principles

DevPilot is built around a few important principles:

Controlled execution

The LLM decides what it wants to do, but actual operations are performed through controlled backend tools.

Observable execution

Agent progress is visible through structured events and real-time SSE updates.

Human-in-the-loop

Potentially destructive file changes require explicit approval.

Explicit state

Agent execution is represented using a state machine instead of loosely managed status values.

Asynchronous processing

Long-running agent jobs are handled by background workers rather than blocking API requests.

Graceful degradation

Optional capabilities such as RAG can be disabled without preventing the core application from functioning.

🎯 Why DevPilot?

Traditional AI chat applications mainly provide text responses.

DevPilot goes one step further by providing an execution environment where an AI agent can:

Understand
   ↓
Plan
   ↓
Use Tools
   ↓
Modify Workspace
   ↓
Request Approval
   ↓
Execute
   ↓
Verify
   ↓
Report Result

The focus is not only on generating code, but on building a controlled and observable software-engineering agent runtime.

🚧 Future Improvements

Potential future improvements include:

More LLM provider integrations
Improved codebase indexing
More advanced RAG retrieval
Better agent planning strategies
Richer code diff visualization
More comprehensive automated evaluation
CI/CD integration
Containerized per-project execution
Improved test-generation workflows
Multi-agent workflows
👩‍💻 Author

Ishita Pathunda

GitHub:
https://github.com/Ishitapathunda

Project:
https://github.com/Ishitapathunda/devpilot

⭐ Acknowledgements

DevPilot was built as an exploration of:

AI agents
LLM tool calling
Retrieval-Augmented Generation
Human-in-the-loop systems
Background job processing
Real-time event streaming
Reliable backend architecture
Secure code execution
📄 License

See the repository for licensing information.








