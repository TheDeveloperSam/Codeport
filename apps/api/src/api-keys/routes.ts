import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { createDatabase, insertApiKey, listActiveApiKeys, revokeApiKey } from "@codeport/database";
import { requireUserSession } from "../auth/user-session";
import { generateApiKey } from "./key-utils";

const createKeyBody = z.object({ name: z.string().trim().min(1).max(80) });
const keyParams = z.object({ id: z.string().uuid() });
const errorResponse = z.object({ error: z.object({ code: z.string(), message: z.string() }) });
const keyRecord = z.object({
  id: z.string(),
  name: z.string(),
  prefix: z.string(),
  permissions: z.array(z.string()),
  lastUsedAt: z.string().datetime().nullable(),
  expiresAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
});
const toFastifySchema = (schema: z.ZodType) => z.toJSONSchema(schema, { target: "draft-7" });

export const apiKeyRoutes: FastifyPluginAsync = async (app) => {
  app.post("/v1/api-keys", {
    schema: {
      tags: ["api-keys"],
      security: [{ codeportBearer: [] }],
      body: toFastifySchema(createKeyBody),
      response: {
        201: toFastifySchema(z.object({ key: keyRecord, secret: z.string() })),
        400: toFastifySchema(errorResponse),
        401: toFastifySchema(errorResponse),
      },
    },
  }, async (request, reply) => {
    const ownerId = await requireUserSession(request, reply);
    if (!ownerId) return reply;
    const parsed = createKeyBody.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: { code: "invalid_request", message: "Provide a key name between 1 and 80 characters." } });

    const generated = generateApiKey();
    const { db } = createDatabase();
    try {
      const [record] = await insertApiKey(db, {
        id: generated.id,
        ownerId,
        name: parsed.data.name,
        prefix: generated.prefix,
        keyHash: generated.hash,
        permissions: ["projects:read", "projects:write", "sources:inspect", "exports:read", "exports:write"],
      });
      if (!record) throw new Error("The API key insert returned no record.");
      return reply.code(201).send({
        key: {
          id: record.id,
          name: record.name,
          prefix: record.prefix,
          permissions: record.permissions,
          lastUsedAt: record.lastUsedAt?.toISOString() ?? null,
          expiresAt: record.expiresAt?.toISOString() ?? null,
          createdAt: record.createdAt.toISOString(),
        },
        secret: generated.value,
      });
    } finally {
      await db.$client.end();
    }
  });

  app.get("/v1/api-keys", {
    schema: {
      tags: ["api-keys"],
      security: [{ codeportBearer: [] }],
      response: {
        200: toFastifySchema(z.object({ keys: z.array(keyRecord) })),
        401: toFastifySchema(errorResponse),
      },
    },
  }, async (request, reply) => {
    const ownerId = await requireUserSession(request, reply);
    if (!ownerId) return reply;
    const { db } = createDatabase();
    try {
      const records = await listActiveApiKeys(db, ownerId);
      return { keys: records.map((record) => ({
        id: record.id,
        name: record.name,
        prefix: record.prefix,
        permissions: record.permissions,
        lastUsedAt: record.lastUsedAt?.toISOString() ?? null,
        expiresAt: record.expiresAt?.toISOString() ?? null,
        createdAt: record.createdAt.toISOString(),
      })) };
    } finally {
      await db.$client.end();
    }
  });

  app.delete("/v1/api-keys/:id", {
    schema: {
      tags: ["api-keys"],
      security: [{ codeportBearer: [] }],
      params: toFastifySchema(keyParams),
      response: {
        204: { type: "null" },
        400: toFastifySchema(errorResponse),
        401: toFastifySchema(errorResponse),
        404: toFastifySchema(errorResponse),
      },
    },
  }, async (request, reply) => {
    const ownerId = await requireUserSession(request, reply);
    if (!ownerId) return reply;
    const parsed = keyParams.safeParse(request.params);
    if (!parsed.success) return reply.code(400).send({ error: { code: "invalid_request", message: "The API key ID is invalid." } });
    const { db } = createDatabase();
    try {
      const result = await revokeApiKey(db, ownerId, parsed.data.id);
      if (result.length === 0) return reply.code(404).send({ error: { code: "not_found", message: "API key not found." } });
      return reply.code(204).send();
    } finally {
      await db.$client.end();
    }
  });
};
