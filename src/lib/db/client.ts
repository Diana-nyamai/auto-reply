import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const cache = globalThis as typeof globalThis & { autoReplyPrisma?: PrismaClient };

export function getDb() {
  if (cache.autoReplyPrisma) return cache.autoReplyPrisma;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required.");

  const url = URL.parse(connectionString);
  if (!url || !["postgres:", "postgresql:"].includes(url.protocol)) {
    throw new Error("DATABASE_URL must be a valid PostgreSQL connection string.");
  }

  const adapter = new PrismaPg(
    { connectionString, connectionTimeoutMillis: 10_000 },
    { schema: url.searchParams.get("schema") || "public" },
  );
  cache.autoReplyPrisma = new PrismaClient({ adapter });
  return cache.autoReplyPrisma;
}
