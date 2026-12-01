import type { FastifyPluginAsync } from "fastify";
import { analyzeAsset, assetLimits } from "@codeport/asset-processing";
import { z } from "zod";
import { requireCodeportAccess } from "../auth/user-session";

const requestSchema = z.object({ dataBase64: z.string().min(4).max(699_052).regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/) });
const responseSchema = z.object({
  format: z.string(), width: z.number(), height: z.number(), channels: z.number(), hasAlpha: z.boolean(),
  originalBytes: z.number(), optimizedBytes: z.number(), optimizedSvg: z.string().optional(),
});
const errorSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) });
const toFastifySchema = (schema: z.ZodType) => z.toJSONSchema(schema, { target: "draft-7" });

export const assetRoutes: FastifyPluginAsync = async (app) => {
  app.post("/v1/assets/analyze", {
    schema: {
      tags: ["assets"], security: [{ codeportBearer: [] }],
      body: toFastifySchema(requestSchema),
      response: { 200: toFastifySchema(responseSchema), 400: toFastifySchema(errorSchema), 401: toFastifySchema(errorSchema), 403: toFastifySchema(errorSchema) },
    },
  }, async (request, reply) => {
    const ownerId = await requireCodeportAccess(request, reply, "exports:write");
    if (!ownerId) return reply;
    const parsed = requestSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: { code: "invalid_request", message: "Provide a valid base64 image up to 512 KB." } });
    try {
      const data = Buffer.from(parsed.data.dataBase64, "base64");
      if (data.length > assetLimits.maxBytes || data.toString("base64") !== parsed.data.dataBase64) {
        return reply.code(400).send({ error: { code: "invalid_request", message: "Image data exceeded the 512 KB limit or was not valid base64." } });
      }
      return await analyzeAsset(data);
    } catch {
      return reply.code(400).send({ error: { code: "invalid_asset", message: "The supplied image could not be safely analyzed." } });
    }
  });
};
