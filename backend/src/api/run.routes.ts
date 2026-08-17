import { Router, type Request, type Response, type NextFunction } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import { verifyToken } from "../services/auth.service.js";
import * as runService from "../services/run.service.js";
import { subscribeToRun } from "../events/publisher.js";
import { resumeAfterApproval, cancelRun } from "../agents/loop.js";

const router = Router();

router.get(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const run = await runService.getOwnedAgentRun(req.userId!, req.params.id!);
    if (!run) throw new AppError(404, "Run not found");
    res.json({ run });
  }),
);

/**
 * SSE auth via ?token= query param instead of the usual Authorization
 * header. This is a deliberate, narrow exception: the browser's
 * EventSource API has no way to set custom request headers, so a Bearer
 * token literally cannot be attached the normal way. The token still
 * gets the same signature verification as everywhere else — it's just
 * transported differently for this one endpoint. (A cookie-based session
 * would avoid this wrinkle entirely; noted as a possible future change
 * in docs/SECURITY.md.)
 */
function requireAuthViaQueryToken(req: Request, _res: Response, next: NextFunction): void {
  const token = req.query.token;
  if (typeof token !== "string" || !token) {
    throw new AppError(401, "Missing token");
  }
  try {
    const payload = verifyToken(token);
    req.userId = payload.userId;
    next();
  } catch {
    throw new AppError(401, "Invalid or expired token");
  }
}

router.get(
  "/:id/stream",
  requireAuthViaQueryToken,
  asyncHandler(async (req, res) => {
    const runId = req.params.id!;
    const run = await runService.getOwnedAgentRun(req.userId!, runId);
    if (!run) throw new AppError(404, "Run not found");

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      // Needed because Vite's dev proxy (and some reverse proxies) buffer
      // responses by default, which would delay SSE events arriving at
      // the browser until the buffer fills or the connection closes.
      "X-Accel-Buffering": "no",
    });
    res.write(`event: connected\ndata: {}\n\n`);

    const unsubscribe = subscribeToRun(runId, (event) => {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    });

    // Heartbeat keeps intermediary proxies/load balancers from timing out
    // an idle-looking connection during long gaps between real events.
    const heartbeat = setInterval(() => res.write(": heartbeat\n\n"), 20_000);

    req.on("close", () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  }),
);

router.post(
  "/:id/approve",
  requireAuth,
  asyncHandler(async (req, res) => {
    const runId = req.params.id!;
    const run = await runService.getOwnedAgentRun(req.userId!, runId);
    if (!run) throw new AppError(404, "Run not found");

    const approval = run.approvals.find((a) => a.status === "PENDING");
    if (!approval) throw new AppError(409, "No pending approval for this run");

    await resumeAfterApproval(runId, approval.id, true);
    res.json({ status: "approved" });
  }),
);

router.post(
  "/:id/reject",
  requireAuth,
  asyncHandler(async (req, res) => {
    const runId = req.params.id!;
    const run = await runService.getOwnedAgentRun(req.userId!, runId);
    if (!run) throw new AppError(404, "Run not found");

    const approval = run.approvals.find((a) => a.status === "PENDING");
    if (!approval) throw new AppError(409, "No pending approval for this run");

    await resumeAfterApproval(runId, approval.id, false);
    res.json({ status: "rejected" });
  }),
);

router.post(
  "/:id/cancel",
  requireAuth,
  asyncHandler(async (req, res) => {
    const runId = req.params.id!;
    const run = await runService.getOwnedAgentRun(req.userId!, runId);
    if (!run) throw new AppError(404, "Run not found");

    await cancelRun(runId);
    res.json({ status: "cancelled" });
  }),
);

export default router;
