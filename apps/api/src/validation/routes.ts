import type { FastifyPluginAsync } from "fastify";
import { validateProject } from "@codeport/validation";
import { z } from "zod";
import { requireCodeportAccess } from "../auth/user-session";

const requestSchema = z.object({ project: z.unknown() });
const responseSchema = z.object({
  valid: z.boolean(),
  project: z.object({ id: z.string(), name: z.string(), irVersion: z.string() }).nullable(),
  summary: z.object({ pages: z.number(), components: z.number(), assets: z.number(), nodes: z.number(), interactions: z.number(), forms: z.number(), dataModels: z.number() }).nullable(),
  diagnostics: z.array(z.object({ code: z.string(), severity: z.enum(["error", "warning", "info"]), path: z.string(), message: z.string() })),
});
const errorResponse = z.object({ error: z.object({ code: z.string(), message: z.string() }) });
const toFastifySchema = (schema: z.ZodType) => z.toJSONSchema(schema, { target: "draft-7" });

export const validationRoutes: FastifyPluginAsync = async (app) => {
  app.post("/v1/validation", {
    schema: {
      tags: ["validation"],
      security: [{ codeportBearer: [] }],
      body: toFastifySchema(requestSchema),
      response: {
        200: toFastifySchema(responseSchema),
        400: toFastifySchema(errorResponse),
        401: toFastifySchema(errorResponse),
        403: toFastifySchema(errorResponse),
      },
    },
  }, async (request, reply) => {
    const ownerId = await requireCodeportAccess(request, reply, "exports:write");
    if (!ownerId) return reply;
    const parsed = requestSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: { code: "invalid_request", message: "Provide a project object to validate." } });
    return validateProject(parsed.data.project);
  });
};
