import { z } from "zod";

export const createProjectSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120, "Name is too long"),
  description: z.string().trim().max(2000).optional(),
  repoPath: z.string().trim().max(1000).optional(),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
