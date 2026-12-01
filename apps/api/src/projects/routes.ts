import { randomUUID } from "node:crypto";
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { createDatabase, findProject, insertProject, listProjects } from "@codeport/database";
import { requireCodeportAccess } from "../auth/user-session";

const newProjectSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).optional(),
});
const projectIdSchema = z.object({ id: z.string().uuid() });
const projectRecord = z.object({
  id: z.string().uuid(),
  name: z.string(),
  description: z.string().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
const errorResponse = z.object({ error: z.object({ code: z.string(), message: z.string() }) });
const toFastifySchema = (schema: z.ZodType) => z.toJSONSchema(schema, { target: "draft-7" });

function toProjectRecord(project: NonNullable<Awaited<ReturnType<typeof findProject>>>) {
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  };
}

export const projectRoutes: FastifyPluginAsync = async (app) => {
  app.get("/v1/projects", {
    schema: {
      tags: ["projects"],
      security: [{ codeportBearer: [] }],
      response: {
        200: toFastifySchema(z.object({ projects: z.array(projectRecord) })),
        401: toFastifySchema(errorResponse),
      },
    },
  }, async (request, reply) => {
    const ownerId = await requireCodeportAccess(request, reply, "projects:read");
    if (!ownerId) return reply;
    const { db, client } = createDatabase();
    try {
      const records = await listProjects(db, ownerId);
      return { projects: records.map(toProjectRecord) };
    } finally {
      await client.end();
    }
  });

  app.post("/v1/projects", {
    schema: {
      tags: ["projects"],
      security: [{ codeportBearer: [] }],
      body: toFastifySchema(newProjectSchema),
      response: {
        201: toFastifySchema(z.object({ project: projectRecord })),
        400: toFastifySchema(errorResponse),
        401: toFastifySchema(errorResponse),
      },
    },
  }, async (request, reply) => {
    const ownerId = await requireCodeportAccess(request, reply, "projects:write");
    if (!ownerId) return reply;
    const parsed = newProjectSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: { code: "invalid_request", message: "Provide a project name and an optional description." } });
    const { db, client } = createDatabase();
    try {
      const [project] = await insertProject(db, { id: randomUUID(), ownerId, ...parsed.data });
      if (!project) throw new Error("The project insert returned no record.");
      return reply.code(201).send({ project: toProjectRecord(project) });
    } finally {
      await client.end();
    }
  });

  app.get("/v1/projects/:id", {
    schema: {
      tags: ["projects"],
      security: [{ codeportBearer: [] }],
      params: toFastifySchema(projectIdSchema),
      response: {
        200: toFastifySchema(z.object({ project: projectRecord })),
        401: toFastifySchema(errorResponse),
        404: toFastifySchema(errorResponse),
      },
    },
  }, async (request, reply) => {
    const ownerId = await requireCodeportAccess(request, reply, "projects:read");
    if (!ownerId) return reply;
    const parsed = projectIdSchema.safeParse(request.params);
    if (!parsed.success) return reply.code(404).send({ error: { code: "not_found", message: "Project not found." } });
    const { db, client } = createDatabase();
    try {
      const project = await findProject(db, ownerId, parsed.data.id);
      if (!project) return reply.code(404).send({ error: { code: "not_found", message: "Project not found." } });
      return { project: toProjectRecord(project) };
    } finally {
      await client.end();
    }
  });
};
