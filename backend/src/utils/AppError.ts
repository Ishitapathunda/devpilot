/**
 * A typed error that carries the HTTP status code it should produce.
 * Route handlers `throw new AppError(...)` and the central error
 * middleware (see index.ts) knows how to render it correctly —
 * as opposed to every handler manually calling res.status().json().
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true; // distinguishes "expected" errors from bugs
    Error.captureStackTrace(this, this.constructor);
  }
}
