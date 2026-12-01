import Fastify from "fastify";
import * as Sentry from "@sentry/node";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import { z } from "zod";
import { serve } from "inngest/fastify";
import { inngest, processExport } from "@codeport/job-system";
import { exportTargets } from "@codeport/target-registry";
import { apiKeyRoutes } from "./api-keys/routes";
import { projectRoutes } from "./projects/routes";
import { sourceRoutes } from "./sources/routes";
import { generationRoutes } from "./generations/routes";
import { exportRoutes } from "./exports/routes";
import { validationRoutes } from "./validation/routes";
import { styleRoutes } from "./styles/routes";
import { assetRoutes } from "./assets/routes";
import { componentRoutes } from "./components/routes";

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  enabled: Boolean(process.env.SENTRY_DSN),
});

export const app = Fastify({
  logger: {
    redact: ["req.headers.authorization", "req.headers.cookie", "req.headers.x-api-key"],
  },
});

const webOrigins = (process.env.CODEPORT_WEB_ORIGINS ?? "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
await app.register(cors, {
  origin: webOrigins,
  credentials: true,
  methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"],
  allowedHeaders: ["Authorization", "Content-Type"],
});
await app.register(rateLimit, { max: 120, timeWindow: "1 minute" });

await app.register(swagger, {
  openapi: {
    info: { title: "Codeport API", version: "0.1.0" },
    servers: [{ url: "http://localhost:4000" }],
    components: {
      securitySchemes: {
      codeportBearer: { type: "http", scheme: "bearer", description: "Scoped cp_live_ Codeport API key. Browser sessions use the Better Auth session cookie." },
      },
    },
  },
});
await app.register(swaggerUi, { routePrefix: "/docs" });
await app.register(apiKeyRoutes);
await app.register(projectRoutes);
await app.register(sourceRoutes);
await app.register(generationRoutes);
await app.register(exportRoutes);
await app.register(validationRoutes);
await app.register(styleRoutes);
await app.register(assetRoutes);
await app.register(componentRoutes);
app.route({
  method: ["GET", "POST", "PUT"],
  url: "/api/inngest",
  schema: { hide: true },
  handler: serve({ client: inngest, functions: [processExport] }),
});

const healthResponse = z.object({ ok: z.literal(true), service: z.literal("codeport-api") });
const toFastifySchema = (schema: z.ZodType) => z.toJSONSchema(schema, { target: "draft-7" });

app.get(
  "/health",
  {
    schema: {
      tags: ["system"],
      response: { 200: toFastifySchema(healthResponse) },
    },
  },
  async () => ({ ok: true as const, service: "codeport-api" as const }),
);

app.get("/v1/health", {
  schema: { tags: ["system"], response: { 200: toFastifySchema(healthResponse) } },
}, async () => ({ ok: true as const, service: "codeport-api" as const }));

const targetResponse = z.object({
  targets: z.array(z.object({
    id: z.string(),
    name: z.string(),
    framework: z.string(),
    languages: z.array(z.string()),
    assetModes: z.array(z.enum(["cdn", "local"])),
  })),
});

app.get("/v1/frameworks", {
  schema: { tags: ["frameworks"], response: { 200: toFastifySchema(targetResponse) } },
}, async () => ({ targets: exportTargets }));

if (import.meta.main) {
  const port = Number(process.env.PORT ?? 4000);
  await app.listen({ host: "0.0.0.0", port });
}
