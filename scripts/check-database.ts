import "dotenv/config";
import { getDb } from "../src/lib/db/client";

async function checkDatabase() {
  const db = getDb();
  try {
    const [result] = await db.$queryRaw<{ ok: number }[]>`SELECT 1::int AS ok`;
    if (result?.ok !== 1) throw new Error("Unexpected database response.");
    console.log("Database connectivity verified through Prisma.");
  } finally {
    await db.$disconnect();
  }
}

checkDatabase().catch((error: unknown) => {
  const candidate = error && typeof error === "object" && "code" in error ? error.code : undefined;
  const code = typeof candidate === "string" && /^[A-Z0-9_]+$/.test(candidate) ? ` (${candidate})` : "";
  console.error(`Database connectivity check failed${code}. Check DATABASE_URL, network access, and TLS configuration.`);
  process.exitCode = 1;
});
