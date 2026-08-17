import { Router } from "express";
import { sendChatMessageSchema } from "./chat.schemas.js";
import { validateBody } from "../middleware/validate.middleware.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import * as projectService from "../services/project.service.js";
import * as chatService from "../services/chat.service.js";

// mergeParams so this router (mounted at /api/projects/:projectId/chat)
// can read req.params.projectId even though it's defined on the parent path.
const router = Router({ mergeParams: true });

router.use(requireAuth);

/**
 * Ownership check shared by both routes below. Chat data is scoped to a
 * project, and a project is scoped to a user — so before doing anything
 * with :projectId, we confirm the caller actually owns it. Without this,
 * a valid JWT for User A could read or chat against User B's project by
 * guessing/enumerating project IDs.
 */
async function requireOwnedProject(userId: string, projectId: string) {
  const project = await projectService.getProject(userId, projectId);
  if (!project) {
    throw new AppError(404, "Project not found");
  }
  return project;
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const projectId = req.params.projectId!;
    await requireOwnedProject(req.userId!, projectId);
    const messages = await chatService.getChatHistory(projectId);
    res.json({ messages });
  }),
);

router.post(
  "/",
  validateBody(sendChatMessageSchema),
  asyncHandler(async (req, res) => {
    const projectId = req.params.projectId!;
    await requireOwnedProject(req.userId!, projectId);
    const { content } = req.body as { content: string };
    const result = await chatService.runChatTurn(projectId, content);
    res.status(201).json(result);
  }),
);

export default router;
