import type { AgentEvent } from "../../types/agent";

const EVENT_ICON: Record<string, string> = {
  "agent.started": "🚀",
  "agent.planning": "🧭",
  "agent.plan_ready": "📋",
  "tool.started": "🔧",
  "tool.completed": "✅",
  "tool.failed": "⚠️",
  "file.modified": "📝",
  "tests.started": "🧪",
  "tests.completed": "🧪",
  "agent.retrying": "🔁",
  "approval.required": "✋",
  "agent.state_changed": "🔄",
  "agent.completed": "🎉",
  "agent.failed": "❌",
  "agent.cancelled": "🚫",
};

function describeEvent(event: AgentEvent): string {
  switch (event.type) {
    case "agent.started":
      return `Started: "${event.task}"`;
    case "agent.planning":
      return "Analyzing task and creating a plan…";
    case "agent.plan_ready":
      return `Plan ready (${event.plan.steps.length} steps)`;
    case "tool.started":
      return `Running ${event.data.toolName}…`;
    case "tool.completed":
      return `${event.data.toolName} succeeded${event.data.durationMs ? ` (${event.data.durationMs}ms)` : ""}`;
    case "tool.failed":
      return `${event.data.toolName} failed: ${event.data.error ?? "unknown error"}`;
    case "file.modified":
      return `Proposed change to ${event.filePath}`;
    case "tests.started":
      return "Running tests…";
    case "tests.completed":
      return event.passed ? "Tests passed" : "Tests failed";
    case "agent.retrying":
      return `Retrying (attempt ${event.attempt}): ${event.reason}`;
    case "approval.required":
      return `Approval needed: ${event.data.description}`;
    case "agent.state_changed":
      return `State: ${event.state}`;
    case "agent.completed":
      return `Completed: ${event.summary}`;
    case "agent.failed":
      return `Failed: ${event.error}`;
    case "agent.cancelled":
      return "Cancelled";
    default:
      return JSON.stringify(event);
  }
}

export default function ExecutionTimeline({ events }: { events: AgentEvent[] }) {
  if (events.length === 0) {
    return <p className="text-sm text-neutral-500">No activity yet.</p>;
  }

  return (
    <ol className="space-y-2">
      {events.map((event, i) => (
        <li key={i} className="flex items-start gap-2 text-sm">
          <span className="shrink-0">{EVENT_ICON[event.type] ?? "•"}</span>
          <span className="text-neutral-300">{describeEvent(event)}</span>
        </li>
      ))}
    </ol>
  );
}
