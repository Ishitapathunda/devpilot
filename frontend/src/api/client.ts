const TOKEN_KEY = "devpilot_token";

/**
 * Storing the JWT in localStorage (vs. an httpOnly cookie) is a known
 * tradeoff: it's simple and works with the Vite dev proxy setup, but
 * it's readable by any JS on the page, which makes it more exposed to
 * XSS than an httpOnly cookie would be. For a portfolio project this is
 * an acceptable, explicit tradeoff — noted here rather than hidden.
 * A production-hardened version would move to httpOnly cookies + CSRF
 * protection (see docs/SECURITY.md once we write it in Phase 14).
 */
export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();

  const res = await fetch(`/api${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(res.status, data.error ?? `Request failed with status ${res.status}`);
  }

  return data as T;
}
