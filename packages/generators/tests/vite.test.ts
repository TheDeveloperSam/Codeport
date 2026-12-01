import { describe, expect, it } from "vitest";
import { validateUniversalProject } from "@codeport/universal-ir";
import { generateVite } from "../src/vite";

function project() {
  const parsed = validateUniversalProject({
    irVersion: "1.0",
    id: "demo-project",
    name: "Demo project",
    source: { platform: "test", extractedAt: "2026-11-30T12:00:00.000Z" },
    pages: ["/", "/docs/start"].map((route, index) => ({
      id: `page-${index}`,
      route,
      root: {
        id: `root-${index}`,
        kind: "element",
        tag: "main",
        attributes: {},
        responsive: [],
        interactions: [],
        fieldProvenance: {},
        sourceMetadata: {},
        children: [],
      },
      provenance: { origin: "user-authored" },
    })),
    provenance: { origin: "user-authored" },
  });
  if (!parsed.success) throw parsed.error;
  return parsed.data;
}

describe("generateVite", () => {
  it("creates a multi-page Vite project with route-relative module entries", () => {
    const output = generateVite(project());
    const file = (path: string) => output.files.find((item) => item.path === path)?.content;
    expect(file("index.html")).toContain('src="src/main.js"');
    expect(file("docs/start/index.html")).toContain('src="../../src/main.js"');
    expect(file("vite.config.js")).toContain('"main": resolve(root, "index.html")');
    expect(file("vite.config.js")).toContain('"docs/start": resolve(root, "docs/start/index.html")');
    expect(file("src/main.js")).toContain('import "../styles.css"');
    expect(JSON.parse(file("package.json")!)).toMatchObject({
      name: "demo-project",
      scripts: { dev: "vite", build: "vite build", preview: "vite preview" },
      devDependencies: { vite: "^8.4.0" },
    });
    expect(output.files.some((item) => item.path === "node_modules")).toBe(false);
  });

  it("rejects local asset mode until local asset packaging is supported", () => {
    expect(() => generateVite(project(), { assetMode: "local" })).toThrow("Local asset bundling is not available");
  });
});
