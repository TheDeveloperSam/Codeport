import { describe, expect, it } from "vitest";
import { validateUniversalProject } from "@codeport/universal-ir";
import { generateNext } from "../src/nextjs";

function project() {
  const parsed = validateUniversalProject({
    irVersion: "1.0",
    id: "next-demo",
    name: "Next demo",
    source: { platform: "test", extractedAt: "2026-11-30T12:00:00.000Z" },
    pages: ["/", "/docs/start"].map((route, index) => ({
      id: `page-${index}`,
      route,
      root: { id: `root-${index}`, kind: "element", tag: "main", attributes: {}, responsive: [], interactions: [], fieldProvenance: {}, sourceMetadata: {}, children: [] },
      provenance: { origin: "user-authored" },
    })),
    assets: [],
    provenance: { origin: "user-authored" },
  });
  if (!parsed.success) throw parsed.error;
  return parsed.data;
}

describe("generateNext", () => {
  it("creates an App Router page for each route and enables static export", () => {
    const output = generateNext(project());
    const file = (path: string) => output.files.find((item) => item.path === path)?.content;
    expect(file("src/app/page.jsx")).toContain('from "../pages.js"');
    expect(file("src/app/docs/start/page.jsx")).toContain('from "../../../pages.js"');
    expect(file("src/app/docs/start/page.jsx")).toContain('pages["/docs/start"]');
    expect(file("src/app/layout.jsx")).toContain('import "../styles.css"');
    expect(file("next.config.mjs")).toContain('output: "export"');
    expect(JSON.parse(file("package.json")!)).toMatchObject({
      dependencies: { next: "^16.4.6", react: "^19.3.1", "react-dom": "^19.3.1" },
      scripts: { dev: "next dev", build: "next build" },
    });
  });

  it("rejects local asset mode until local asset packaging is supported", () => {
    expect(() => generateNext(project(), { assetMode: "local" })).toThrow("Local asset bundling is not available");
  });
});
