import { useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as runsApi from "../../api/runs";
import { useAgentStream } from "../../hooks/useAgentStream";
import ExecutionTimeline from "./ExecutionTimeline";
import PlanView from "./PlanView";
import ApprovalBar from "./ApprovalBar";
import { ApiError } from "../../api/client";

const TERMINAL_STATES = new Set(["COMPLETED", "FAILED", "CANCELLED"]);

const STATE_COLOR: Record<string, string> = {
  CREATED: "text-neutral-400",
  PLANNING: "text-blue-400",
  WAITING_FOR_APPROVAL: "text-yellow-400",
  EXECUTING: "text-blue-400",
  TESTING: "text-purple-400",
  RETRYING: "text-orange-400",
  COMPLETED: "text-green-400",
  FAILED: "text-red-400",
  CANCELLED: "text-neutral-500",
};

export default function AgentWorkspacePage() {
  const { id: projectId } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [task, setTask] = useState("");
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: runsData } = useQuery({
    queryKey: ["runs", projectId],
    queryFn: () => runsApi.listRuns(projectId!),
    enabled: !!projectId,
    refetchInterval: 5000, // simple polling fallback alongside SSE, in case an event is ever missed
  });

  const { data: runData } = useQuery({
    queryKey: ["run", selectedRunId],
    queryFn: () => runsApi.getRun(selectedRunId!),
    enabled: !!selectedRunId,
    refetchInterval: (query) => {
      const state = query.state.data?.run.state;
      return state && TERMINAL_STATES.has(state) ? false : 2000;
    },
  });

  const { events } = useAgentStream(selectedRunId);

  const createMutation = useMutation({
    mutationFn: (task: string) => runsApi.createRun(projectId!, task),
    onSuccess: ({ run }) => {
      setTask("");
      setError(null);
      setSelectedRunId(run.id);
      queryClient.invalidateQueries({ queryKey: ["runs", projectId] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : "Failed to start run"),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!task.trim()) return;
    createMutation.mutate(task.trim());
  }

  const run = runData?.run;

  return (
    <div className="flex h-full">
      {/* Left panel: task submission + run history */}
      <aside className="w-72 shrink-0 overflow-y-auto border-r border-neutral-800 p-4">
        <form onSubmit={handleSubmit} className="mb-4 space-y-2">
          <textarea
            value={task}
            onChange={(e) => setTask(e.target.value)}
            placeholder="Describe a task, e.g. 'Add input validation to add()'"
            rows={3}
            className="w-full rounded border border-neutral-700 bg-neutral-950 p-2 text-sm outline-none focus:border-neutral-500"
          />
          <button
            type="submit"
            disabled={createMutation.isPending || !task.trim()}
            className="w-full rounded bg-neutral-100 px-3 py-2 text-sm font-medium text-neutral-900 disabled:opacity-50"
          >
            {createMutation.isPending ? "Starting…" : "Run task"}
          </button>
          {error && <p className="text-xs text-red-400">{error}</p>}
        </form>

        <h2 className="mb-2 text-xs font-medium uppercase text-neutral-500">Past runs</h2>
        <ul className="space-y-1">
          {runsData?.runs.map((r) => (
            <li key={r.id}>
              <button
                onClick={() => setSelectedRunId(r.id)}
                className={
                  "w-full truncate rounded px-2 py-1.5 text-left text-sm hover:bg-neutral-900 " +
                  (r.id === selectedRunId ? "bg-neutral-900" : "")
                }
              >
                <span className={STATE_COLOR[r.state] ?? "text-neutral-400"}>●</span>{" "}
                <span className="text-neutral-300">{r.task}</span>
              </button>
            </li>
          ))}
          {runsData?.runs.length === 0 && (
            <p className="px-2 text-sm text-neutral-500">No runs yet.</p>
          )}
        </ul>
      </aside>

      {/* Center + right: selected run detail */}
      <main className="flex-1 overflow-y-auto p-6">
        {!run && <p className="text-sm text-neutral-500">Select a run, or start a new one.</p>}

        {run && (
          <div className="space-y-6">
            <div>
              <h1 className="text-lg font-semibold">{run.task}</h1>
              <p className={`text-sm font-medium ${STATE_COLOR[run.state] ?? ""}`}>{run.state}</p>
              {run.lastError && <p className="mt-1 text-sm text-red-400">{run.lastError}</p>}
            </div>

            {run.state === "WAITING_FOR_APPROVAL" && <ApprovalBar run={run} />}

            {run.plan && (
              <section>
                <h2 className="mb-2 text-sm font-medium text-neutral-400">Plan</h2>
                <PlanView plan={run.plan} />
              </section>
            )}

            <section>
              <h2 className="mb-2 text-sm font-medium text-neutral-400">Execution timeline</h2>
              <ExecutionTimeline events={events} />
            </section>

            {run.tokenUsage && (
              <p className="text-xs text-neutral-600">
                Tokens: {run.tokenUsage.inputTokens} in / {run.tokenUsage.outputTokens} out
              </p>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
