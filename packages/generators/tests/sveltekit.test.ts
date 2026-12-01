import { describe, expect, it } from "vitest";
import { validateUniversalProject } from "@codeport/universal-ir";
import { generateSvelteKit } from "../src/sveltekit";

function project() {
  const parsed = validateUniversalProject({ irVersion: "1.0", id: "svelte-demo", name: "Svelte demo", source: { platform: "test", extractedAt: "2026-11-30T12:00:00.000Z" }, pages: ["/", "/guide/start"].map((route, i) => ({ id: `p${i}`, route, root: { id: `r${i}`, kind: "element", tag: "main", attributes: {}, responsive: [], interactions: [], fieldProvenance: {}, sourceMetadata: {}, children: [] }, provenance: { origin: "user-authored" } })), provenance: { origin: "user-authored" } });
  if (!parsed.success) throw parsed.error;
  return parsed.data;
}

describe("generateSvelteKit", () => {
  it("creates file routes, prerender entries, and the static adapter", () => {
    const output = generateSvelteKit(project());
    const file = (path: string) => output.files.find((item) => item.path === path)?.content;
    expect(file("src/routes/+page.svelte")).toContain("{@html pageMarkup}");
    expect(file("src/routes/guide/start/+page.svelte")).toBeDefined();
    expect(file("src/routes/+layout.js")).toContain("prerender = true");
    expect(file("vite.config.js")).toContain("adapter()");
    expect(JSON.parse(file("package.json")!).devDependencies["@sveltejs/kit"]).toBe("^3.4.1");
  });

  it("rejects local asset packaging until supported", () => {
    expect(() => generateSvelteKit(project(), { assetMode: "local" })).toThrow("Local asset bundling is not available");
  });
});
