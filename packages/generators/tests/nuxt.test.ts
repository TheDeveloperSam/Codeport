import { describe, expect, it } from "vitest";
import { validateUniversalProject } from "@codeport/universal-ir";
import { generateNuxt } from "../src/nuxt";

function project() {
  const parsed = validateUniversalProject({
    irVersion: "1.0", id: "nuxt-demo", name: "Nuxt demo",
    source: { platform: "test", extractedAt: "2026-11-30T12:00:00.000Z" },
    pages: ["/", "/docs/start"].map((route, index) => ({ id: `page-${index}`, route, root: { id: `root-${index}`, kind: "element", tag: "main", attributes: {}, responsive: [], interactions: [], fieldProvenance: {}, sourceMetadata: {}, children: [{ id: `text-${index}`, kind: "text", text: `Page ${index}`, attributes: {}, responsive: [], interactions: [], fieldProvenance: {}, sourceMetadata: {}, children: [] }] }, provenance: { origin: "user-authored" } })),
    assets: [], provenance: { origin: "user-authored" },
  });
  if (!parsed.success) throw parsed.error;
  return parsed.data;
}

describe("generateNuxt", () => {
  it("generates file-based Vue routes and static prerender configuration", () => {
    const output = generateNuxt(project());
    const file = (path: string) => output.files.find((item) => item.path === path)?.content;
    expect(file("app/pages/index.vue")).toContain("Page 0");
    expect(file("app/pages/docs/start.vue")).toContain("Page 1");
    expect(file("app/app.vue")).toContain("<NuxtPage />");
    expect(file("nuxt.config.ts")).toContain('preset: "static"');
    expect(JSON.parse(file("package.json")!)).toMatchObject({ dependencies: { nuxt: "^4.7.1" }, scripts: { build: "nuxt generate" } });
  });

  it("rejects local asset mode until packaging is supported", () => {
    expect(() => generateNuxt(project(), { assetMode: "local" })).toThrow("Local asset bundling is not available");
  });
});
