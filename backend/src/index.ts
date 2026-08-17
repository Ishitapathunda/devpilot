import express, { type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { env } from "./config/env.js";
import { prisma } from "./database/client.js";
import { AppError } from "./utils/AppError.js";
import authRoutes from "./api/auth.routes.js";
import projectRoutes from "./api/project.routes.js";
import chatRoutes from "./api/chat.routes.js";
import projectRunRoutes from "./api/project-runs.routes.js";
import runRoutes from "./api/run.routes.js";
import documentRoutes from "./api/document.routes.js";
import evaluationRoutes from "./api/evaluation.routes.js";

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

// Global rate limit — a coarse, generous ceiling protecting the whole
// API from abuse/runaway clients. The tighter auth-specific limiter
// (see auth.routes.ts) still applies on top of this for login/register,
// since those endpoints are a more attractive brute-force target than
// the API as a whole.
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: true,
    legacyHeaders: false,
  }),
);

app.use("/api/auth", authRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/projects/:projectId/chat", chatRoutes);
app.use("/api/projects/:projectId/runs", projectRunRoutes);
app.use("/api/projects/:projectId/documents", documentRoutes);
app.use("/api/projects/:projectId/evaluation", evaluationRoutes);
app.use("/api/runs", runRoutes);

/**
 * Health check hits the database too, not just the process.
 * A 200 here means "the API is up AND can talk to Postgres" —
 * that's the useful signal for docker-compose healthchecks and
 * for you, sanity-checking the stack while developing.
 */
app.get("/api/health", async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", db: "connected", timestamp: new Date().toISOString() });
  } catch (err) {
    console.error("Health check DB failure:", err);
    res.status(503).json({ status: "degraded", db: "unreachable" });
  }
});

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: "Not found" });
});

// Centralized error handler. AppError instances carry their own status
// code and a message that's already safe to show the client. Anything
// else (a genuine bug — null pointer, unexpected exception, etc.) is
// logged in full server-side but reduced to a generic message for the
// client, so we never leak stack traces or internal details.
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(env.PORT, () => {
  console.log(`DevPilot backend listening on http://localhost:${env.PORT}`);
});
