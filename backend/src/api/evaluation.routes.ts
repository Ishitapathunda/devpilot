import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import * as projectService from "../services/project.service.js";
import { computeProjectMetrics } from "../services/evaluation.service.js";

const router = Router({ mergeParams: true });
router.use(requireAuth);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const projectId = req.params.projectId!;
    const project = await projectService.getProject(req.userId!, projectId);
    if (!project) throw new AppError(404, "Project not found");

    const metrics = await computeProjectMetrics(projectId);
    res.json({ metrics });
  }),
);

export default router;
