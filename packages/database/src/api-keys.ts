import { and, desc, eq, isNull } from "drizzle-orm";
import type { CodeportDatabase } from "./client";
import { apiKeys } from "./schema";

export type NewApiKey = {
  id: string;
  ownerId: string;
  name: string;
  prefix: string;
  keyHash: string;
  permissions: string[];
};

export async function insertApiKey(db: CodeportDatabase, value: NewApiKey) {
  return db.insert(apiKeys).values(value).returning();
}

export async function listActiveApiKeys(db: CodeportDatabase, ownerId: string) {
  return db.select().from(apiKeys)
    .where(and(eq(apiKeys.ownerId, ownerId), isNull(apiKeys.revokedAt)))
    .orderBy(desc(apiKeys.createdAt));
}

export async function findActiveApiKey(db: CodeportDatabase, keyHash: string) {
  const [key] = await db.select().from(apiKeys)
    .where(and(eq(apiKeys.keyHash, keyHash), isNull(apiKeys.revokedAt)))
    .limit(1);
  return key;
}

export async function markApiKeyUsed(db: CodeportDatabase, id: string) {
  await db.update(apiKeys).set({ lastUsedAt: new Date() }).where(eq(apiKeys.id, id));
}

export async function revokeApiKey(db: CodeportDatabase, ownerId: string, id: string) {
  return db.update(apiKeys)
    .set({ revokedAt: new Date() })
    .where(and(eq(apiKeys.id, id), eq(apiKeys.ownerId, ownerId), isNull(apiKeys.revokedAt)))
    .returning({ id: apiKeys.id });
}
