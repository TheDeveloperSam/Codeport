import type { FastifyPluginAsync } from "fastify";
import { analyzeStyles } from "@codeport/style-processing";
import { universalProjectSchema } from "@codeport/universal-ir";
import { z } from "zod";
import { requireCodeportAccess } from "../auth/user-session";

const requestSchema = z.object({ styles: z.array(z.object({ css: z.string(), sourceId: z.string().max(2048).optional() })).max(50) });
const responseSchema = z.object({ tokens: universalProjectSchema.shape.tokens, warnings: z.array(z.string()) });
const errorSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) });
const toFastifySchema = (schema: z.ZodType) => z.toJSONSchema(schema, { target: "draft-7" });

export const styleRoutes: FastifyPluginAsync = async (app) => {
  app.post("/v1/styles/analyze", {
    schema: {
      tags: ["styles"],
      security: [{ codeportBearer: [] }],
      body: toFastifySchema(requestSchema),
      response: { 200: toFastifySchema(responseSchema), 400: toFastifySchema(errorSchema), 401: toFastifySchema(errorSchema), 403: toFastifySchema(errorSchema) },
    },
  }, async (request, reply) => {
    const ownerId = await requireCodeportAccess(request, reply, "exports:write");
    if (!ownerId) return reply;
    const parsed = requestSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: { code: "invalid_request", message: "Provide up to 50 CSS stylesheets to analyze." } });
    try {
      return analyzeStyles(parsed.data.styles);
    } catch {
      return reply.code(400).send({ error: { code: "invalid_request", message: "Stylesheet input exceeded analysis limits." } });
    }
  });
};
