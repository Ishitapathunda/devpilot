export interface RetryOptions {
  maxAttempts: number;
  baseDelayMs?: number;
  /** Return true if this error is worth retrying. Defaults to "always". */
  isRetryable?: (err: unknown) => boolean;
}

/**
 * Why not retry every failure? A validation error (bad tool input, 4xx
 * from an API) will fail identically every time — retrying just delays
 * the inevitable and wastes calls/tokens. Only *transient* failures
 * (network blips, 5xx, timeouts) are worth retrying. Callers pass
 * `isRetryable` to distinguish the two; the default assumes everything
 * is retryable, so callers should usually override it.
 */
export async function withRetry<T>(fn: () => Promise<T>, options: RetryOptions): Promise<T> {
  const { maxAttempts, baseDelayMs = 500, isRetryable = () => true } = options;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const canRetry = attempt < maxAttempts && isRetryable(err);
      if (!canRetry) break;

      // Exponential backoff with jitter, so simultaneous retries from
      // multiple runs don't all hammer the same downstream service at
      // the same instant.
      const delay = baseDelayMs * 2 ** (attempt - 1) + Math.random() * 100;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}
