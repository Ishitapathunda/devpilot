import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as runsApi from "../../api/runs";
import type { AgentRun } from "../../types/agent";
import DiffViewer from "./DiffViewer";

export default function ApprovalBar({ run }: { run: AgentRun }) {
  const queryClient = useQueryClient();
  const pendingApproval = run.approvals.find((a) => a.status === "PENDING");
  const pendingChanges = run.fileChanges.filter((fc) => !fc.applied);

  const approveMutation = useMutation({
    mutationFn: () => runsApi.approveRun(run.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["run", run.id] }),
  });
  const rejectMutation = useMutation({
    mutationFn: () => runsApi.rejectRun(run.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["run", run.id] }),
  });

  if (!pendingApproval) return null;

  return (
    <div className="space-y-4 rounded-lg border border-yellow-800 bg-yellow-950/20 p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-medium text-yellow-200">✋ Approval required</p>
          <p className="text-sm text-neutral-400">{pendingApproval.description}</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => rejectMutation.mutate()}
            disabled={approveMutation.isPending || rejectMutation.isPending}
            className="rounded border border-neutral-700 px-4 py-2 text-sm text-neutral-300 hover:bg-neutral-800 disabled:opacity-50"
          >
            Reject
          </button>
          <button
            onClick={() => approveMutation.mutate()}
            disabled={approveMutation.isPending || rejectMutation.isPending}
            className="rounded bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-500 disabled:opacity-50"
          >
            {approveMutation.isPending ? "Applying…" : "Approve"}
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {pendingChanges.map((change) => (
          <div key={change.id}>
            <p className="mb-1 font-mono text-xs text-neutral-400">{change.filePath}</p>
            <DiffViewer diff={change.diff} />
          </div>
        ))}
      </div>
    </div>
  );
}
