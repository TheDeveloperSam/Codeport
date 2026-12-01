import { and, desc, eq } from "drizzle-orm";
import type { CodeportDatabase } from "./client";
import { projects } from "./schema";

export type NewProject = { id: string; ownerId: string; name: string; description?: string };

export async function insertProject(db: CodeportDatabase, value: NewProject) {
  return db.insert(projects).values(value).returning();
}

export async function listProjects(db: CodeportDatabase, ownerId: string) {
  return db.select().from(projects).where(eq(projects.ownerId, ownerId)).orderBy(desc(projects.updatedAt));
}

export async function findProject(db: CodeportDatabase, ownerId: string, id: string) {
  const [project] = await db.select().from(projects)
    .where(and(eq(projects.ownerId, ownerId), eq(projects.id, id)))
    .limit(1);
  return project;
}
