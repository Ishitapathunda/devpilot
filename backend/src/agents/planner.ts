import { getLLMProvider } from "../llm/index.js";
import type { Plan } from "@shared/types/index.js";
import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";

const planStepSchema = z.object({
  id: z.string(),
  description: z.string(),
});
const planSchema = z.object({ steps: z.array(planStepSchema).min(1).max(12) });

const SUBMIT_PLAN_TOOL = {
  name: "submit_plan",
  description: "Submit the structured implementation plan for this task.",
  inputSchema: zodToJsonSchema(planSchema, { target: "openApi3" }),
};

/**
 * Why force a tool call instead of asking the model to "reply with JSON"?
 * Free-text JSON output is fragile — models sometimes wrap it in prose or
 * markdown fences, and parsing that reliably means writing brittle
 * extraction logic. Using a tool call for structured output means the
 * provider's own JSON-schema validation constrains the response shape,
 * and we get parsed, typed data directly from response.toolCalls — no
 * string-parsing required. This is the same tool-calling machinery
 * Phase 4 already built, just aimed at plan generation instead of file
 * inspection.
 */
export async function createPlan(task: string, projectContext: string): Promise<Plan> {
  const provider = getLLMProvider();

  const response = await provider.send(
    [
      {
        role: "user",
        content:
          `Project context:\n${projectContext}\n\n` +
          `Task: ${task}\n\n` +
          `Break this task into a short, ordered list of concrete implementation steps ` +
          `(inspect code, modify files, add tests, run tests, etc.) and call submit_plan ` +
          `with the result. Keep it to the minimum steps actually needed.`,
      },
    ],
    [SUBMIT_PLAN_TOOL],
  );

  const call = response.toolCalls.find((c) => c.name === "submit_plan");
  if (!call) {
    // Model didn't call the tool — fall back to a single-step plan rather
    // than failing the whole run. This is a deliberate degradation, not
    // a silent one: the caller sees a 1-step plan and can retry the task
    // with clearer phrasing if that's insufficient.
    return { steps: [{ id: "1", description: task, status: "pending" }] };
  }

  const parsed = planSchema.safeParse(call.input);
  if (!parsed.success) {
    return { steps: [{ id: "1", description: task, status: "pending" }] };
  }

  return {
    steps: parsed.data.steps.map((s) => ({ ...s, status: "pending" as const })),
  };
}
