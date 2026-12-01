import { describe, expect, it } from "vitest";
import { validateUniversalProject } from "@codeport/universal-ir";
import { generateAngular } from "../src/angular";

function project() {
  const parsed = validateUniversalProject({ irVersion: "1.0", id: "angular-demo", name: "Angular demo", source: { platform: "test", extractedAt: "2026-12-01T00:00:00.000Z" }, pages: ["/", "/docs/start"].map((route, i) => ({ id: `p${i}`, route, root: { id: `r${i}`, kind: "element", tag: "main", attributes: {}, responsive: [], interactions: [], fieldProvenance: {}, sourceMetadata: {}, children: [] }, provenance: { origin: "user-authored" } })), provenance: { origin: "user-authored" } });
  if (!parsed.success) throw parsed.error;
  return parsed.data;
}

describe("generateAngular", () => {
  it("creates standalone route components and router bootstrap files", () => {
    const output = generateAngular(project());
    const file = (path: string) => output.files.find((item) => item.path === path)?.content;
    expect(file("src/app/app.routes.ts")).toContain('path: "docs/start"');
    expect(file("src/app/app.component.ts")).toContain("RouterOutlet");
    expect(file("src/main.ts")).toContain("bootstrapApplication");
    expect(JSON.parse(file("package.json")!).dependencies["@angular/core"]).toBe("^22.3.0");
  });

  it("rejects local assets until asset bundling is implemented", () => {
    expect(() => generateAngular(project(), { assetMode: "local" })).toThrow("Local asset bundling is not available");
  });
});
