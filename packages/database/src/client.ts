import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";

export function createDatabase(connectionString?: string) {
  const resolvedConnectionString =
    connectionString ?? process.env.DATABASE_URL_POOLED ?? process.env.DATABASE_URL;
  if (!resolvedConnectionString) {
    throw new Error("Set DATABASE_URL_POOLED or DATABASE_URL to connect to Codeport's database.");
  }

  const client = postgres(resolvedConnectionString, {
    max: Number(process.env.DATABASE_POOL_SIZE ?? 5),
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
  });
  return { db: drizzle({ client }), client };
}

export type CodeportDatabase = ReturnType<typeof createDatabase>["db"];
