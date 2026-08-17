import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import * as documentsApi from "../../api/documents";

function formatPercent(value: number | null): string {
  return value === null ? "—" : `${Math.round(value * 100)}%`;
}

function formatMs(value: number | null): string {
  if (value === null) return "—";
  return value < 1000 ? `${Math.round(value)}ms` : `${(value / 1000).toFixed(1)}s`;
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900 p-4">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}

export default function EvaluationDashboard() {
  const { id: projectId } = useParams<{ id: string }>();

  const { data, isLoading } = useQuery({
    queryKey: ["evaluation", projectId],
    queryFn: () => documentsApi.getEvaluationMetrics(projectId!),
    enabled: !!projectId,
  });

  if (isLoading) return <p className="p-6 text-sm text-neutral-500">Loading metrics…</p>;
  if (!data) return null;

  const m = data.metrics;

  return (
    <div className="p-6">
      <h1 className="mb-4 text-lg font-semibold">Evaluation</h1>

      {m.totalRuns === 0 ? (
        <p className="text-sm text-neutral-500">
          No agent runs yet — metrics appear here after you run a few tasks in the Agent
          Workspace.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <MetricCard label="Total runs" value={String(m.totalRuns)} />
          <MetricCard label="Task success rate" value={formatPercent(m.taskSuccessRate)} />
          <MetricCard label="Failed runs" value={String(m.failedRuns)} />
          <MetricCard label="Tool-call success rate" value={formatPercent(m.toolCallSuccessRate)} />
          <MetricCard label="Total tool calls" value={String(m.totalToolCalls)} />
          <MetricCard label="Test pass rate" value={formatPercent(m.testPassRate)} />
          <MetricCard label="Avg retries / run" value={(m.averageRetries ?? 0).toFixed(2)} />
          <MetricCard label="Avg execution time" value={formatMs(m.averageExecutionTimeMs)} />
          <MetricCard
            label="Total tokens"
            value={`${m.totalInputTokens + m.totalOutputTokens}`}
          />
        </div>
      )}
    </div>
  );
}
