import { Router } from "express";
import { createProjectSchema } from "./project.schemas.js";
import { validateBody } from "../middleware/validate.middleware.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import * as projectService from "../services/project.service.js";

const router = Router();

// Every route in this file requires auth — mounting it once here means
// no individual route can forget to protect itself.
router.use(requireAuth);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const projects = await projectService.listProjects(req.userId!);
    res.json({ projects });
  }),
);

router.post(
  "/",
  validateBody(createProjectSchema),
  asyncHandler(async (req, res) => {
    const project = await projectService.createProject(req.userId!, req.body);
    res.status(201).json({ project });
  }),
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const project = await projectService.getProject(req.userId!, req.params.id!);
    if (!project) {
      throw new AppError(404, "Project not found");
    }
    res.json({ project });
  }),
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const deleted = await projectService.deleteProject(req.userId!, req.params.id!);
    if (!deleted) {
      throw new AppError(404, "Project not found");
    }
    res.status(204).send();
  }),
);

export default router;
