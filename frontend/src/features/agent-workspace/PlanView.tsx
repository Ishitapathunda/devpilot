import type { Plan } from "../../types/agent";

const STATUS_ICON: Record<string, string> = {
  pending: "○",
  in_progress: "⏳",
  done: "✓",
  failed: "✗",
};

export default function PlanView({ plan }: { plan: Plan }) {
  return (
    <ol className="space-y-1.5 text-sm">
      {plan.steps.map((step, i) => (
        <li key={step.id} className="flex items-start gap-2">
          <span className="w-4 shrink-0 text-neutral-500">{STATUS_ICON[step.status] ?? "○"}</span>
          <span className="text-neutral-300">
            {i + 1}. {step.description}
          </span>
        </li>
      ))}
    </ol>
  );
}
