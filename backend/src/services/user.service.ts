import { prisma } from "../database/client.js";

export interface PublicUser {
  id: string;
  email: string;
  createdAt: Date;
}

function toPublicUser(user: { id: string; email: string; createdAt: Date }): PublicUser {
  // Deliberately whitelist fields rather than omitting passwordHash — a
  // whitelist can't accidentally leak a new sensitive field added later.
  return { id: user.id, email: user.email, createdAt: user.createdAt };
}

export async function findUserByEmail(email: string) {
  return prisma.user.findUnique({ where: { email } });
}

export async function findUserById(id: string): Promise<PublicUser | null> {
  const user = await prisma.user.findUnique({ where: { id } });
  return user ? toPublicUser(user) : null;
}

export async function createUser(email: string, passwordHash: string): Promise<PublicUser> {
  const user = await prisma.user.create({ data: { email, passwordHash } });
  return toPublicUser(user);
}
