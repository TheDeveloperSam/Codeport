import { describe, expect, it } from "vitest";
import { validateUniversalProject } from "@codeport/universal-ir";
import { generateReact } from "../src/react";

function project() {
  const parsed = validateUniversalProject({
    irVersion: "1.0",
    id: "react-demo",
    name: "A < React demo",
    source: { platform: "test", extractedAt: "2026-11-30T12:00:00.000Z" },
    pages: ["/", "/docs/start"].map((route, index) => ({
      id: `page-${index}`,
      route,
      title: index ? "Docs" : "Home",
      root: {
        id: `root-${index}`,
        kind: "element",
        tag: "main",
        attributes: { class: "layout", onclick: "alert(1)" },
        layout: { display: "flex" },
        responsive: [],
        interactions: [],
        fieldProvenance: {},
        sourceMetadata: {},
        children: [{
          id: `copy-${index}`,
          kind: "element",
          tag: "h1",
          attributes: {},
          responsive: [],
          interactions: [],
          fieldProvenance: {},
          sourceMetadata: {},
          children: [{ id: `text-${index}`, kind: "text", text: "Hello <React>", attributes: {}, responsive: [], interactions: [], fieldProvenance: {}, sourceMetadata: {}, children: [] }],
        }],
      },
      provenance: { origin: "user-authored" },
    })),
    assets: [],
    provenance: { origin: "user-authored" },
  });
  if (!parsed.success) throw parsed.error;
  return parsed.data;
}

describe("generateReact", () => {
  it("creates a routed React tree using shared generated styles and safe attributes", () => {
    const output = generateReact(project());
    const file = (path: string) => output.files.find((item) => item.path === path)?.content;
    const pages = file("src/pages.js")!;
    expect(file("index.html")).toContain("A &lt; React demo");
    expect(pages).toContain('"/docs/start": createElement("main"');
    expect(pages).toContain('createElement("h1"');
    expect(pages).toContain('"Hello <React>"');
    expect(pages).toContain('"className":"layout cp-node-00001"');
    expect(pages).not.toContain("onclick");
    expect(file("src/main.jsx")).toContain('createRoot(document.getElementById("root"))');
    expect(file("styles.css")).toContain(".cp-node-00001{display:flex}");
    expect(JSON.parse(file("package.json")!)).toMatchObject({
      dependencies: { react: "^19.3.1", "react-dom": "^19.3.1" },
      devDependencies: { "@vitejs/plugin-react": "^6.3.0", vite: "^8.4.0" },
    });
  });

  it("rejects local asset mode until local asset packaging is supported", () => {
    expect(() => generateReact(project(), { assetMode: "local" })).toThrow("Local asset bundling is not available");
  });
});
