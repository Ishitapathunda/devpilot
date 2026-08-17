import { z } from "zod";

export const createRunSchema = z.object({
  task: z.string().trim().min(1, "Task is required").max(5000, "Task is too long"),
});

export type CreateRunInput = z.infer<typeof createRunSchema>;
