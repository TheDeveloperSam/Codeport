import { describe, expect, it } from "vitest";
import { validateUniversalProject } from "../src";

const project = {
  irVersion: "1.0",
  id: "project-1",
  name: "Example",
  source: { platform: "html", extractedAt: "2026-11-30T12:00:00.000Z" },
  provenance: { origin: "extracted" },
  pages: [{
    id: "page-1",
    route: "/",
    provenance: { origin: "extracted" },
    root: { id: "root", kind: "element", tag: "main", children: [{ id: "heading", kind: "text", text: "Hello", children: [] }] },
  }],
};

describe("Universal IR v1", () => {
  it("accepts nested page trees and applies collection defaults", () => {
    const result = validateUniversalProject(project);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.pages[0]?.root.children[0]?.text).toBe("Hello");
      expect(result.data.assets).toEqual([]);
    }
  });

  it("rejects unsupported IR versions and invalid routes", () => {
    expect(validateUniversalProject({ ...project, irVersion: "2.0" }).success).toBe(false);
    expect(validateUniversalProject({ ...project, pages: [{ ...project.pages[0], route: "not-a-route" }] }).success).toBe(false);
  });
});
