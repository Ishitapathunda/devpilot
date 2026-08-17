import { useState } from "react";
import type { ToolCallTrace } from "../../api/chat";

export default function ToolCallSummary({ calls }: { calls: ToolCallTrace[] }) {
  const [expanded, setExpanded] = useState(false);

  if (calls.length === 0) return null;

  return (
    <div className="mt-2 rounded border border-neutral-800 bg-neutral-950 text-xs">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-neutral-400 hover:text-neutral-200"
      >
        <span>🔧</span>
        <span>
          Used {calls.length} tool{calls.length > 1 ? "s" : ""}:{" "}
          {calls.map((c) => c.name).join(", ")}
        </span>
        <span className="ml-auto">{expanded ? "▲" : "▼"}</span>
      </button>

      {expanded && (
        <div className="space-y-2 border-t border-neutral-800 px-3 py-2">
          {calls.map((call, i) => (
            <div key={i} className="space-y-1">
              <div className="flex items-center gap-2">
                <span className={call.success ? "text-green-400" : "text-red-400"}>
                  {call.success ? "✓" : "✗"}
                </span>
                <span className="font-mono text-neutral-300">{call.name}</span>
                <span className="text-neutral-600">{JSON.stringify(call.input)}</span>
              </div>
              {!call.success && call.error && (
                <p className="ml-5 text-red-400">{call.error}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
