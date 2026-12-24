import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

type PrismaCache = {
  client: PrismaClient;
  clientClass: typeof PrismaClient;
  connectionString: string;
};

const cache = globalThis as typeof globalThis & { autoReplyPrismaCache?: PrismaCache };

export function getDb() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required.");

  const previous = cache.autoReplyPrismaCache;
  if (previous?.clientClass === PrismaClient && previous.connectionString === connectionString) {
    return previous.client;
  }

  const url = URL.parse(connectionString);
  if (!url || !["postgres:", "postgresql:"].includes(url.protocol)) {
    throw new Error("DATABASE_URL must be a valid PostgreSQL connection string.");
  }

  const adapter = new PrismaPg(
    { connectionString, connectionTimeoutMillis: 10_000 },
    { schema: url.searchParams.get("schema") || "public" },
  );
  const client = new PrismaClient({ adapter });
  cache.autoReplyPrismaCache = { client, clientClass: PrismaClient, connectionString };
  if (previous) {
    void previous.client.$disconnect().catch(() => {
      console.error("Could not close the previous Prisma connection pool.");
    });
  }
  return client;
}
