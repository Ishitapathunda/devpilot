import { apiFetch } from "./client";
import type { User } from "../types";

interface AuthResponse {
  user: User;
  token: string;
}

export function register(email: string, password: string): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function login(email: string, password: string): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function fetchMe(): Promise<{ user: User }> {
  return apiFetch<{ user: User }>("/auth/me");
}
