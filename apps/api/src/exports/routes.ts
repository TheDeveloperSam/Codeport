import type { FastifyPluginAsync } from "fastify";
import { and, desc, eq } from "drizzle-orm";
import { createDatabase, exports as exportRecords, findProject, jobs } from "@codeport/database";
import { inngest } from "@codeport/job-system";
import { createExportDownloadUrl } from "@codeport/storage";
import { universalProjectSchema } from "@codeport/universal-ir";
import { z } from "zod";
import { requireCodeportAccess } from "../auth/user-session";

const createExportBody = z.object({
  target: z.enum(["static-html", "vite", "react", "astro", "vue-vite", "nextjs", "nuxt", "react-router", "svelte", "angular"]),
  project: universalProjectSchema,
  projectId: z.string().min(1).optional(),
  options: z.object({ assetMode: z.literal("cdn").default("cdn") }).default({ assetMode: "cdn" }),
});
const errorResponse = z.object({ error: z.object({ code: z.string(), message: z.string() }) });
const toFastifySchema = (schema: z.ZodType) => z.toJSONSchema(schema, { target: "draft-7" });

export const exportRoutes: FastifyPluginAsync = async (app) => {
  app.post("/v1/exports", {
    attachValidation: true,
    schema: {
      tags: ["exports"],
      security: [{ codeportBearer: [] }],
      body: toFastifySchema(createExportBody),
      response: {
        202: toFastifySchema(z.object({ exportId: z.string(), jobId: z.string(), status: z.literal("queued") })),
        400: toFastifySchema(errorResponse),
        401: toFastifySchema(errorResponse),
        403: toFastifySchema(errorResponse),
        503: toFastifySchema(errorResponse),
      },
    },
  }, async (request, reply) => {
    const ownerId = await requireCodeportAccess(request, reply, "exports:write");
    if (!ownerId) return reply;
    const parsed = createExportBody.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: { code: "invalid_request", message: "Provide a valid project and a supported export target." } });
    if (!process.env.INNGEST_EVENT_KEY && process.env.INNGEST_DEV !== "1") {
      return reply.code(503).send({ error: { code: "jobs_unavailable", message: "Configure Inngest or start its local dev server before creating exports." } });
    }

    const exportId = crypto.randomUUID();
    const jobId = crypto.randomUUID();
    const { db, client } = createDatabase();
    try {
      if (parsed.data.projectId) {
        const project = await findProject(db, ownerId, parsed.data.projectId);
        if (!project) return reply.code(403).send({ error: { code: "project_access_denied", message: "The selected project does not belong to this account." } });
      }
      await db.transaction(async (tx) => {
        await tx.insert(exportRecords).values({
          id: exportId,
          ownerId,
          projectId: parsed.data.projectId ?? null,
          status: "queued",
          source: { project: parsed.data.project },
          target: parsed.data.target,
          options: parsed.data.options,
        });
        await tx.insert(jobs).values({ id: jobId, exportId, status: "queued", progress: { percent: 0 } });
      });
    } finally {
      await client.end();
    }

    try {
      await inngest.send({ name: "codeport/export.created", data: { exportId, jobId } });
      return reply.code(202).send({ exportId, jobId, status: "queued" as const });
    } catch (error) {
      request.log.error({ errorName: error instanceof Error ? error.name : "UnknownError" }, "Could not enqueue export job.");
      const { db, client } = createDatabase();
      try {
        const message = "The export could not be queued. Check the Inngest connection and retry.";
        await db.update(jobs).set({ status: "failed", error: { message }, finishedAt: new Date(), updatedAt: new Date() }).where(eq(jobs.id, jobId));
        await db.update(exportRecords).set({ status: "failed", error: { message }, updatedAt: new Date() }).where(eq(exportRecords.id, exportId));
      } finally {
        await client.end();
      }
      return reply.code(503).send({ error: { code: "job_enqueue_failed", message: "The export job could not be queued. Check Inngest configuration and try again." } });
    }
  });

  app.get("/v1/exports/:exportId", {
    schema: {
      tags: ["exports"],
      security: [{ codeportBearer: [] }],
      params: toFastifySchema(z.object({ exportId: z.string().uuid() })),
      response: {
        200: toFastifySchema(z.object({ export: z.object({ id: z.string(), target: z.string(), status: z.string(), createdAt: z.string(), updatedAt: z.string(), error: z.unknown().nullable() }), job: z.object({ id: z.string(), status: z.string(), progress: z.record(z.string(), z.unknown()), createdAt: z.string(), updatedAt: z.string() }).nullable() })),
        401: toFastifySchema(errorResponse),
        404: toFastifySchema(errorResponse),
      },
    },
  }, async (request, reply) => {
    const ownerId = await requireCodeportAccess(request, reply, "exports:read");
    if (!ownerId) return reply;
    const { exportId } = request.params as { exportId: string };
    const { db, client } = createDatabase();
    try {
      const [record] = await db.select().from(exportRecords).where(and(eq(exportRecords.id, exportId), eq(exportRecords.ownerId, ownerId))).limit(1);
      if (!record) return reply.code(404).send({ error: { code: "export_not_found", message: "Export not found." } });
      const [job] = await db.select().from(jobs).where(eq(jobs.exportId, exportId)).orderBy(desc(jobs.createdAt)).limit(1);
      return {
        export: { id: record.id, target: record.target, status: record.status, createdAt: record.createdAt.toISOString(), updatedAt: record.updatedAt.toISOString(), error: record.error },
        job: job ? { id: job.id, status: job.status, progress: job.progress, createdAt: job.createdAt.toISOString(), updatedAt: job.updatedAt.toISOString() } : null,
      };
    } finally {
      await client.end();
    }
  });

  app.get("/v1/exports/:exportId/download", {
    schema: {
      tags: ["exports"],
      security: [{ codeportBearer: [] }],
      params: toFastifySchema(z.object({ exportId: z.string().uuid() })),
      response: {
        200: toFastifySchema(z.object({ url: z.string().url(), expiresInSeconds: z.literal(300) })),
        401: toFastifySchema(errorResponse),
        404: toFastifySchema(errorResponse),
        409: toFastifySchema(errorResponse),
        503: toFastifySchema(errorResponse),
      },
    },
  }, async (request, reply) => {
    const ownerId = await requireCodeportAccess(request, reply, "exports:read");
    if (!ownerId) return reply;
    const { exportId } = request.params as { exportId: string };
    const { db, client } = createDatabase();
    try {
      const [record] = await db.select().from(exportRecords).where(and(eq(exportRecords.id, exportId), eq(exportRecords.ownerId, ownerId))).limit(1);
      if (!record) return reply.code(404).send({ error: { code: "export_not_found", message: "Export not found." } });
      if (record.status !== "completed" || !record.result) return reply.code(409).send({ error: { code: "export_not_ready", message: "The export is not ready to download." } });
      const stored = record.result as { bucket?: unknown; key?: unknown };
      if (typeof stored.bucket !== "string" || typeof stored.key !== "string") return reply.code(503).send({ error: { code: "export_storage_unavailable", message: "The export storage record is invalid." } });
      const url = await createExportDownloadUrl(stored.bucket, stored.key);
      return { url, expiresInSeconds: 300 as const };
    } catch (error) {
      request.log.error({ errorName: error instanceof Error ? error.name : "UnknownError" }, "Could not create export download URL.");
      return reply.code(503).send({ error: { code: "export_storage_unavailable", message: "Export storage is unavailable." } });
    } finally {
      await client.end();
    }
  });
};
