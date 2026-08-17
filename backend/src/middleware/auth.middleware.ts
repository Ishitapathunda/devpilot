import type { Request, Response, NextFunction } from "express";
import { verifyToken } from "../services/auth.service.js";
import { AppError } from "../utils/AppError.js";

/**
 * Protects a route: expects `Authorization: Bearer <token>`.
 * On success, attaches req.userId for downstream handlers.
 * On failure, throws a 401 — never leaks *why* verification failed
 * (expired vs malformed vs wrong signature) to the client, since that
 * detail is only useful to an attacker probing for weaknesses.
 */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;

  if (!header || !header.startsWith("Bearer ")) {
    throw new AppError(401, "Authentication required");
  }

  const token = header.slice("Bearer ".length);

  try {
    const payload = verifyToken(token);
    req.userId = payload.userId;
    next();
  } catch {
    throw new AppError(401, "Invalid or expired token");
  }
}
