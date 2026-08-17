export class TimeoutError extends Error {
  constructor(operationName: string, ms: number) {
    super(`Operation "${operationName}" timed out after ${ms}ms`);
  }
}

/**
 * Races a promise against a timer. Without this, a hung child process
 * (run_tests) or a stalled network call could block an agent run
 * indefinitely — nothing else in the system would ever know it needed
 * to intervene. This makes "how long is too long" an explicit, enforced
 * decision rather than an assumption.
 */
export async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  operationName: string,
): Promise<T> {
  let timer: NodeJS.Timeout;

  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TimeoutError(operationName, ms)), ms);
  });

  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer!);
  }
}
