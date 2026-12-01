import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { app } from "../src/index";

const output = resolve(process.cwd(), "packages/sdk/openapi.json");
await app.ready();
await mkdir(resolve(output, ".."), { recursive: true });
const specification = app.swagger();
specification.components ??= {};
specification.components.schemas ??= {};
specification.components.schemas.UniversalNode = {
  type: "object",
  properties: {
    id: { type: "string" },
    kind: { type: "string", enum: ["element", "text", "image", "video", "svg", "component", "slot", "form", "link"] },
    tag: { type: "string" },
    name: { type: "string" },
    text: { type: "string" },
    assetId: { type: "string" },
    componentId: { type: "string" },
    attributes: { type: "object", additionalProperties: { oneOf: [{ type: "string" }, { type: "number" }, { type: "boolean" }] } },
    layout: { type: "object", additionalProperties: true },
    style: { type: "object", additionalProperties: true },
    responsive: { type: "array", items: { type: "object", additionalProperties: true } },
    interactions: { type: "array", items: { type: "object", additionalProperties: true } },
    fieldProvenance: { type: "object", additionalProperties: { type: "object", additionalProperties: true } },
    sourceMetadata: { type: "object", additionalProperties: true },
    children: { type: "array", items: { $ref: "#/components/schemas/UniversalNode" } },
  },
  required: ["id", "kind", "attributes", "responsive", "interactions", "fieldProvenance", "sourceMetadata", "children"],
};
const replaceRefs = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(replaceRefs);
  if (!value || typeof value !== "object") return value;
  const record = value as Record<string, unknown>;
  if (record.$ref === "#/components/schemas/__schema0") record.$ref = "#/components/schemas/UniversalNode";
  for (const child of Object.values(record)) replaceRefs(child);
  return value;
};
replaceRefs(specification);
await writeFile(output, `${JSON.stringify(specification, null, 2)}\n`);
await app.close();
console.log(`OpenAPI specification written to ${output}`);
