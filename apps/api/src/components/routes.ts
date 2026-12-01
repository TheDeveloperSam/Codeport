import type { FastifyPluginAsync } from "fastify";
import { inferComponents } from "@codeport/component-processing";
import { universalProjectSchema } from "@codeport/universal-ir";
import { z } from "zod";
import { requireCodeportAccess } from "../auth/user-session";

const requestSchema = z.object({ project: z.unknown(), minOccurrences: z.number().int().min(2).max(20).optional(), minNodes: z.number().int().min(2).max(100).optional() });
const responseSchema = z.object({
  suggestions: z.array(z.object({ id: z.string(), name: z.string(), description: z.string(), root: universalProjectSchema.shape.pages.element.shape.root, occurrenceNodeIds: z.array(z.string()), occurrences: z.number(), nodeCount: z.number(), confidence: z.number(), provenance: z.object({ origin: z.literal("inferred"), confidence: z.number(), note: z.string() }) })),
  warnings: z.array(z.string()),
});
const errorSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) });
const toFastifySchema = (schema: z.ZodType) => z.toJSONSchema(schema, { target: "draft-7" });

export const componentRoutes: FastifyPluginAsync = async (app) => {
  app.post("/v1/components/infer", {
    schema: {
      tags: ["components"], security: [{ codeportBearer: [] }], body: toFastifySchema(requestSchema),
      response: { 200: toFastifySchema(responseSchema), 400: toFastifySchema(errorSchema), 401: toFastifySchema(errorSchema), 403: toFastifySchema(errorSchema) },
    },
  }, async (request, reply) => {
    const ownerId = await requireCodeportAccess(request, reply, "exports:write");
    if (!ownerId) return reply;
    const parsed = requestSchema.safeParse(request.body);
    if (!parsed.success || !universalProjectSchema.safeParse(parsed.data.project).success) {
      return reply.code(400).send({ error: { code: "invalid_request", message: "Provide a valid Universal IR project and supported inference options." } });
    }
    try {
      return inferComponents(parsed.data.project, { minOccurrences: parsed.data.minOccurrences, minNodes: parsed.data.minNodes });
    } catch {
      return reply.code(400).send({ error: { code: "invalid_request", message: "The project could not be analyzed for reusable components." } });
    }
  });
};
