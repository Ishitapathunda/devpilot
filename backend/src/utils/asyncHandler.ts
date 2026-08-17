import type { Request, Response, NextFunction, RequestHandler } from "express";

/**
 * Express doesn't automatically catch rejected promises from async route
 * handlers (this is an Express 4 limitation, fixed in Express 5). Without
 * this wrapper, a thrown error inside an `async` handler becomes an
 * unhandled rejection instead of reaching our error middleware.
 *
 * Usage: router.post("/x", asyncHandler(async (req, res) => { ... }))
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
}
