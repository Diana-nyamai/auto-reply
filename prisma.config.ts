import "dotenv/config";
import { defineConfig } from "prisma/config";

const runtimeUrl = URL.parse(process.env.DATABASE_URL ?? "");
const localDatabaseUrl = runtimeUrl && ["localhost", "127.0.0.1", "[::1]"].includes(runtimeUrl.hostname)
  ? process.env.DATABASE_URL
  : undefined;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  datasource: { url: process.env.DIRECT_URL || localDatabaseUrl },
});
