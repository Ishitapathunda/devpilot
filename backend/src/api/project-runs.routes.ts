import { Router } from "express";
import { createRunSchema } from "./run.schemas.js";
import { validateBody } from "../middleware/validate.middleware.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import * as projectService from "../services/project.service.js";
import * as runService from "../services/run.service.js";
import { enqueueAgentRun } from "../queue/agentQueue.js";

const router = Router({ mergeParams: true });
router.use(requireAuth);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const projectId = req.params.projectId!;
    const project = await projectService.getProject(req.userId!, projectId);
    if (!project) throw new AppError(404, "Project not found");

    const runs = await runService.listRunsForProject(projectId);
    res.json({ runs });
  }),
);

router.post(
  "/",
  validateBody(createRunSchema),
  asyncHandler(async (req, res) => {
    const projectId = req.params.projectId!;
    const project = await projectService.getProject(req.userId!, projectId);
    if (!project) throw new AppError(404, "Project not found");

    const { task } = req.body as { task: string };
    const run = await runService.createAgentRun(projectId, task);

    // Enqueue and return immediately — the HTTP request does not wait for
    // the run to finish. The client follows up with the SSE stream
    // endpoint (GET /api/runs/:id/stream) to watch progress live.
    await enqueueAgentRun(run.id);

    res.status(202).json({ run });
  }),
);

export default router;
