// Augments Express's Request type globally so `req.userId` is available
// and typed everywhere after requireAuth runs, without `as any` casts
// scattered through route handlers.
declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export {};
