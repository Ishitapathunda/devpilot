# Agent Design

## State machine

```
CREATED → PLANNING → EXECUTING ⇄ WAITING_FOR_APPROVAL
                         ↓  ↑
                      TESTING
                         ↓
              COMPLETED | FAILED | CANCELLED
```

Every transition is validated against an explicit allowlist in `agents/state-machine.ts` —
an invalid transition throws rather than silently corrupting run state. See
`backend/tests/state-machine.test.ts` for the transition contract as executable tests.

## The loop

`agents/loop.ts` implements: **plan → execute → observe → verify**, concretely:

1. `createPlan()` asks the LLM to produce a structured JSON plan (via a forced `submit_plan`
   tool call — more reliable than parsing free-text JSON).
2. The loop sends the conversation + tool specs to the LLM, repeating until the model stops
   requesting tools or `AGENT_MAX_ITERATIONS` is hit.
3. Every non-`write_file` tool call executes immediately, gets logged (`ToolCallLog`), and
   its result is fed back to the model as the next message.
4. Any `write_file` call is **intercepted, not executed** — a diff is computed against the
   current file content, an `ApprovalRequest` + `FileChange` row are created, the run's
   in-flight state (messages, pending writes) is serialized to `AgentRun.pausedState`, and
   the function returns. Execution resumes from that exact point when
   `resumeAfterApproval()` is called by the approve/reject route.

## Bounds (the "don't loop forever" contract)

- `AGENT_MAX_ITERATIONS` (default 15) — hard ceiling on LLM↔tool round trips per run.
- `AGENT_MAX_RETRIES` (default 2) — retries for *transient* LLM failures only (network/5xx),
  via `utils/retry.ts`. Validation errors are never retried — they'd fail identically every time.
- `AGENT_STEP_TIMEOUT_MS` (default 60s) — wraps every LLM call and every tool execution via
  `utils/withTimeout.ts`, so a hang can't stall a run indefinitely.

All three are env vars, tunable without a code change.

## Human-in-the-loop

`write_file` is the only tool marked `requiresApproval: true`. The loop never executes it
directly — approval is structural, not a check that could be accidentally skipped. Rejecting
a change feeds `{"error": "The user rejected this change."}` back to the model as a normal
tool result, so the agent can adapt (try a different approach, explain why it can't proceed)
rather than the run simply dying.
