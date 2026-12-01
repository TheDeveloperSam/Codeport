import { describe, expect, it } from "vitest";
import { analyzeStyles } from "../src/index";

describe("analyzeStyles", () => {
  it("extracts colors, spacing, typography, and breakpoints with provenance", () => {
    const result = analyzeStyles([{ sourceId: "https://example.com/site.css", css: `:root { --color-brand: #2468ac; --spacing-md: 16px; --font-family-body: Inter, sans-serif; } .card { color: white; padding: 16px; font-size: 1.25rem; } @media (min-width: 768px) { .card { gap: 8px; } }` }]);
    expect(result.tokens.colors["color-brand"]?.value).toBe("#2468ac");
    expect(result.tokens.spacing["spacing-md"]?.value).toBe(16);
    expect(result.tokens.typography["font-family-body"]?.value.family).toBe("Inter, sans-serif");
    expect(result.tokens.typography.default?.value.size).toBe("1.25rem");
    expect(result.tokens.breakpoints["min-768px"]?.value).toBe(768);
    expect(result.warnings).toEqual([]);
  });

  it("skips malformed CSS with a safe warning and enforces input bounds", () => {
    expect(analyzeStyles([{ css: "a { color: ) }" }]).warnings).toHaveLength(1);
    expect(() => analyzeStyles(Array.from({ length: 51 }, () => ({ css: "" })))).toThrow("At most 50");
    expect(() => analyzeStyles([{ css: "x".repeat(1_000_001) }])).toThrow("1 MB");
  });
});
