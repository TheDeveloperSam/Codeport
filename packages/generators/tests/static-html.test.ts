import { describe, expect, it } from "vitest";
import { generateStaticHtml } from "../src/static-html";
import { validateUniversalProject } from "@codeport/universal-ir";

function fixture(overrides: Record<string, unknown> = {}) {
  const parsed = validateUniversalProject({
    irVersion: "1.0",
    id: "demo",
    name: "A < Demo",
    source: { platform: "website", url: "https://example.com", extractedAt: "2026-11-30T12:00:00.000Z" },
    pages: [{
      id: "home",
      route: "/",
      title: "Hello <world>",
      metadata: { description: "A demo & example" },
      root: {
        id: "root", kind: "element", tag: "main", attributes: { id: "app" },
        layout: { display: "flex", gap: 12 },
        style: { color: "#123456" },
        responsive: [], interactions: [], fieldProvenance: {}, sourceMetadata: {},
        children: [
          { id: "heading", kind: "element", tag: "h1", attributes: { onclick: "alert(1)", class: "hero" }, responsive: [], interactions: [], fieldProvenance: {}, sourceMetadata: {}, children: [{ id: "copy", kind: "text", text: "Welcome <script>", attributes: {}, responsive: [], interactions: [], fieldProvenance: {}, sourceMetadata: {}, children: [] }] },
          { id: "image", kind: "image", attributes: { alt: "Logo" }, assetId: "logo", responsive: [], interactions: [], fieldProvenance: {}, sourceMetadata: {}, children: [] },
        ],
      },
      provenance: { origin: "extracted" },
    }],
    assets: [{ id: "logo", kind: "image", sourceUrl: "https://cdn.example.com/logo.png", provenance: { origin: "extracted" } }],
    provenance: { origin: "extracted" },
    ...overrides,
  });
  if (!parsed.success) throw parsed.error;
  return parsed.data;
}

describe("generateStaticHtml", () => {
  it("creates a styled, escaped static project and omits executable attributes", () => {
    const output = generateStaticHtml(fixture());
    const html = output.files.find((file) => file.path === "index.html")!.content;
    const css = output.files.find((file) => file.path === "styles.css")!.content;
    expect(html).toContain("Hello &lt;world&gt;");
    expect(html).toContain("Welcome &lt;script&gt;");
    expect(html).toContain("https://cdn.example.com/logo.png");
    expect(html).not.toContain("onclick");
    expect(css).toContain("display:flex");
    expect(css).toContain("gap:12px");
    expect(css).toContain("color:#123456");
    expect(output.files.some((file) => file.path === "README.md")).toBe(true);
  });

  it("writes nested routes under safe index paths", () => {
    const project = fixture();
    project.pages[0]!.route = "/docs/getting-started";
    const output = generateStaticHtml(project);
    expect(output.files.some((file) => file.path === "docs/getting-started/index.html")).toBe(true);
    expect(output.files.find((file) => file.path === "docs/getting-started/index.html")!.content).toContain("../../styles.css");
  });

  it("rejects path traversal and unsupported local asset packaging", () => {
    const project = fixture();
    project.pages[0]!.route = "/../secret";
    expect(() => generateStaticHtml(project)).toThrow("cannot be represented safely");
    expect(() => generateStaticHtml(fixture(), { assetMode: "local" })).toThrow("Local asset bundling is not available");
  });

  it("reports interactions and omits unsafe CSS values", () => {
    const project = fixture();
    project.pages[0]!.root.style = { backgroundImage: "url(javascript:alert(1)); color:red", customProperties: {} };
    project.pages[0]!.root.interactions = [{ id: "hover", trigger: "hover", properties: { opacity: 0.5 }, provenance: { origin: "extracted" } }];
    const output = generateStaticHtml(project);
    expect(output.warnings.some((warning) => warning.includes("interactions"))).toBe(true);
    expect(output.files.find((file) => file.path === "styles.css")!.content).not.toContain("javascript");
  });
});
