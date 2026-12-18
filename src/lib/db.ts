import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function getDatabaseUrl() {
  const value = process.env.DATABASE_URL;
  if (!value) throw new Error("DATABASE_URL is not configured");

  const url = new URL(value);
  if (!url.searchParams.has("connect_timeout")) {
    // Neon Preview computes can be idle; give them time to wake on first request.
    url.searchParams.set("connect_timeout", "30");
  }
  return url.toString();
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({ datasourceUrl: getDatabaseUrl() });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
