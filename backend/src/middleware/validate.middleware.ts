import type { Request, Response, NextFunction } from "express";
import type { ZodSchema } from "zod";
import { AppError } from "../utils/AppError.js";

/**
 * Why validate here instead of inside each handler? Centralizing it means
 * every route gets the same behavior (400 + field errors) for free, and
 * handlers can trust `req.body` matches the schema's inferred type by the
 * time they run — no defensive checks needed inside business logic.
 */
export function validateBody(schema: ZodSchema) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const fieldErrors = result.error.flatten().fieldErrors;
      const message = Object.entries(fieldErrors)
        .map(([field, errors]) => `${field}: ${errors?.join(", ")}`)
        .join("; ");
      throw new AppError(400, message || "Invalid request body");
    }

    req.body = result.data;
    next();
  };
}
