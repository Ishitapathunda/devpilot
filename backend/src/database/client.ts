import { PrismaClient } from "@prisma/client";

/**
 * Why a single shared instance instead of `new PrismaClient()` wherever needed?
 * Each PrismaClient opens its own connection pool. In dev, with tsx's hot
 * reload, creating a fresh client on every file change can exhaust Postgres's
 * connection limit. Exporting one instance (and reusing it across reloads in
 * dev) avoids that.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
