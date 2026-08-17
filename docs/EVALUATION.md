# Evaluation

`GET /api/projects/:projectId/evaluation` computes metrics on demand from `AgentRun` and
`ToolCallLog` rows — no separate metrics table kept in sync on every write, so metrics can
never drift out of sync with the underlying runs (see `services/evaluation.service.ts`).

## Metrics tracked

| Metric | Definition |
|---|---|
| Task success rate | `COMPLETED` runs / total runs |
| Tool-call success rate | successful `ToolCallLog` rows / total |
| Test pass rate | successful `run_tests` calls / total `run_tests` calls |
| Average retries | mean `AgentRun.retryCount` |
| Average execution time | mean `completedAt - startedAt` over completed runs |
| Token usage | summed from `AgentRun.tokenUsage`, populated from the Anthropic response's
  `usage` field on each LLM call |

## Replaying past runs

Not yet implemented. `AgentRun.plan`, `ToolCallLog`, `ApprovalRequest`, and `FileChange` are
all persisted in enough detail to reconstruct a full run's timeline after the fact (this is
exactly what `GET /runs/:id` returns for the Agent Run detail view) — a "replay" feature
would mean re-running the same task/plan against the LLM again for comparison, which is a
reasonable next step but wasn't built here.
