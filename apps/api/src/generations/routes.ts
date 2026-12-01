import type { FastifyPluginAsync } from "fastify";
import { generateAngular, generateAstro, generateNext, generateNuxt, generateReact, generateReactRouter, generateStaticHtml, generateSvelteKit, generateVite, generateVueVite } from "@codeport/generators";
import { universalProjectSchema } from "@codeport/universal-ir";
import { z } from "zod";
import { requireCodeportAccess } from "../auth/user-session";

const generationRequest = z.object({
  target: z.enum(["static-html", "vite", "react", "astro", "vue-vite", "nextjs", "nuxt", "react-router", "svelte", "angular"]),
  project: universalProjectSchema,
  options: z.object({ assetMode: z.enum(["cdn", "local"]).default("cdn") }).default({ assetMode: "cdn" }),
});
const generationResponse = z.object({
  target: z.enum(["static-html", "vite", "react", "astro", "vue-vite", "nextjs", "nuxt", "react-router", "svelte", "angular"]),
  files: z.array(z.object({ path: z.string(), content: z.string() })),
  warnings: z.array(z.string()),
});
const errorResponse = z.object({ error: z.object({ code: z.string(), message: z.string() }) });
const toFastifySchema = (schema: z.ZodType) => z.toJSONSchema(schema, { target: "draft-7" });

export const generationRoutes: FastifyPluginAsync = async (app) => {
  app.get("/v1/generators", {
    schema: {
      tags: ["generations"],
      response: {
        200: toFastifySchema(z.object({ generators: z.array(z.object({ target: z.enum(["static-html", "vite", "react", "astro", "vue-vite", "nextjs", "nuxt", "react-router", "svelte", "angular"]), assetModes: z.array(z.literal("cdn")), delivery: z.enum(["file-set", "project"]) })) })),
      },
    },
  }, async () => ({ generators: [
    { target: "static-html" as const, assetModes: ["cdn" as const], delivery: "file-set" as const },
    { target: "vite" as const, assetModes: ["cdn" as const], delivery: "project" as const },
    { target: "react" as const, assetModes: ["cdn" as const], delivery: "project" as const },
    { target: "astro" as const, assetModes: ["cdn" as const], delivery: "project" as const },
    { target: "vue-vite" as const, assetModes: ["cdn" as const], delivery: "project" as const },
    { target: "nextjs" as const, assetModes: ["cdn" as const], delivery: "project" as const },
    { target: "nuxt" as const, assetModes: ["cdn" as const], delivery: "project" as const },
    { target: "react-router" as const, assetModes: ["cdn" as const], delivery: "project" as const },
    { target: "svelte" as const, assetModes: ["cdn" as const], delivery: "project" as const },
    { target: "angular" as const, assetModes: ["cdn" as const], delivery: "project" as const },
  ] }));

  app.post("/v1/generations", {
    schema: {
      tags: ["generations"],
      security: [{ codeportBearer: [] }],
      body: toFastifySchema(generationRequest),
      response: {
        200: toFastifySchema(generationResponse),
        400: toFastifySchema(errorResponse),
        401: toFastifySchema(errorResponse),
        403: toFastifySchema(errorResponse),
        422: toFastifySchema(errorResponse),
      },
    },
  }, async (request, reply) => {
    const ownerId = await requireCodeportAccess(request, reply, "exports:write");
    if (!ownerId) return reply;
    const parsed = generationRequest.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: { code: "invalid_request", message: "Provide a valid Universal IR project and supported generation options." } });
    }
    try {
      const result = parsed.data.target === "angular"
        ? generateAngular(parsed.data.project, parsed.data.options)
        : parsed.data.target === "svelte"
        ? generateSvelteKit(parsed.data.project, parsed.data.options)
        : parsed.data.target === "react-router"
        ? generateReactRouter(parsed.data.project, parsed.data.options)
        : parsed.data.target === "nuxt"
        ? generateNuxt(parsed.data.project, parsed.data.options)
        : parsed.data.target === "nextjs"
        ? generateNext(parsed.data.project, parsed.data.options)
        : parsed.data.target === "vue-vite"
          ? generateVueVite(parsed.data.project, parsed.data.options)
        : parsed.data.target === "astro"
          ? generateAstro(parsed.data.project, parsed.data.options)
          : parsed.data.target === "react"
            ? generateReact(parsed.data.project, parsed.data.options)
            : parsed.data.target === "vite"
              ? generateVite(parsed.data.project, parsed.data.options)
              : generateStaticHtml(parsed.data.project, parsed.data.options);
      return { target: parsed.data.target, ...result };
    } catch (error) {
      return reply.code(422).send({ error: { code: "generation_not_supported", message: error instanceof Error ? error.message : "This project cannot be generated for the selected target." } });
    }
  });
};
