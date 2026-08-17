import { Router } from "express";
import { z } from "zod";
import { validateBody } from "../middleware/validate.middleware.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import * as projectService from "../services/project.service.js";
import { ingestDocument, listDocumentSources } from "../rag/ingest.service.js";
import { EmbeddingNotConfiguredError } from "../llm/embeddings/EmbeddingProvider.js";

const router = Router({ mergeParams: true });
router.use(requireAuth);

const ingestSchema = z.object({
  sourceName: z.string().trim().min(1).max(200),
  content: z.string().trim().min(1).max(200_000),
});

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const projectId = req.params.projectId!;
    const project = await projectService.getProject(req.userId!, projectId);
    if (!project) throw new AppError(404, "Project not found");

    const sources = await listDocumentSources(projectId);
    res.json({ sources });
  }),
);

router.post(
  "/",
  validateBody(ingestSchema),
  asyncHandler(async (req, res) => {
    const projectId = req.params.projectId!;
    const project = await projectService.getProject(req.userId!, projectId);
    if (!project) throw new AppError(404, "Project not found");

    const { sourceName, content } = req.body as { sourceName: string; content: string };

    try {
      const result = await ingestDocument(projectId, sourceName, content);
      res.status(201).json(result);
    } catch (err) {
      if (err instanceof EmbeddingNotConfiguredError) {
        throw new AppError(503, err.message);
      }
      throw err;
    }
  }),
);

export default router;
