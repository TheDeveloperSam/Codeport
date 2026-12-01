import { describe, expect, it } from "vitest";
import type { UniversalNode } from "@codeport/universal-ir";
import { inferComponents } from "../src/index";

function node(id: string, children: UniversalNode[] = []): UniversalNode {
  return { id, kind: "element" as const, tag: "article", attributes: { class: "product-card" }, responsive: [], interactions: [], fieldProvenance: { class: { origin: "extracted" as const, sourcePath: `${id}/class` } }, sourceMetadata: {}, children };
}

const textNode = (id: string, text: string) => ({ id, kind: "text" as const, text, attributes: {}, responsive: [], interactions: [], fieldProvenance: {}, sourceMetadata: {}, children: [] });
function project(roots: ReturnType<typeof node>[]) {
  return { irVersion: "1.0" as const, id: "p", name: "Test", source: { platform: "test", extractedAt: "2026-11-30T00:00:00.000Z" }, pages: roots.map((root, index) => ({ id: `p${index}`, route: `/${index}`, root, provenance: { origin: "extracted" as const } })), components: [], assets: [], tokens: {}, forms: [], navigation: [], dataModels: [], provenance: { origin: "extracted" as const } };
}

describe("inferComponents", () => {
  it("groups repeated structures while retaining occurrence IDs and inference provenance", () => {
    const result = inferComponents(project([node("card-1", [textNode("text-1", "Same")]), node("card-2", [textNode("text-2", "Same")])]), { minNodes: 2 });
    expect(result.suggestions).toHaveLength(1);
    expect(result.suggestions[0]).toMatchObject({ name: "product-card article", occurrences: 2, occurrenceNodeIds: ["card-1", "card-2"], provenance: { origin: "inferred" } });
    expect(result.warnings).toEqual([]);
  });

  it("does not group structures with different content and enforces options", () => {
    const result = inferComponents(project([node("card-1", [textNode("text-1", "One")]), node("card-2", [textNode("text-2", "Two")])]), { minNodes: 2 });
    expect(result.suggestions).toEqual([]);
    expect(() => inferComponents(project([]), { minOccurrences: 1 })).toThrow("minOccurrences");
  });
});
