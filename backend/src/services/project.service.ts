import { prisma } from "../database/client.js";
import type { CreateProjectInput } from "../api/project.schemas.js";
import { createWorkspace, deleteWorkspace } from "./workspace.service.js";

/**
 * Every function here takes userId and filters by it. This means
 * authorization ("can this user see/touch this project?") is enforced
 * at the data layer itself — a route handler literally cannot forget
 * the check, because there's no query that skips it.
 */

export async function listProjects(userId: string) {
  return prisma.project.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
  });
}

export async function getProject(userId: string, projectId: string) {
  return prisma.project.findFirst({
    where: { id: projectId, userId },
  });
}

export async function createProject(userId: string, input: CreateProjectInput) {
  const project = await prisma.project.create({
    data: { ...input, userId },
  });
  // Seed the sandbox after the DB row exists so the project.id is available
  // to name the workspace directory. If this fails, the project row still
  // exists but has no workspace — chat/tools will surface a clear error
  // rather than silently doing nothing.
  await createWorkspace(project.id);
  return project;
}

export async function deleteProject(userId: string, projectId: string): Promise<boolean> {
  // deleteMany (not delete) so a mismatched userId results in "0 rows
  // affected" rather than a thrown "record not found" — we want to treat
  // both "doesn't exist" and "exists but isn't yours" as the same 404,
  // without leaking which case it was.
  const result = await prisma.project.deleteMany({
    where: { id: projectId, userId },
  });
  if (result.count > 0) {
    await deleteWorkspace(projectId);
  }
  return result.count > 0;
}
