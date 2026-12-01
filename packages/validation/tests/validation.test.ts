import { describe, expect, it } from "vitest";
import { validateProject } from "../src";

function validProject() {
  return {
    irVersion: "1.0",
    id: "demo",
    name: "Demo",
    source: { platform: "test", extractedAt: "2026-11-30T12:00:00.000Z" },
    pages: [{
      id: "home",
      route: "/",
      root: {
        id: "root", kind: "element", tag: "main", attributes: {}, responsive: [], interactions: [], fieldProvenance: {}, sourceMetadata: {},
        children: [{ id: "hero", kind: "image", attributes: {}, assetId: "missing", responsive: [], interactions: [], fieldProvenance: {}, sourceMetadata: {}, children: [] }],
      },
      provenance: { origin: "user-authored" },
    }],
    assets: [],
    provenance: { origin: "user-authored" },
  };
}

describe("validateProject", () => {
  it("reports schema errors without throwing", () => {
    const result = validateProject({ irVersion: "99", pages: "bad" });
    expect(result.valid).toBe(false);
    expect(result.project).toBeNull();
    expect(result.diagnostics.some((diagnostic) => diagnostic.code.startsWith("ir."))).toBe(true);
  });

  it("analyzes structure and reports actionable reference and accessibility diagnostics", () => {
    const result = validateProject(validProject());
    expect(result.summary).toMatchObject({ pages: 1, nodes: 2, assets: 0, components: 0 });
    expect(result.valid).toBe(false);
    expect(result.diagnostics.map(({ code }) => code)).toEqual(expect.arrayContaining(["asset.missing_alt", "asset.reference_missing"]));
  });

  it("keeps warnings non-blocking and reports project metrics", () => {
    const project = validProject();
    project.pages[0]!.root.children = [];
    const result = validateProject(project);
    expect(result.valid).toBe(true);
    expect(result.summary).toMatchObject({ pages: 1, nodes: 1, interactions: 0, forms: 0, dataModels: 0 });
  });
});
