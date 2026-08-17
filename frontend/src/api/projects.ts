import { apiFetch } from "./client";
import type { Project } from "../types";

export function listProjects(): Promise<{ projects: Project[] }> {
  return apiFetch<{ projects: Project[] }>("/projects");
}

export function getProject(id: string): Promise<{ project: Project }> {
  return apiFetch<{ project: Project }>(`/projects/${id}`);
}

export function createProject(input: {
  name: string;
  description?: string;
  repoPath?: string;
}): Promise<{ project: Project }> {
  return apiFetch<{ project: Project }>("/projects", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function deleteProject(id: string): Promise<void> {
  return apiFetch<void>(`/projects/${id}`, { method: "DELETE" });
}
